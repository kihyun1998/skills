# What a step makes, and when it goes

The one copy of the cleanup rules. Every skill in this catalog that makes
something heavy points here instead of restating them
([ADR-0103](../docs/adr/0103-what-a-step-makes-it-deletes.md)). `clean-it` is
what a person runs to find what these rules missed.

## What counts

Anything a step makes outside the change itself that would still be on the disk
when the step ends:

- **copy**: a repository copied or cloned for a review, a probe, a baseline or a
  consumer build;
- **build**: a toolchain's output (`target/`, `build/`, `.dart_tool/`,
  `dist/`) anywhere outside the working tree's own;
- **tool state**: what a tool writes for itself while it runs, such as TLC's
  metadata folder, or what a lane run writes that the repository does not keep,
  such as a fuzz run's new corpus entries and artifacts;
- **install**: dependencies installed into a copy (`node_modules`, a venv,
  `pub get` in a copy);
- **tool**: a tool downloaded to run once;
- **worktree**: `git worktree add`;
- **process**: anything started that outlives the command that started it, such
  as a dev server or a watcher.

A report, a run sheet and the files named after it are not in this list: their
own skills say when they go. A run's page and a `ki-grilling` session's page are
kept when the run or the session ends, and go only through `clean-it` on the
person's yes.

## The run folder

Everything a step makes goes under one folder, the **run folder**, so that one
path finds it, deletes it, and names the processes that belong to it:

- in a `thegraph` run, `<run sheet>.made/` beside the run sheet;
- in a `thegraph-herdr` run, the conductor's, which each worker's brief names,
  so every worker's items are under one path;
- otherwise `made/` in the session's scratchpad where the harness gives one, or
  else a folder `made-<yyyymmdd-hhmm>-<8 random hex>` in the OS temp folder. The
  scratchpad's other files are not the run folder's.

**It is made when the run starts**, by whoever writes the run sheet, or by the
step that starts the run where there is none: `check-it`'s script stops where
it is not a folder.

**Each step works in a folder of its own inside it**, `<run folder>/<step>/`,
since steps run at the same time: a `check-it` review started from a prompt
file in `<run folder>/<review>.<16 hex digits>/`, the folder its prompt names,
and the proving agent `run` starts in `<run folder>/proving/`. **The run folder itself is no step's item**: a step deletes its own folder,
never the run folder, which goes only at the run's end.

A folder a step has to make directly in the OS temp folder, because a tool
insists, holds an **owner marker**: a file `.made` at its top holding its
ledger line. `clean-it` finds such a folder by that file and by nothing else.

## The ledger

**A step that makes something writes its line when it makes it**, not when it
deletes it: a step that is stopped half way leaves a line that says what to
look for.

```
<path> | <who: session, run, step> | <what: copy/build/tool state/install/tool/worktree/process> | <when deleted: step end/run end/kept>
```

- In a `thegraph` run the file is `<run sheet>.made.md` (the conductor's in a
  `thegraph-herdr` run), the run sheet named as `thegraph` names it; otherwise
  `made.md` in the run folder. A ledger has no other name, and the hook below
  guards only these two.
- **An agent handed a ledger's path appends to that path as written**: a
  reviewer, a proving agent or a worker builds no ledger path from these names.
  A reviewer that wrote its lines to `<ledger>.made.md` left them out of the
  run's.
- A process's `<path>` is its pid and the command line it was started with.
- **The ledger is only appended to.** Every agent of a run shares it, so no
  line is edited and the file is never written whole: an agent that reads it
  and writes it back drops the lines another appended in between, as
  concurrent `check-it` reviewers did in three runs. A line goes on with `>>`
  (`Add-Content` in PowerShell). In a `check-it` review and in a
  `thegraph-herdr` worker a hook refuses a `Write` or `Edit` on a ledger and
  any shell write to one but an append (`check-it/SKILL.md`).
