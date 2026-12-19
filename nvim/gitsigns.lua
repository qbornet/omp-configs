return function()
  local gs = require("gitsigns")
  gs.setup()
  local buf = vim.api.nvim_get_current_buf()
  gs.attach({ bufnr = buf, force = true })

  local function jump(direction)
    gs.nav_hunk(direction, { target = "all", wrap = true })
  end
  for key, direction in pairs({ ["]c"] = "next", ["[c"] = "prev" }) do
    if vim.fn.maparg(key, "n") == "" then
      vim.keymap.set("n", key, function() jump(direction) end, { buffer = buf })
    end
  end

  -- Attachment and the initial Git diff are asynchronous.
  local function first(attempt)
    if vim.api.nvim_get_current_buf() ~= buf then return end
    local status = vim.b[buf].gitsigns_status_dict
    if status and status.added ~= nil then
      jump("first")
    elseif attempt < 100 then
      vim.defer_fn(function() first(attempt + 1) end, 40)
    else
      vim.notify("Gitsigns indisponible pour ce fichier", vim.log.levels.WARN)
    end
  end
  first(0)
end
