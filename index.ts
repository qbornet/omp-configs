import type { ExtensionAPI, ExtensionContext } from "@oh-my-pi/pi-coding-agent";
import { diff } from "./diff/index.mjs";
import { listFiles } from "./list-files/index.mjs";
import { openFile } from "./open/index.mjs";
import { show } from "./shared/ghostty.mjs";

const reviewInstructions = [
  "For implementation requests, finish the requested feature and run relevant checks before asking for review.",
  "Respect approval prompts. Leave editor navigation, staging, commits and pushes to the user unless explicitly requested.",
  "End with a concise review guide: file:line references for key changes, important design trade-offs, checks run and remaining risks.",
].join(" ");

export default function (pi: ExtensionAPI) {
  pi.on("before_agent_start", ({ systemPrompt }) => {
    const parts = typeof systemPrompt === "string" ? [systemPrompt] : systemPrompt;
    if (!parts.includes(reviewInstructions)) return { systemPrompt: [...parts, reviewInstructions] };
  });

  const command = (description: string, request: (args: string, ctx: ExtensionContext) => unknown) => ({
    description,
    async handler(args: string, ctx: ExtensionContext) {
      try {
        const target = await request(args, ctx);
        if (target) await show(target, ctx.cwd);
      } catch (error) {
        ctx.ui.notify(error instanceof Error ? error.message : String(error), "error");
      }
    },
  });
  pi.registerCommand("list-files", command("List files changed by the agent", (_, ctx) => listFiles(ctx)));
  pi.registerCommand("diff", command("Open the repository in Diffview", (_, ctx) => diff(ctx.cwd)));
  const open = command("Open file[:line] in Neovim", (args, ctx) => openFile(args, ctx.cwd));
  pi.registerCommand("nvim-open", open);

  // OMP 19 reserves /open for URLs. Input runs before built-in dispatch.
  pi.on("input", async (event, ctx) => {
    const match = event.text.trim().match(/^\/open\s+(.+)$/);
    if (!match || /^(link|url)$/i.test(match[1])) return;
    await open.handler(match[1], ctx);
    return { handled: true };
  });
}
