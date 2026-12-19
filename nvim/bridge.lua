local dir = vim.fn.fnamemodify(debug.getinfo(1, "S").source:sub(2), ":h")

return function(request)
  local ok, err = pcall(function()
    if request.action == "diff" then
      dofile(dir .. "/diffview.lua")(request.root)
      return
    end

    -- Leave Diffview and unsaved buffers intact.
    if vim.bo.buftype ~= "" or vim.wo.diff or vim.bo.modified then
      vim.cmd.tabnew()
    end
    vim.cmd.edit({ args = { vim.fn.fnameescape(request.path) } })
    if request.action == "hunks" then
      dofile(dir .. "/gitsigns.lua")()
    else
      vim.api.nvim_win_set_cursor(0, { math.min(request.line, vim.api.nvim_buf_line_count(0)), 0 })
      vim.cmd("normal! zvzz")
    end
  end)
  return ok and "ok" or tostring(err)
end
