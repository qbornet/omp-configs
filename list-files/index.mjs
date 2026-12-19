import { statSync } from "node:fs";
import { relative, resolve } from "node:path";

// Associate results with their calls so failed or interrupted writes stay out.
export function modifiedFiles(entries, cwd) {
  const calls = new Map();
  const files = new Set();
  function add(name) {
    if (typeof name === "string" && name && !name.includes("://"))
      files.add(resolve(cwd, name));
  }
  for (const entry of entries) {
    if (entry.type === "compaction" || entry.type === "branch_summary") {
      for (const name of entry.details?.modifiedFiles ?? []) add(name);
    }
    const msg = entry.message;
    if (msg?.role === "assistant" && Array.isArray(msg.content)) {
      for (const item of msg.content)
        if (item.type === "toolCall") calls.set(item.id, item);
    }
    if (msg?.role !== "toolResult") continue;
    const call = calls.get(msg.toolCallId);
    const details = msg.details;
    if (!msg.isError) {
      for (const name of details?.modifiedFiles ?? []) add(name);
    }
    if (!["edit", "write", "apply_patch"].includes(msg.toolName ?? call?.name)) continue;
    if (details?.perFileResults) {
      for (const result of details.perFileResults)
        if (!result.rejected && (!msg.isError || details.rejected)) add(result.path);
    } else if (!msg.isError && !details?.rejected) {
      add(details?.path ?? call?.arguments?.path);
    }
  }
  return [...files].filter(path => statSync(path, { throwIfNoEntry: false })?.isFile())
    .map(path => relative(cwd, path)).sort();
}

export async function listFiles(ctx) {
  const files = modifiedFiles(ctx.sessionManager.getBranch(), ctx.cwd);
  if (!files.length) {
    ctx.ui.notify("Aucun fichier modifié et encore présent dans cette session.", "info");
    return;
  }
  const file = await ctx.ui.select("Modifications de la session", files);
  if (file) return { action: "hunks", path: resolve(ctx.cwd, file) };
}
