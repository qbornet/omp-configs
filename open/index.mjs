import { statSync } from "node:fs";
import { homedir } from "node:os";
import { resolve } from "node:path";

export function openFile(args, cwd) {
  const match = args.trim().match(/^(.+?)(?::(\d+))?$/);
  if (!match) throw Error("Usage: /open file[:line]");
  const line = Number(match[2] ?? 1);
  if (!Number.isSafeInteger(line) || line < 1) throw Error("Ligne invalide.");
  const name = match[1].replace(/^(['"])(.*)\1$/, "$2");
  const path = resolve(cwd, name.startsWith("~/") ? homedir() + name.slice(1) : name);
  if (!statSync(path, { throwIfNoEntry: false })?.isFile())
    throw Error(`Fichier introuvable : ${path}`);
  return { action: "open", path, line };
}