- **A deleted item gets a line of its own**, `<path> | deleted, <size>`, its
  path written as in the line that made it, the size measured with `du -sh`
  just before deleting. That line is the record of what was freed.
- **`kept` is only for something a person asked to keep**: the item is moved
  out of the run folder, to where the person says, and a line
  `<path> | kept, <new path>, <who asked>` records it, so the run's end does not
  take it.
- **A line is read with the others of its path.** An item is open, still on the
  disk, while its own line's last field is not `kept` and no `deleted`,
  `kept` or `moved` line names its path; `moved` is `thegraph`'s, for a
  worktree another run's ledger took over. A line made `kept` when the item was
  made, as `design-it`'s owner marker is, needs no second line. A ledger
  written before 2026-11-24 carries a deletion at the end of the item's own line
  (`… | <when deleted> | deleted, <size>`), which reads as the item's line and
  its `deleted` line at once, and a later `kept` in the item's own line, its
  path already the new one, which reads as kept.

## When it goes

**At the end of the step that made it**, with its size written. A step's end is
before it reports: a review copy goes before the review's report is saved, a
probe before its number is written down.

**At the run's end** go a worktree the run worked in and the run folder itself,
after every item still open has been deleted or kept. An item whose line ends
`run end, the person asked first`, as the brief and output `check-it` keeps
of a review run that failed, is put to the person first, with its size: kept,
it is moved out as `kept` says; otherwise it is deleted with the rest. The closing
report names the total freed and each kept item with its path. Then the ledger
goes, with the run sheet in a `thegraph` run and with the run folder otherwise;
a ledger found later is a run that did not end.

**The run's end** is where `thegraph` and `thegraph-herdr` end a run. A run
started over or moved ends its earlier attempt, apart from its worktree and
branch, which the new run takes over; how, with that attempt's record, claim,
worktree ledger line and live workers, is `thegraph`'s run sheet section. Then
its run folder goes whole.
`thegraph`'s *that run is over* ends another run, by these rules. Outside
them it is the session's end, which nothing marks, so it is read as the moment
the agent hands the finished task back to the person, in its final report. A
session closed before that leaves its ledger for `clean-it`.

### How a delete is written

**An `rm` names its target as a literal absolute path, or as a variable
written `"${VAR:?}"`**, a glob after it outside the quotes
(`"${RF:?}"/*-prompt.txt`). Claude Code's own dangerous-rm check stops each form
below at a permission prompt even with permissions bypassed
(`--dangerously-skip-permissions`), and denies the delete after a while when
nobody answers, so a run meant to need no person stalls on it or loses the
delete. Each form is given with the message that check gives it, read from the
2.1.339 binary:

- a path through `..`: *a Windows path this check cannot place*
  (`<run folder>/lens-copy/../lens-files.lst` was one);
- a variable written any other way: *possibly-empty variable path*;
- a command substitution (`$(...)` or backticks): *the target is the output of
  a command substitution*;
- a `cd` earlier in the same command: *can't follow the directory changes in
  this command*;
- a script passed to `bash -c`: *in a shell -c script, on a target built from a
  value known only when it runs*.

`"${VAR:?}"` stops the command where the variable is empty, the check's own
message offers it, and workers told to write it so met no prompt.
`"${VAR:?}"` is bash's form: in PowerShell it names a
drive-qualified variable, which is empty (`$D = 'C:\x'; "[${D:?}]"` prints
`[]`), so a PowerShell delete names its target as a literal absolute path.
PowerShell's `Remove-Item` was not measured against the check.

### Builds

**A build goes inside the tree it builds, and is deleted with that tree.**
Each tree then has one build folder of its own, so one tree is never
served another's binaries: two reviewers building different trees into one
shared folder overwrote one test executable's name, and one of them ran a
binary built before the change (reported by a worker, not reproduced).

- **The main tree** builds into its own output (`target/`, `build/`,
  `.dart_tool/`), which is the repository's, not an item, and no run deletes.
