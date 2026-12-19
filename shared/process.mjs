import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execute = promisify(execFile);
export async function run(binary, args) {
  const { stdout, stderr } = await execute(binary, args, { timeout: 10000 });
  // Some Neovim versions print --remote-expr results on stderr.
  return (stdout || stderr).trim();
}
