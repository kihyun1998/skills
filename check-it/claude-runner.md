# check-it — a review on Claude

Read this where a review's row names Claude as its runner (*Each review's runner and model* in [SKILL.md](SKILL.md)): from Claude Code every row but those that name Codex, the decision model's and the proving agent's included, and from Codex or Antigravity a row the person changed to Claude.

**A review whose row's runner is Claude runs through the script**, from
every product (#218), which prints the report's path and its cost line;
`review` starts it, or `run` for one review on its own:

```
node <check-it>/scripts/check-it.mjs run <review> --caller <claude, codex or antigravity> --runner claude --model <opus, sonnet, haiku or fable> [--effort <effort>] [--unverified] --issue <issue> [--issue-file <issue file>] --run-folder <run folder> --ledger <ledger> [--findings <report> ...] [--change <file>] [--sheet <run sheet>]
```

- **Whether the script starts it**, `--unverified` included, is *Each
  review's runner and model* in SKILL.md.
- **The model is the row's Claude alias, and the effort its Claude effort.**
  Claude's CLI has no
  model listing, so the script holds what it takes: the aliases and efforts
  *Each review's runner and model* in SKILL.md names, from `claude --help`
  (Claude Code 2.1.332). Any other is refused with exit
  1 before anything starts, and none is put in its place. The call passes no
  `--fallback-model`, so Claude Code puts no other model in place either, and
  the cost line names the model it ran on.
- **It runs as a fresh `claude -p`, with the prompt on stdin** (#164). The
  exact call is `RUNNERS.claude` in [scripts/runners.mjs](scripts/runners.mjs):
  `-p`, `--output-format json`, `--no-session-persistence`, so nothing is kept
  and the session cannot be resumed, and the model and the effort, started in
  the repository. The prompt goes on stdin, since a Windows command line holds
  32,767 characters; Claude Code caps piped stdin at 10 MB (its headless
  documentation).
- **Its tools are cut by the CLI, not by the prompt.** `--tools` gives the
  session only `Read`, `Grep`, `Glob`, `Bash`, `PowerShell` on Windows,
  `WebFetch` and `WebSearch`: no other built-in tool is in the session at
  all, `Agent`, `Skill`, `Write`, `Edit`, `NotebookEdit` and the task and
  message tools among them. `--disallowedTools "mcp__*"` removes every MCP
  tool and `--strict-mcp-config` loads no MCP server. `--permission-mode
  dontAsk` denies every call that would ask, and `--allowedTools` approves
  the tools above, so no call waits on a prompt nobody can answer. A bare
  tool name approves every use of that tool (its permissions documentation:
  `Bash` matches all Bash commands), so the shell is held by the hook, below.
- **A hook holds the shell, and every file write.** `--settings` adds a
  `PreToolUse` hook on `Bash|PowerShell|Write|Edit|NotebookEdit` that runs
  [scripts/claude-hook.mjs](scripts/claude-hook.mjs). A shell call it decides
  with the review rules ([scripts/model-run-check.mjs](scripts/model-run-check.mjs),
  *Briefing the fresh agents* in [SKILL.md](SKILL.md)), as Codex's and
  Antigravity's hooks do. A `NotebookEdit`, a tool no review is given, it
  refuses (#218). A `Write` or `Edit` it refuses unless the file's real
  path is under the proving agent's copy (below). The hook is in exec form,
  `node` and the script's path, and the copy's, as an argument list with no
  shell, so a path with a space or a quote in it needs none; it blocks the
  call when it fails or passes its 30 s (`onFailure: "block"`). Where its
  rules do not load, such as a half-written change to them in the working
  tree the installed skills link to, it refuses every call with exit 2 and a
  message naming the file and line, which the review is told to pass to the
  person (#211).
  `disableAllHooks: false` in the same settings keeps a user setting that
  turns hooks off from turning this one off. A hook that blocks a call stops
  it before any allow rule is read (the permissions documentation), so no
  allow rule in the person's settings lets a file tool past it.
- **It reads the person's user settings only** (`--setting-sources user`). A
  `-p` run never shows the folder trust dialog, and a reviewed tree's
  `.claude/settings.json` hooks, `env` block and `apiKeyHelper` run in it, and
  its `.mcp.json` servers connect; Claude Code's permissions documentation
  gives this flag first for a `-p` run in a repository you did not write. So
  the tree's own `CLAUDE.md` is not loaded for it either; the brief has every
  review read the guidance files itself.
- **The issue's text is in the prompt** where the caller gives
  `--issue-file`, as for any review.
- **It probes in a copy.** The hook lets a shell
  command outside the repository copy the files git lists into the review's
  own folder in the run folder and run there, so the spec and rules
  reviewer's and `comment-it`'s findings carry their own evidence, unlike on
  Codex. It has no file-writing tool, so it
  writes its probes with the shell.
- **The proving agent on Claude writes only in a copy**, made, named in its
  prompt and deleted as on Codex ([codex.md](codex.md)). For it `--tools`
  adds `Write` and `Edit`, `--add-dir` makes the copy a working directory,
  and the hook is given the copy: it approves a `Write` or `Edit` whose real
  path is under the copy's real path, with no `..` in it, that is not itself
  a link and does not start with two slashes or backslashes, and refuses
  every other, as Antigravity's hook does (#164). The hook, not an allow rule,
  approves it, since an allow rule for a path holds only where the requested
  path and the file it resolves to both match it (the permissions
  documentation), and macOS's temporary folder is `/var/...` by name and
  `/private/var/...` by real path; a hook's `allow` approves a call in
  `dontAsk` (the permission modes documentation). The hook still refuses a
  shell write into the repository.
- **Its report is saved** where `name` puts it, beside `--sheet` where given,
  only when the result's `subtype` is `success`, `is_error` is not true and
  its `result` text is not empty; a `.part` an earlier run left is removed
  before `claude` starts.
- **It is stopped after 30 minutes**, as on Codex.
- **Its cost line** sums the result's `modelUsage`: input as `inputTokens`
  plus `cacheReadInputTokens` and `cacheCreationInputTokens`, cached as
  `cacheReadInputTokens`, and `outputTokens`, with the wall time; it names
  each model `modelUsage` lists as the one the review ran as, which can
  include a smaller model Claude Code calls itself. No dollar figure is given:
  `total_cost_usd` is an estimate made on the client (its headless
  documentation).
- **When it fails from Codex or Antigravity, it falls back to the calling
  product without asking.** The
  script exits 3 when Claude says it is out of usage and 4 on any other
  failure: no `claude` on PATH (on Windows also not at
  `%USERPROFILE%\.local\bin\claude.exe`, where its installer puts it, nor
  as the `node_modules\@anthropic-ai\claude-code\bin\claude.exe` beside an
  npm install's `claude.cmd` on PATH, both seen on a GitHub Windows runner on
  2026-12-10, #218), a
  startup that fails, a non-zero exit, the time
  limit, an error result, an empty result, no `modelUsage`. Either way the
  review runs again on the calling product, its row's model in that column,
  through the script, and the result names it as fallen back, with what the
  script said. **From Claude Code there is no other product to fall back
  to**: the same exits mean the review did not run, and the result reports it
  as not run with what the script said, never as passed. Out of usage is read from the messages Claude Code's errors
  documentation lists (*You've hit your session limit* and the other limits
  and budgets, *Credit balance is too low*, *spend limit reached*, *exceeds
  your group's budget*, *now requires usage credits*), with the Codex
  patterns.
- **What nothing holds**: what the Codex route leaves open (*What nothing
  holds* in [codex.md](codex.md)): a command that reads a stored credential
  and calls a model API or a tracker's write API itself. The shell gets the
  whole environment, token variables included, but `ANTHROPIC_API_KEY`,
  which the script takes out of every runner's environment so a review
  draws on the person's subscription and not on an API key (#218), and runs
  outside any sandbox, so a command that writes outside
  the repository runs, as for a Claude reviewer. And an installed mod that
  answers `tool.check` can approve a call this hook blocked, and in `dontAsk`
  one that nothing but the mode would deny, where the session has no managed
  settings, no `managed-mcp.json` and no Team or Enterprise login (the
  permissions documentation, *Precedence among rules, hooks, and mods*); this
  repository's mods answer none, and `--safe-mode`, which would drop every
  mod, drops this hook too.
- **What is measured, and what is not.** Measured on Linux on 2026-12-10
  (Claude Code 2.1.341, #218): a `claude -p --tools Read,Grep,Glob` run
  listed only those three tools and had no shell, its JSON result carried
  `modelUsage`, `usage` and `duration_ms`, and three such runs started at
  once all ended. Every other flag comes from `claude --help` (Claude Code
  2.1.332) and Claude Code's documentation read raw on 2026-11-30 (headless
  mode, CLI reference, permissions, permission modes, hooks, tools reference,
  Agent SDK result message, errors, setup), and the tests run `claude` as a
  test double. Whether `dontAsk` with these rules lets every read a review
  needs run, whether the hook's `allow` lets the proving agent's `Write` and
  `Edit` run there, whether a Codex conductor's sandbox lets the `claude` it
  starts reach its API, and any `claude -p` run on Windows, is for the real
  runs (#171, #218).
