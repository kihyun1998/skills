#!/usr/bin/env bash
# Sync everything this repo installs: the skills for each product, then the mods.
# With no selection it runs install-skills.sh (Claude Code and Codex), install-gemini.sh
# (Antigravity) and install-mods.sh (Claude Code plugins). A selection runs only that
# product's: --claude runs install-skills.sh --claude and install-mods.sh, --codex runs
# install-skills.sh --codex, --antigravity runs install-gemini.sh. --dry-run goes to
# every installer that runs.

set -euo pipefail
pass=(); skills_only=(); skills=0; antigravity=0; mods=0
for arg in "$@"; do
    case "$arg" in
        --dry-run|-n) pass+=(--dry-run) ;;
        --claude) skills_only+=("$arg"); skills=1; mods=1 ;;
        --codex) skills_only+=("$arg"); skills=1 ;;
        --antigravity) antigravity=1 ;;
        *) echo "unknown option: $arg (run install-skills.sh or install-mods.sh for their own flags)" >&2; exit 2 ;;
    esac
done
[ $((skills + antigravity)) -gt 0 ] || { skills=1; antigravity=1; mods=1; }
script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
[ "$skills" -eq 0 ] || { echo '== skills'; "$script_dir/install-skills.sh" ${pass[@]+"${pass[@]}"} ${skills_only[@]+"${skills_only[@]}"}; }
[ "$antigravity" -eq 0 ] || { echo '== antigravity'; "$script_dir/install-gemini.sh" ${pass[@]+"${pass[@]}"}; }
[ "$mods" -eq 0 ] || { echo '== mods'; "$script_dir/install-mods.sh" ${pass[@]+"${pass[@]}"}; }
