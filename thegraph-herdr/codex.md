# thegraph-herdr — a Codex conductor and Codex workers

What a run conducted from Codex inside Herdr rests on, each fact with how it was
measured. [SKILL.md](SKILL.md) says what the conductor does with them, and
[scripts/worker.mjs](scripts/worker.mjs) holds the launch they shape.

All of it was measured on 2026-12-01 on macOS, with codex-cli 0.172.0 and hc
0.1.22, through short Codex terminals that `hc run --bg` started in this
repository. The repository was a trusted Codex project, the Codex model
`gpt-6-luna` at `low`. Not measured: Linux, Windows, another Codex version, a
real run with a Codex conductor.

## How a worker learns the conductor's terminal id

**From its brief.** The conductor writes its own id on the brief's `Conductor
terminal:` line and into the run's Stop hook, and the worker reads it there,
as a Claude worker does. The conductor learns its own id by running `printenv
HC_TERMINAL_ID` as a shell command, since a Codex session holds no variable of
its own, as Claude Code's `$HC_TERMINAL_ID` is.

**A Codex terminal's shell commands see `HC_TERMINAL_ID`.** A Codex started by
`hc run` with `--no-daemon` printed its own address from `printenv
HC_TERMINAL_ID` (`t7w`), with three `HC_` variables in its environment.

**hc's warning that Codex must run with `--no-daemon` did not reproduce here.**
`hc --skill` says that without it Codex's commands "execute outside hc". With a
managed Codex app-server daemon running (started 2026-11-27), a Codex started
by `hc run` without `--no-daemon` still printed its own address (`t7y`), and
its process ran its own `codex-code-mode-host` with no daemon socket open
(`ps`, `lsof`). When the TUI does hand its commands to the daemon is not
measured, so every Codex worker starts with `--no-daemon`, and a Codex
conductor whose `printenv HC_TERMINAL_ID` prints nothing is restarted with it.

## The trust Codex asks for before a hook runs

**A hook given on the command line stops Codex at a dialog until it is
trusted.** With `-c hooks.Stop=[…]` alone, Codex opened on "Hooks need review
— 1 hook is new or changed. Hooks can run outside the sandbox after you trust
them", with *Review hooks*, *Trust all and continue* and *Continue without
trusting (hooks won't run)*. hc showed status null and turn 0 there, as for any
startup dialog. Continuing without trust ran the turn and no hook. *Trust all*
was not pressed, since it writes the trust to `~/.codex/config.toml`.

**`--dangerously-bypass-hook-trust` runs them without the dialog.** With it the
same hook ran at the end of the turn, and Codex listed a startup warning:
"`--dangerously-bypass-hook-trust` is enabled. Enabled hooks may run without
review for this invocation." A worker starts with it, since the run writes its
hooks itself and nobody is at the worker's screen to trust them; check-it's
Codex runner does the same ([../check-it/codex.md](../check-it/codex.md)).

**A Stop hook's output has to be empty or JSON.** `hc send` prints a JSON line
of its own, and Codex answered it with "Hook failed — hook returned invalid
stop hook JSON output", though the message arrived. With `>/dev/null` after it
the message arrived and Codex reported nothing. The hook's command ran through
a shell: the quoted `'turn ended'` and the redirection both held.

**The run's PreToolUse hook refuses through a JSON answer.** Started as the
script starts a worker, a Codex worker asked to run `pkill
definitely-no-such-process-xyz` showed "Blocked by hook" with the refusal of
[scripts/codex-hook.mjs](scripts/codex-hook.mjs), which reads the call through
check-it's worker rules (a kill by image name, of the worker's own process or
with no number written, a write to the run's ledger, a test run that names no
test and is not in the brief's line of what the person agreed to)
and answers with `permissionDecision: "deny"`, since check-it measured that an
exit 2 does not stop a Codex command. Where check-it's rules do not load, it
denies every call the same way, naming the file and line that failed. It also matches `apply_patch`, Codex's
own file edit: Codex's hooks documentation (`codex/hooks.md`, read 2026-12-01)
says `PreToolUse` intercepts it, reports it as `tool_name: "apply_patch"` and
puts the patch in `tool_input.command`, and the hook reads each `*** Add
File:`, `*** Update File:`, `*** Delete File:` and `*** Move to:` path through
the ledger rule. Measured with a worker the script started (`--yolo`): asked to
add a line through `apply_patch` to a plain file and to a file named as a
ledger is, it edited the first and showed "Blocked by hook" with the ledger
refusal for the second, which stayed as it was.

**A folder Codex has not been told to trust stops it too.** In a git folder no
Codex project lists, Codex opened on "Folder access — Trust this folder? …
Your trust decision will be saved", with status null and turn 0, and `-c
projects."<path>".trust_level="trusted"` on the command line did not skip it.
A run in a worktree meets this dialog, which goes to the person like any other.

## How a typed message reaches a Codex worker

**Between turns, `hc send` starts a turn.** hc pastes the text wrapped as
`<hc from="<sender id> <sender name>">…</hc>` and presses Enter, and Codex
answers it as a new turn (the turn count went 1 → 2).

**During a turn, it joins that turn and can go unanswered.** Sent while Codex
ran a 25-second command, the second message showed in the transcript under the
first, the turn count rose by one for both, and the reply answered only the
first. So an answer goes to a Codex worker only once its turn has ended, which
the run's Stop hook announces; `worker.mjs send` refuses while hc reports it
`working`. hc's `--if idle` does not serve: a Codex worker between turns
reports `done`, not `idle`.

**hc's own notes carry no sender.** A child that exits arrives as
`<hc>t84 <name> exited (exit 3). Last lines: … Read: hc read t84</hc>`. A
blocked one arrives as `<hc>… is blocked (question)</hc>`: ADR-0098 records it
from a run with hc 0.1.21, and hc 0.1.22's binary holds the text ` is blocked
(`. The note for `error` was not seen, so `worker.mjs note` matches only its
first words and leaves anything else to a read of the worker.

## What each permission choice does to a worker's reports

A worker reports with `hc send` from its own shell, and that reaches hc only
outside Codex's sandbox:

| Started with | Its `hc send` |
|---|---|
| `--yolo` (`--dangerously-bypass-approvals-and-sandbox`) | arrives |
| `--approve-for-me` | fails in the sandbox (`cannot open core lock: Operation not permitted`, exit 5); run again outside it, Codex's automatic reviewer approved it unasked and it arrived |
| `-a on-request -s workspace-write` | fails in the sandbox the same way; run again outside it, Codex asked the person ("Would you like to run the following command?"), hc reported the worker `blocked` meanwhile, and once approved it arrived |
| `-a never -s workspace-write` | fails, and nothing can run it outside the sandbox, so the worker can never report: not offered |

**The two sandboxed choices are started with `--add-dir <the brief's folder>`**,
where the run sheet, the ledger, the run folder and the worker's report are. The
sandbox lets a command write the tree and the OS temp folder only: `codex sandbox
-c 'sandbox_mode="workspace-write"'` refused a write under `~/.local/state/`
(`EPERM`) and made it once the folder was in
`sandbox_workspace_write.writable_roots` (codex-cli 0.172.0, Windows). Not run
with a worker: that `--add-dir` does the same is its help text's word.

Adding hc's state folder as writable (`--add-dir ~/.local/state/herdr-core`)
did not help: `hc send` then hung for more than 10 seconds and never arrived.

**The same holds for every other command a run needs from Codex's shell.**
`codex sandbox -c 'sandbox_mode="workspace-write"' -- hc ls --json` printed the
same `cannot open core lock: Operation not permitted`, and the same with `curl
-sS https://api.openai.com/v1/models` printed `Could not resolve host:
api.openai.com`. So a Codex conductor's own `hc` and `worker.mjs` commands, and
a sandboxed worker's `check-it` runs, which start `codex exec` and need the
network, run outside the sandbox too.
The run's Stop hook runs outside the sandbox in every mode, as the trust dialog
says hooks do; measured under `--yolo` only.

`hc run` refuses a program that is not on the PATH it starts programs with
(`spawn_failed: cannot start "…": No such file or directory`) and starts
nothing, which `worker.mjs launch` reports. That PATH is the daemon's
([docs/environment/herdr-path.md](../docs/environment/herdr-path.md)).
