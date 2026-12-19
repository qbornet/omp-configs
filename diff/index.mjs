import { run } from "../shared/process.mjs";

export async function diff(cwd) {
  const root = await run("git", ["-C", cwd, "rev-parse", "--show-toplevel"]);
  return { action: "diff", root };
}
