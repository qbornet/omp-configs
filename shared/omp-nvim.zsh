# Optional. Source from an interactive Zsh running inside Ghostty.
[[ -o interactive && -n $GHOSTTY_SURFACE_ID && -n $XDG_RUNTIME_DIR ]] || return
autoload -Uz add-zle-hook-widget add-zsh-hook
typeset -g _omp_fifo="$XDG_RUNTIME_DIR/omp-zsh-$(printf '%u' "$GHOSTTY_SURFACE_ID")"

_omp_start_editor() {
  local request
  IFS= read -r -u "$1" request || return
  [[ $request == nvim ]] || return
  zle -I
  command nvim </dev/tty >/dev/tty
  zle reset-prompt
}

_omp_prompt_ready() {
  [[ $CONTEXT == start ]] || return
  [[ -p $_omp_fifo ]] || mkfifo -m 600 "$_omp_fifo" || return
  exec {_omp_fd}<>"$_omp_fifo" || return
  zle -F -w "$_omp_fd" _omp_start_editor
}

_omp_prompt_done() {
  [[ -n ${_omp_fd:-} ]] || return
  zle -F "$_omp_fd"
  exec {_omp_fd}>&-
  unset _omp_fd
}

_omp_cleanup() {
  [[ -p $_omp_fifo ]] && unlink "$_omp_fifo"
}

add-zsh-hook zshexit _omp_cleanup
zle -N _omp_start_editor
add-zle-hook-widget line-init _omp_prompt_ready
add-zle-hook-widget line-finish _omp_prompt_done
