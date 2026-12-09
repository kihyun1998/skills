#!/usr/bin/env bash

set -euo pipefail
dry_run=0; replace_copies=0; targets=()
for arg in "$@"; do
    case "$arg" in
        --dry-run|-n) dry_run=1 ;;
        --replace-copies) replace_copies=1 ;;
        --claude) targets+=(claude) ;;
        --codex) targets+=(codex) ;;
        *) echo "unknown option: $arg" >&2; exit 2 ;;
    esac
done
[ "${#targets[@]}" -gt 0 ] || targets=(claude codex)
script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; . "$script_dir/install-lib.sh"
linked_in() {
    if [ "$dry_run" -eq 0 ]; then [ "$(readlink "$1" 2>/dev/null)" = "$2" ]; return; fi
    [ -L "$1" ] || [ ! -e "$1" ] || [ "$replace_copies" -eq 1 ]
}
retire_codex_skills_home() {
    local old_home="$1" new_home="$2" link target name source_dir verdict state pruned=0 kept=0 shadowed=0
    [ -d "$old_home" ] || return 0
    [ "$(cd "$old_home" && pwd -P)" != "$(cd "$new_home" 2>/dev/null && pwd -P)" ] || return 0
    for link in "$old_home"/*; do
        [ -e "$link" ] || [ -L "$link" ] || continue; name="$(basename "$link")"
        if [ -L "$link" ]; then
            target="$(readlink "$link")"
            case "$target" in
                "$repo_root"/*)
                    state="$(skill_state "$name" codex)" || return $?
                    if [ "$state" != live ]; then
                        echo "  prune $name - $(prune_reason "$state" codex)"
                    elif linked_in "$new_home/$name" "$(skill_source "$name")"; then
                        echo "  prune $name - moved to $new_home"
                    else
                        echo "  keep  $name - not linked in $new_home, so removing it here would lose it" >&2; kept=$((kept + 1)); continue
                    fi
                    run rm "$link"; pruned=$((pruned + 1)); continue ;;
            esac
            echo "  left  $name - a link to $target, not this repo's; Codex still reads it here" >&2
        elif source_dir="$(skill_source "$name")"; then
            verdict="$(compare_shadow "$link" "$source_dir")"; shadowed=$((shadowed + 1))
            echo "  shadow $name - a real folder of this repo's skill; Codex reads it beside $new_home" >&2; echo "         ${verdict#*$'\t'}"; echo '         left alone: move or delete it yourself'
        else
            echo "  left  $name - a real folder, not this repo's; Codex still reads it here" >&2
        fi
    done
    [ $((pruned + kept + shadowed)) -eq 0 ] || echo "${dry_prefix}$pruned pruned, $kept kept, $shadowed SHADOWED in $old_home, which Codex keeps only for backward compatibility."
}
sync_agents() {
    local agents_home="$1/agents" backup_home="$1/skills-replaced" live=() link target skill agent kept
    for target in "$repo_root"/*/agents/*.md; do
        skill="$(dirname "$(dirname "$target")")"
        [ -f "$target" ] && [ -f "$skill/SKILL.md" ] || continue
        if should_install_skill "$skill" claude; then live+=("$target"); else status=$?; [ "$status" -eq 1 ] || return "$status"; fi
    done
    for link in "$agents_home"/*.md; do
        [ -L "$link" ] || continue; target="$(readlink "$link")"
        case "$target" in "$repo_root"/*) ;; *) continue ;; esac
        kept=0; for agent in ${live[@]+"${live[@]}"}; do [ "$agent" != "$target" ] || kept=1; done
        [ "$kept" -eq 0 ] || continue
        echo "  prune $(basename "$link") - no longer an agent in this repo"; run rm "$link"
    done
    for target in ${live[@]+"${live[@]}"}; do sync_file "$target" "$agents_home/$(basename "$target")" "$backup_home"; done
}
record_node() {
    local recorded="$1/check-it-node" node
    # Git Bash rewrites the "/" in node's -e argument into its own install path unless told not to.
    node="$(MSYS2_ARG_CONV_EXCL='*' node -e 'process.stdout.write(process.execPath.replace(/\\/g, "/"))' 2>/dev/null)" || node=''
    if [ -z "$node" ]; then echo "  skip  check-it-node - no node on PATH, so check-it-reviewer's hook looks for node on its own PATH" >&2; return 0; fi
    if [ "$(cat "$recorded" 2>/dev/null)" = "$node" ]; then echo "  ok    check-it-node - $node"; return 0; fi
    echo "  write check-it-node - $node"
    [ "$dry_run" -eq 1 ] || printf '%s\n' "$node" > "$recorded"
}
for agent in "${targets[@]}"; do
    case "$agent" in
        claude) agent_home="$HOME/.claude"; skills_home="$agent_home/skills" ;;
        # Codex reads user skills from ~/.agents/skills; $CODEX_HOME/skills is its deprecated root
        # (openai/codex 57b493a, codex-rs/ext/skills/src/host_roots.rs).
        codex) agent_home="${CODEX_HOME:-$HOME/.codex}"; skills_home="$HOME/.agents/skills" ;;
    esac
    echo "[$agent]"; sync_skills "$skills_home" "$agent" "$agent_home/skills-replaced"
    case "$agent" in
        claude)
            sync_instructions "$agent_home/CLAUDE.md" "$agent_home/skills-replaced"
            sync_agents "$agent_home"
            ! should_install_skill "$repo_root/check-it" claude || record_node "$agent_home" ;;
        codex)
            retire_codex_skills_home "$agent_home/skills" "$skills_home"
            sync_instructions "$agent_home/AGENTS.md" "$agent_home/skills-replaced"
            # Codex reads only the first non-empty of AGENTS.override.md and AGENTS.md here.
            [ ! -s "$agent_home/AGENTS.override.md" ] || echo "  note  AGENTS.override.md is non-empty, so Codex reads it instead of AGENTS.md" >&2 ;;
    esac
done
