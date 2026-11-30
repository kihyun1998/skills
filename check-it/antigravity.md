# check-it — a review on Antigravity

Read this where a review's row names Antigravity as its runner (*Each review's runner and model* in [SKILL.md](SKILL.md)): from Antigravity every row, the decision model's and the proving agent's included, and from Claude Code or Codex a row the person changed to Antigravity.

**A review whose row's runner is Antigravity runs from the same prompt** a
Claude reviewer gets, through the script, which prints the report's path and
its cost line, and is awaited like any check:

```
node <check-it>/scripts/check-it.mjs run <review> --caller <antigravity, claude or codex> --runner agy --model <model> [--unverified] --issue <issue> [--issue-file <issue file>] --run-folder <run folder> --ledger <ledger> [--findings <report> ...] [--change <file>] [--sheet <run sheet>]
```

- **`--caller` is the product running this skill**, `antigravity` from
  Antigravity, `claude` from Claude Code and `codex` from Codex, and the model
  is the row's Antigravity slug. Whether the script starts a pairing with
  another calling product, `--unverified` included, is *Each review's runner
  and model* in SKILL.md. It takes no `--effort`: an `agy` slug
  carries its effort (`gemini-4-neon-high`). `proving` takes `--findings` and
  `pick-confirm` takes `--change`, and `lens` on `thegraph`'s open-decision
  route, as their `prompt` does, and in a cluster
  `pick-confirm` takes `--child` with `--sheet`, as `name` does.
- **The model is checked before anything starts.** The script reads `agy
  models`, Antigravity's own listing, and stops with exit 1, starting nothing,
  where the slug is not in it or an effort is given. No other model is put in
  its place, so that review is not run, and the result names the row and what
  the listing named. A listing `agy` could not give is a failure of the run
  (exit 4, below). Headless `agy` also exits 1 on a `--model` it does not know
  rather than run another (its headless-mode documentation).
