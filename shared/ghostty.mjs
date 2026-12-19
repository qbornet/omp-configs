import { constants, closeSync, openSync, readFileSync, readdirSync, writeSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";
import { run } from "./process.mjs";

const bridge = fileURLToPath(new URL("../nvim/bridge.lua", import.meta.url));
const ghostty = (action, ...args) => run("ghostty", [
  action, ...(process.env.OMP_GHOSTTY_CLASS ? ["--class=" + process.env.OMP_GHOSTTY_CLASS] : []), ...args,
]);

export function siblings(panes, surface) {
  const id = BigInt(surface).toString();
  const origin = panes.find(p => p.id === id);
  if (!origin) throw Error("Pane OMP introuvable dans Ghostty.");
  return panes.filter(p => p.id !== id && p.window === origin.window && p.tab === origin.tab);
}

async function list(surface) {
  return siblings(JSON.parse(await ghostty("+list-panes", "--json", "--executable")), surface);
}

// Neovim's Linux default socket is $XDG_RUNTIME_DIR/nvim.<pid>.0.
// Match the process environment before contacting any server.
function servers(runtime) {
  const result = new Map();
  for (const file of readdirSync(runtime)) {
    const match = /^nvim\.(\d+)\.0$/.exec(file);
    if (!match) continue;
    try {
      const env = readFileSync(`/proc/${match[1]}/environ`, "utf8").split("\0");
      const surface = env.find(s => s.startsWith("GHOSTTY_SURFACE_ID="))?.split("=")[1];
      if (surface) result.set(BigInt(surface).toString(), join(runtime, file));
    } catch { /* Process exited or belongs to another user. */ }
  }
  return result;
}

function requestZsh(runtime, id) {
  let fd;
  try {
    fd = openSync(join(runtime, "omp-zsh-" + id), constants.O_WRONLY | constants.O_NONBLOCK | constants.O_NOFOLLOW);
    writeSync(fd, "nvim\n");
    return true;
  } catch (error) {
    if (["ENOENT", "ENXIO"].includes(error.code)) return false;
    throw error;
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

async function editor(surface, runtime, cwd) {
  const panes = await list(surface);
  const sockets = servers(runtime);
  const isNvim = p => basename(p.executable ?? "") === "nvim";
  const active = panes.find(p => isNvim(p) && sockets.has(p.id));
  if (active) return active;

  const shell = panes.find(p => basename(p.executable ?? "") === "zsh" && requestZsh(runtime, p.id));
  const id = shell?.id ?? await ghostty("+split", "--surface-id=" + surface,
    "--working-directory=" + cwd, "--direction=right", "-e", "nvim");
  for (let i = 0; i < 80; i++) {
    await sleep(100);
    if (!servers(runtime).has(id)) continue;
    const pane = (await list(surface)).find(p => p.id === id && isNvim(p));
    if (pane) return pane;
  }
  throw Error(`Neovim indisponible dans le pane ${id}. Vérifie le PATH de Ghostty et le socket RPC.`);
}

let pending = Promise.resolve();
export function show(target, cwd) {
  const task = pending.then(async () => {
    const { GHOSTTY_SURFACE_ID: surface, XDG_RUNTIME_DIR: runtime } = process.env;
    if (!surface || !runtime) throw Error("Lance OMP dans Ghostty avec GHOSTTY_SURFACE_ID et XDG_RUNTIME_DIR.");
    const pane = await editor(surface, runtime, cwd);
    const socket = servers(runtime).get(pane.id);
    if (!socket) throw Error("Neovim a quitté le pane.");
    const payload = JSON.stringify({ ...target, bridge }).replaceAll("'", "''");
    const expr = `luaeval('dofile(_A.bridge)(_A)', json_decode('${payload}'))`;
    const result = await run("nvim", ["--server", socket, "--remote-expr", expr]);
    if (result !== "ok") throw Error(result || "Pas de réponse de Neovim.");
    await ghostty("+focus-pane", "--id=" + pane.id);
  });
  pending = task.catch(() => {});
  return task;
}
