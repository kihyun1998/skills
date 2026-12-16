#!/usr/bin/env bash

set -euo pipefail
dry_run=0
for arg in "$@"; do
    case "$arg" in
        --dry-run|-n) dry_run=1 ;;
        *) echo "unknown option: $arg" >&2; exit 2 ;;
    esac
done
script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; . "$script_dir/install-lib.sh"
source="$repo_root/docs/environment/cargo-config.toml"
case "$(uname -s)" in
    MINGW*|MSYS*|CYGWIN*) include_path="$(cygpath -m "$source")" ;;
    *) include_path="$source" ;;
esac
cargo_home="${CARGO_HOME:-$HOME/.cargo}"; config="$cargo_home/config.toml"
entry="include = [{ path = \"$include_path\" }]"
echo '[cargo]'
[ ! -f "$cargo_home/config" ] || echo "  note  $cargo_home/config - the old file name; Cargo reads it too, and warns while both exist" >&2
if [ ! -e "$config" ]; then
    echo "  write $config - includes $include_path"
    run mkdir -p "$cargo_home"
    [ "$dry_run" -eq 1 ] || printf '%s\n' "$entry" > "$config"
elif grep -qF "$include_path" "$config"; then
    echo "  ok    $config - already includes $include_path"
elif grep -qE '^[[:space:]]*include[[:space:]]*=' "$config"; then
    echo "  skip  $config - it has its own include list; add { path = \"$include_path\" } to it" >&2
else
    echo "  add   $config - includes $include_path, above what it already holds"
    if [ "$dry_run" -eq 0 ]; then
        tmp="$config.install-cargo"
        { printf '%s\n\n' "$entry"; cat "$config"; } > "$tmp" && mv "$tmp" "$config"
    fi
fi
echo "${dry_prefix}Done."