- **A run's worktree** builds inside the worktree; the build goes when the
  worktree is removed at the run's end (*Worktrees*, below).
- **A copy a step makes**, a reviewer's or the proving agent's included, builds
  inside the copy, and the build goes with the copy at the step's end.

No `CARGO_TARGET_DIR`, `--target-dir` or `build.target-dir` (read from
`cargo help build`, Cargo 1.96.0), and no other toolchain's setting for its
build folder, points a build at a folder another tree builds into. A
build a step starts runs with such a variable unset where the environment
sets one: set to an empty string, `CARGO_TARGET_DIR` stops Cargo 1.96.0 with
*the target directory is set to an empty string* (exit 101, tried 2026-11-24). The costs accepted for this: several copies
building at once peak at about 2–3 GB, from 300–600 MB per copy; each copy
builds in full, minutes for Rust; and a crashed run's builds stay until
`clean-it` finds its ledger lines.

### Tool state

Tool state goes to a set place under the step's folder and is deleted with the
step. For TLC, read from `tla2tools.jar` v1.7.4 (the version the retired `statechart` pinned)
with Java 17, and run on 2026-11-20:

- Without `-metadir`, TLC writes `states/` beside the spec. **Each run leaves a
  timestamped folder there, a run that passed included.**
- `-metadir <path>` moves it: TLC makes the timestamped folder inside `<path>`.
  Pass a folder under the step's folder, and delete it after the run.
- `-cleanup` deletes the earlier runs' folders when a run starts and leaves the
  current one, so it does not replace deleting.
- TLC reads the standard modules (`Naturals.tla` and the like) from
  `java.io.tmpdir` while it runs; the folder was empty after a run that passed.
  Passing `-Djava.io.tmpdir=<folder>` moves that, and **the folder must exist
  first**: a missing one stops TLC with `Cannot find source file for module
  Naturals` (exit 150).
- The JVM's `hsperfdata_<user>` folder does not follow `java.io.tmpdir`. On
  Windows it follows `TMP` and `TEMP`; `-XX:-UsePerfData` stops the JVM writing
  it at all. Where it goes on POSIX was not checked.

### Worktrees

A worktree a step makes goes under the step's folder. A run's own worktree,
where it runs alongside another run on its repository, goes beside the
repository on its drive, at `<repository>.worktrees/<run id>/`, and is removed
at the run's end, then its branch, as `thegraph` says (*A run alongside
another*); `<repository>.worktrees/` goes with its last worktree. Remove it with `git worktree remove
<path>`, then `git worktree prune`. `remove` refuses a worktree with untracked
files or changes (git 2.50.1's manual); that refusal is read before anything
else: what is in it is either this step's, and goes, or not, and is reported.
`--force` only after that reading.

### Processes

**Kill only a process whose command line holds the run folder's path**, and
list any other the step may have started instead of killing it: a process
found by name alone may be the person's. A hook refuses a kill by image name
in a `check-it` review (`check-it/scripts/model-run-check.mjs`, on every
runner) and in a
`thegraph-herdr` worker (`check-it/scripts/no-image-kill.mjs` on Claude Code,
`thegraph-herdr/scripts/codex-hook.mjs` on Codex), and in a worker also a kill
of its own process or one whose number the command does not hold, with the
forms it catches listed in `check-it/review-hook.md`; this rule is why,
and it holds where no hook runs.

- Windows: `Get-CimInstance Win32_Process`, its `CommandLine` matched against
  the path in both forms, `C:\...` and `C:/...`, since a command line can mix
  them; then `Stop-Process -Id`.
- POSIX: `ps -eo pid=,args=`, matched with `grep -F`; then `kill`.

## Where nothing is written

Nothing above is written into a repository. A step that cannot delete what it
made (a file held open, a permission) writes no `deleted` line for it and says
so in its report, with the path.
