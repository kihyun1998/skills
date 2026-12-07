# thegraph-herdr — a Claude Code worker's start, as hc sees it

What `worker.mjs launch` reads while a Claude Code worker starts, each fact
with how it was measured. [SKILL.md](SKILL.md) says what the conductor does with
each outcome, and [scripts/worker.mjs](scripts/worker.mjs) holds the watch.

All of it was measured on 2026-12-07 on Windows 11 Pro, with Claude Code
2.1.337 and hc 0.1.23, through two terminals started the way the script starts a
worker, `hc run --bg --json --name … --cwd … claude --model haiku --effort low
--dangerously-skip-permissions --settings <hooks file> "Reply with the word ok."`,
with `hc get --json` sampled every 500 ms for 60 and 75 seconds (#193). The
hooks file was the run's, its Stop hook's `hc send` replaced by an `echo`.
Times are from the moment `hc run` was called, read from `status_ms`. Not
measured: macOS or Linux, another Claude Code version, the `auto` and
`manual` modes, a startup dialog other than folder trust, and what Claude Code
does once that dialog is answered, since answering it writes the folder's trust
into `~/.claude.json`.

## A folder Claude Code has not trusted

**Claude Code reports its folder-trust dialog to hc as `blocked`.** In a
folder neither it nor any folder above it trusted in `~/.claude.json`, Claude
Code opened on "Accessing workspace: … Quick safety check: Is this a project you
created or one you trust?", with *No, exit* and *Yes, I trust this folder*, in
`--dangerously-skip-permissions` mode too. hc showed status `null` and
`reported: false` until 0.67 s, then
`{"app":"claude-code","kind":"permission","msg":"trust this folder","state":"blocked"}`
with `reported: true` and `turn: 0`, unchanged for the 60 seconds watched, and
typed `<hc>… is blocked (permission)</hc>` into the terminal that started it.
So `launch` reports this dialog as `blocked` from hc's status alone.

## A brief that starts

In a trusted folder (this repository), the same command started its brief:

| From | `status` | `turn` | The screen |
|---|---|---|---|
| `hc run` | `null`, `reported: false` | 0 | empty at 0.07 s |
| 5.0 s | `idle` | 0 | the brief line submitted, and `· Working…` under it |
| 7.1 s | `working` | 0 | `running SessionStart hooks… 3/4`, `esc to interrupt` |
| 12.7 s | `done` | 1 | the answer, `ok` |

**A brief under way can show `idle`.** For about 2 seconds the screen showed
the brief submitted and its spinner while hc showed `idle`; `working` came once
the screen showed the SessionStart hooks running. **`turn` stays 0 through the
whole first turn** and becomes 1 when it ends, so `turn` above 0 is no sign of a
first turn under way, only of one finished.

On 2026-12-02 (Claude Code 2.1.334) two workers whose brief was under way, the
spinner on their screen, showed neither `working` nor a `turn` above 0 for the
whole 30-second watch, and `working` soon after (#193). Whether they showed
`idle` or nothing, and why for so long, was not measured.

## What `launch` takes from this

`blocked` is a prompt, the folder-trust dialog among them; `working` is a
turn under way, and a `turn` above 0 one already ended, so either means the
brief became a turn; anything else when the watch ends is
`unknown`, since a brief already under way shows it as well as a dialog that
reports nothing would. hc's own guidance (`hc --skill`, *Status, recovery, and
cleanup*) says not to guess status from screen text, so `launch` reads none: it
prints the screen for a person.
