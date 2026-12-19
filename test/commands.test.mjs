import test from "node:test";
import assert from "node:assert/strict";
import { openFile } from "../open/index.mjs";
import { modifiedFiles } from "../list-files/index.mjs";
import { siblings } from "../shared/ghostty.mjs";
import { resolve } from "node:path";

test("Match a hexadecimal 64-bit pane ID and restrict siblings to the same window and tab", () => {
  const origin = { id: "18446744073709551615", tab: 1, window: 2 };
  const sibling = { ...origin, id: "18446744073709551614" };
  assert.deepEqual(siblings([origin, { ...sibling, tab: 3 }, { ...sibling, window: 1 },
    sibling], "0xffffffffffffffff"), [sibling]);
  assert.throws(() => siblings([], "1"));
});

test("Accept quoted paths and optional line numbers but reject line zero", () => {
  assert.deepEqual(openFile('"index.ts":32', process.cwd()),
    { action: "open", path: resolve("index.ts"), line: 32 });
  assert.equal(openFile("index.ts", process.cwd()).line, 1);
  assert.throws(() => openFile("index.ts:0", process.cwd()));
});

test("Collect multi-file edits and skip failed writes, duplicates, and missing files", () => {
  const result = (toolName, fields) => ({ message: { role: "toolResult", toolName, ...fields } });
  assert.deepEqual(modifiedFiles([
    { message: { role: "assistant", content: [
      { type: "toolCall", id: "a", name: "write", arguments: { path: "index.ts" } },
    ] } },
    result("write", { toolCallId: "a" }),
    result("read", { details: { path: "open/index.mjs" } }),
    result("edit", { isError: true, details: { path: "shared/process.mjs" } }),
    result("edit", { details: { perFileResults: [
      { path: "index.ts" }, { path: "diff/index.mjs" }, { path: "missing" },
    ] } }),
  ], process.cwd()), ["diff/index.mjs", "index.ts"]);
});
