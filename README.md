# OMP, Ghostty, and Neovim

Review changes from an Oh My Pi (OMP) session in Neovim without leaving your Ghostty tab. The extension reuses a nearby Neovim pane when possible and opens a split when needed.

## Quick start

You need Linux, Git, a patched GTK build of Ghostty with `+list-panes`, `+split`, and `+focus-pane`, and Neovim with [Gitsigns](https://github.com/lewis6991/gitsigns.nvim) and [Diffview](https://github.com/sindrets/diffview.nvim) installed. The extension was tested with OMP 19.8.4 and Neovim 0.12.7.

With the user-wide setup below, run `omp` in a Ghostty pane from any repository. No extra flags are needed. Try `/open README.md:10` in OMP. If the file exists, Neovim opens it at line 10 and Ghostty focuses the editor pane.

## User-wide setup

The examples assume this project lives in `~/omp-configs`. Adjust the paths if you cloned it elsewhere. Run `omp config path` to check your agent directory. For a fresh installation using the default directory, run these commands once.

```sh
mkdir -p "$HOME/.omp/agent/extensions"
cp -n "$HOME/omp-configs/config.yml" "$HOME/.omp/agent/config.yml"
ln -sT "$HOME/omp-configs" "$HOME/.omp/agent/extensions/omp-nvim"
```

The copy preserves an existing config. If you already have one, merge the settings you want. The extension link picks up project changes when you restart OMP. Keep the checkout in place. The YAML is a separate copy so personal settings stay outside the repository. Review and merge future YAML changes manually.

For Neovim shortcuts and idle pane reuse, see [Neovim setup](#neovim-setup-and-shortcuts) and [the Zsh hook](#reuse-an-idle-zsh-pane).

## Review a completed feature

Ask OMP for the whole feature. The [configuration](config.yml) allows workspace edits without per-file approval. The extension adds a short instruction to finish implementation and checks before handing the work back. It asks for a concise review guide covering key locations, design choices, test results and remaining risks.

1. When you're ready, run `/diff` to review the overall change. Neovim only opens when you invoke a review command.
2. Use `/list-files` to inspect hunks or `/open path:line` to jump to a decision mentioned in the review guide.
3. Give feedback at that location or edit the code yourself. Review the final diff, then stage and commit what you choose to keep.

OMP can still ask for permission to execute commands, run tests or delegate work. Use Ctrl+Enter or click to approve, or press Esc to deny. The built-in commit helper is disabled. The instruction to leave Git operations to you is guidance for the model. Approved shell commands can still run Git.

The configuration limits each subagent to 15 minutes and allows two at once. These limits do not cap total session cost. To set a spending limit for a run, add `--max-cost 5` for example. OMP stops sending new requests when the reported session cost reaches USD 5. Requests already in flight can finish above that amount.

## OMP commands

| Command | What it does |
| --- | --- |
| `/open src/main.zig:32` | Opens an existing file at line 32. Omit the line number to start at line 1. Paths can contain spaces. |
| `/list-files` | Lists files changed by the agent on the active branch of your OMP session. Select a file to jump to its first Git hunk. |
| `/diff` | Opens Diffview at the root of the current Git repository. Run `:DiffviewClose` in Neovim to close the view. |

OMP 19.8.4 uses `/open` for links. The extension handles file arguments before OMP runs its built-in command. You can still use `/open`, `/open link`, and `/open url` for links. Use `/nvim-open` for command completion or to open a file named `link` or `url`.

### Which changes appear in the review?

`/list-files` reads the results of `write`, `edit`, and `apply_patch` calls, including edits to multiple files. It also reads available `modifiedFiles` metadata and skips files that no longer exist. Shell commands and subagents can change files without reporting them in this history. Use `/diff` to review changes across the repository.

Gitsigns shows the current Git diff for the selected file. It includes changes you made yourself. A file can still appear in the session history after you commit or revert its changes, even when there are no hunks left to visit.

## Neovim setup and shortcuts

The extension loads its Lua helpers on demand. Keep the [nvim/](nvim/) directory alongside `index.ts`.

To hide Git signs at startup and enable the leader shortcuts even outside OMP, copy [nvim/omp.lua](nvim/omp.lua) to `~/.config/nvim/after/plugin/omp.lua` and restart Neovim. If you already configure Gitsigns or Diffview, merge the relevant settings into your existing setup.

| Normal mode shortcut | Action |
| --- | --- |
| `<leader>gs` | Show or hide Git signs across the Neovim session. |
| `<leader>gh` | Jump to the next hunk, wrapping to the first after the last. Works even when signs are hidden. |

Navigation includes staged and unstaged changes. If your leader key is Space, press Space, then `g`, then `h` to jump to the next hunk.

## How the extension chooses a pane

1. It reads `GHOSTTY_SURFACE_ID` and looks for a foreground Neovim process in another pane of the same window and tab.
2. If no suitable editor is available, it asks an idle Zsh prompt with the optional hook to start Neovim.
3. Otherwise, it creates a split to the right of OMP. It waits for Neovim's RPC server before focusing the pane.

### Reuse an idle Zsh pane

Ghostty can start a program when it creates a split. To let the extension start Neovim in an existing shell, run the following command in that pane or add it to `~/.zshrc`.

```zsh
source "$HOME/omp-configs/shared/omp-nvim.zsh"
```

The hook listens only while Zsh is waiting for input at the prompt. It runs the fixed command `nvim` and leaves panes running other applications alone.

## Troubleshooting

**The extension cannot find the OMP pane.** Run these checks in the shell where you start OMP.

```sh
echo "$GHOSTTY_SURFACE_ID"
ghostty +list-panes --json --executable
```

Ghostty may print the environment variable in hexadecimal and the JSON IDs in decimal. If you use a custom GTK application class, set `OMP_GHOSTTY_CLASS` before starting OMP and pass `--class="$OMP_GHOSTTY_CLASS"` to the Ghostty commands.

**The extension opens a new split instead of reusing Neovim.** Check `:echo v:servername` in Neovim. Discovery relies on the default Linux socket at `$XDG_RUNTIME_DIR/nvim.<pid>.0` and read access to `/proc/<pid>/environ`. A custom socket can prevent discovery.

**A split opens but Neovim does not respond.** The following command creates a real pane to test startup.

```sh
ghostty +split --surface-id="$GHOSTTY_SURFACE_ID" -e nvim
```

The returned ID confirms that Ghostty created the pane. Run `ghostty +list-panes --json --executable` again to check which program started. If Neovim is missing, check that `nvim` is on the Ghostty process's `PATH`.

## Tests

Run the unit tests from the project root with Node.js.

```sh
node --test
```
