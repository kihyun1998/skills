#!/usr/bin/env bash

set -euo pipefail
dry_run=0; replace_copies=0
for arg in "$@"; do
    case "$arg" in
        --dry-run|-n) dry_run=1 ;;
        --replace-copies) replace_copies=1 ;;
        *) echo "unknown option: $arg" >&2; exit 2 ;;
    esac
done
script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; . "$script_dir/install-lib.sh"
gemini_home="$HOME/.gemini"; skills_home="$gemini_home/config/skills"
report_guidance() {
    local path
    for path in "$gemini_home/AGENTS.md" "$gemini_home/config/AGENTS.md" "$gemini_home/config/GEMINI.md"; do
        [ -e "$path" ] || [ -L "$path" ] || continue
        if [ -L "$path" ] && [ "$(readlink "$path")" = "$instructions_source" ]; then
            echo "  note  $path - links the same instructions as GEMINI.md, so Antigravity loads them twice; left alone" >&2
        else
            echo "  note  $path - Antigravity loads it beside GEMINI.md; left alone" >&2
        fi
    done
}
report_priority_skills() {
    local dir entry name source_dir state shadowed
    for dir in "$gemini_home/skills" "$gemini_home/antigravity-cli/skills"; do
        [ -d "$dir" ] || continue; shadowed=0
        for entry in "$dir"/*; do
            [ -d "$entry" ] || continue; name="$(basename "$entry")"
            source_dir="$(skill_source "$name")" || continue
            state="$(skill_state "$name" antigravity)" || return $?
            [ "$state" = live ] || continue
            if [ -L "$entry" ]; then
                [ "$(readlink "$entry")" != "$source_dir" ] || continue
                echo "  shadow $name - a link to $(readlink "$entry"), which the Antigravity CLI loads instead of $skills_home/$name" >&2
            else
                echo "  shadow $name - a real folder, which the Antigravity CLI loads instead of $skills_home/$name" >&2
                echo "         $(compare_shadow "$entry" "$source_dir" | cut -f2-)"
            fi
            shadowed=$((shadowed + 1))
        done
        [ "$shadowed" -eq 0 ] || echo "$shadowed SHADOWED in $dir, which the Antigravity CLI reads before $skills_home; left alone, even with --replace-copies."
    done
}
echo '[antigravity]'
sync_skills "$skills_home" antigravity "$gemini_home/skills-replaced"
report_priority_skills
sync_instructions "$gemini_home/GEMINI.md" "$gemini_home/skills-replaced"
report_guidance