- **It runs headless in plan mode, with the prompt on stdin** (#162). The exact
  call is `RUNNERS.agy` in [scripts/runners.mjs](scripts/runners.mjs): `--mode
  plan`, `--input-format stream-json` and `--output-format stream-json`, the
  model, and the repository as a workspace folder through `--add-dir`. The
  prompt goes on stdin as one `user` event, and stdin then closes, which ends
  the session after that turn; a Windows command line holds 32,767 characters,
  too few for a prompt that carries a skill's body. The report is the `result`
  event's `response`, which the script writes, so the model writes nothing.
- **The deny hook is written for the run.** `agy` reads hooks only from
  `hooks.json` in a workspace's `.agents/` folder, in `~/.gemini/config/` and
  in an installed plugin, and takes none on its command line. So the script
  makes `<run folder>/<report name>.agy`, with a line in the ledger, writes the
  hook there as `.agents/hooks.json`, and starts `agy` in that folder, which
  makes it a workspace folder; the person's `~/.gemini` is not touched. The
  folder is deleted once `agy` ends, passed or failed, its size written in the
  ledger; one already there stops the run before anything starts, and one the
  script cannot delete is named in what it prints, as the proving copy is.
- **The hook decides every tool call** (#162): a `PreToolUse` hook matching
  every tool runs [scripts/agy-hook.mjs](scripts/agy-hook.mjs), and answers
  each call with `auto_approve` or `deny`. It approves a file read, a listing,
  a search, a web search or page read, and a background task's status;
  `auto_approve` is needed because headless `agy` soft-denies a tool its
  policy would ask about, and the run goes on without it. A shell command goes
  through `check-it-reviewer`'s decision script, as on Codex, with the
  repository named to it and the hook folder held like the repository, each
  under the path the script gave and under its real path, so a command that
  names either through a link (macOS's `/private/var/…` for `/var/…`) is
  refused too. The hook's own environment goes with it, so `~` and `$TMPDIR`
  read as they do for a Claude reviewer, with `CLAUDE_PROJECT_DIR` set to the
  repository. A command's working directory is the `Cwd` the model fills in,
  not one the harness gives as on Claude Code and Codex, so one that is not an
  absolute path is refused, and none at all is the hook folder. It denies every
  file-writing tool, the proving agent's writes in its copy aside, and every
  other tool: a sub-agent, a message to another agent, a schedule, a
  permission request, a question, input sent to a running task, the browser
  and any MCP tool. `deny` is what the hooks documentation calls a hard block.
  On Windows it reads the command as PowerShell, as the Codex hook does;
  which shell `agy` runs it in there is not documented.
- **What nothing holds**: what the Codex route leaves open (*What nothing
  holds* in [codex.md](codex.md)): a command that reads a stored credential
  and calls a model API or a tracker's write API itself. And, since the call
  passes no `--sandbox`, `agy` runs shell commands outside its terminal
  sandbox unless the person's `~/.gemini/antigravity-cli/settings.json` turns
  it on (`enableTerminalSandbox`, off by default): a shell command that writes
  outside the repository and the hook folder runs, as for a Claude reviewer;
  one that names the repository or the hook folder by a name that is not its
  real path either, such as macOS's `/System/Volumes/Data/…`, is not caught,
  as it is not for a Claude reviewer's repository; and one that writes
  through a link is not caught, a link in the proving copy pointing out of it
  and the link the install made to this skill's own scripts among them, since
  only the file tools' paths are resolved through links. Its sandbox
  documentation says `--sandbox` turns the sandbox on in any mode, mounting
  the workspace folders read-write and limiting the network; whether a review
  runs with it is #169's to decide. The reviewed tree's own
  `.agents/hooks.json`, MCP servers and plugins load as well, since the
  repository is a workspace folder, as a Claude Code session loads the
  repository's `.claude` hooks; whether another hook's answer can override
  this one's `deny`, and whether a hook that fails or times out lets the call
  run, is not documented.
- **The issue's text is in the prompt** where the caller gives
  `--issue-file`, as for a Claude review (*Briefing the fresh agents* in
  [SKILL.md](SKILL.md)).
- **It probes as a Claude review does.** The decision script lets a shell
  command outside the repository copy the files git lists into the review's
  own folder in the run folder and run there, so a review makes the copy the
  brief offers, and the spec and rules reviewer's and `comment-it`'s findings
  carry their own evidence, as on Claude, unlike on Codex, whose sandbox
  refuses that copy. Its report's first line, on `Agent` and `Skill`, says
  nothing about `check-it-reviewer` and is not read for it.
- **The proving agent on Antigravity writes only in a copy**, made, named in
  its prompt and deleted as on Codex ([codex.md](codex.md)). The copy's folder
  is a second workspace folder (`--add-dir`), and the hook lets a file tool
  write only under it, its path resolved through links and refused where it
  holds `..`, is itself a link, a dangling one included, or starts with two
  slashes or backslashes, a network path, which is refused before anything is
  looked up so no host is reached (#164), so a link the repository holds does
  not lead a write out of the copy.
- **Its report is saved** where `name` puts it, beside `--sheet` where given,
  only when the `result` event's status is `SUCCESS` and its response is not
  empty; a run that ends `WAITING`, as a plan waiting for approval would, or
  in any other status, is a failure. A `.part` an earlier run left is removed
  before `agy` starts.
- **It is stopped after 30 minutes**, as on Codex.
- **Its cost line** is the `result` event's `usage`: `input_tokens`,
  `cache_read_tokens` and `output_tokens`, with the wall time. No dollar
  figure is given.
- **When it fails from Antigravity there is no other product to fall back
  to.** From Claude Code or Codex the same exits send the review back to the
  calling product, as on Codex (*When it fails from another product* in
  [codex.md](codex.md)), and what this item says about not run holds from
  Antigravity only. The script
  exits 3 when `agy` says it is out of usage and 4 on any other failure: no
  `agy` on PATH (on Windows also not at `%LOCALAPPDATA%\agy\bin\agy.exe`,
  where its installer puts it), a listing it could not give, a hook command
  that would need quoting (whether `agy` runs one with a quoted path in it is
  not measured, #169), a startup that fails, a non-zero exit, the time limit,
  no `SUCCESS` result, an empty response, no usage or one without its input
  and output token counts. Either way the
  review did not run, the script says so, and the result reports it as not
  run with what the script said, never as passed. A floor review not run
  leaves the check incomplete, and the result says that too. Exit 1 is a call
  the script refused (above): fix the call and run it again. Out of usage is
  read with the Codex patterns; what `agy` prints when its quota is spent is
  not documented.
- **What it does not change**: the person's global rules still load
  (`~/.gemini/AGENTS.md`, `~/.gemini/GEMINI.md`, the same two in
  `~/.gemini/config/`, and `~/.gemini/config/rules/*.md`, Antigravity's rules
  documentation), so the report can come back in their language, as on Codex.
- **What is not measured**: all of it. `agy` was not installed where this was
  written; every flag, mode, hook field and output field above comes from
  Antigravity's documentation read raw on 2026-11-29 (headless mode, execution
  modes, hooks, customization discovery, terminal sandbox, models), and the
  tests run `agy` as a test double. Whether plan mode offers a review the
  shell and the proving agent the file tools, and returns the report as a
  `SUCCESS` result rather than a plan waiting for approval, is for the real
  runs (#169).

## From Antigravity

Where [SKILL.md](SKILL.md) says to start a review or the decision model with
`Agent`, an Antigravity caller runs it with `run --caller antigravity` above,
the decision model as `pick` or `pick-confirm`; it waits for each, reads the
report the script saved, and puts the cost line it printed in the result. A
row the person changed to Claude or Codex runs with `--runner claude` or
`--runner codex` ([claude-runner.md](claude-runner.md), [codex.md](codex.md))
where *Each review's runner and model* in SKILL.md lets that pairing run, and
on Antigravity where it does not. Where SKILL.md
says to call `make-it` or `check-it` again with `Skill`, an Antigravity caller
opens that skill's `SKILL.md`, in the folder that holds this skill's folder,
and follows it. What SKILL.md says about `check-it-reviewer`, the agent list
and an `Agent` call started in the background is Claude Code's, and does not
apply.
