local gs = require("gitsigns")

gs.setup({
  signcolumn = false,
  attach_to_untracked = true,
  on_attach = function(buf)
    vim.keymap.set("n", "<leader>gh", function()
      gs.nav_hunk("next", { target = "all", wrap = true })
    end, { buffer = buf, desc = "Next Git hunk" })
  end,
})

vim.keymap.set("n", "<leader>gs", function()
  gs.toggle_signs()
end, { desc = "Toggle Git signs" })

require("diffview").setup({})
