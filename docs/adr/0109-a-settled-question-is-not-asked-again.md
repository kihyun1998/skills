# ADR-0109 — A question whose answer does not vary is not asked

**Status:** accepted. Implements kihyun1998/skills#251. Amends
[ADR-0098](0098-thegraph-herdr-runs-one-worker-terminal-per-issue.md) and
[ADR-0108](0108-an-auto-run-asks-only-at-its-start-and-end.md) in the parts their banners
name.

The live rules are in [`thegraph-herdr`](../../thegraph-herdr/SKILL.md) (*The words typed
with the command*, *Who picks a model*, *The workers' permission mode*),
[`thegraph`'s auto.md](../../thegraph/auto.md) (*A choice first*) and
[`read-it`](../../read-it/SKILL.md) (*Whether it can run in auto*).

## What is decided

- **Workers start in the mode that approves everything**, `skip` on Claude Code and
  `yolo` on Codex, and the confirm stop says so in a line. `non-skip`, typed with the
  command, brings the question back without that mode; in an auto run it means the
  permission mode `auto`, or `approve-for-me` on Codex, unasked. A mode named in words holds.
- **The conductor's model is the person's, and nothing is asked or proposed about it.**
  The rule that it never runs below a worker is gone. The run sheet and the closing
  report still name it.
- **An auto run turned down only for a choice is judged again once the person has
  chosen.** The agreement is taken in the same call as the choice, and the rest runs in
  auto. Where another reason stands, the run stays ordinary and says which.

## The calls, and whose they were

The maintainer's, in the issue and at its confirm stop (2027-01-01): everything above,
Codex's default included, asked with what `yolo` turns off and that no Codex run was in
the count.

Derived at build, and open to a better derivation:

- **On the open-decision route the reading is still confirmed first, and `lens` still
  reads the options before the choice.** The call after it is the one that holds the
  agreement. Putting `lens` before the confirm stop would save a stop and spend the
  review on a reading nobody had confirmed.
- **Each option is judged before the call**, so the person sees which one lets the rest
  run in auto.
- **A choice typed in the person's own words goes on in auto** where it needs nothing the
  call did not show; otherwise only what is missing is asked, at once.
- **A `needs-grill` label counts as given for the choice** unless the issue gives it
  another reason, since a label carries none of its own.
- **Only a single issue is judged again.** A cluster's child that waits on a choice is
  left out, as before.

## What it was decided on

Counted on 2027-01-01 over the sessions on one Mac that mention `thegraph-herdr`: the
permission mode was answered 111 times, every time with `skip`; moving the conductor to
Fable was asked 6 times and taken once. On #250 the one reason against auto was a choice
between three options, and once it was made the conductor had to offer auto by hand.

## What it gives up

`skip` and `yolo` run a worker's commands with no approval, `yolo` with no sandbox
either, and no question reminds anyone of it. What still holds is the run's own hook (no
kill by image name, no test suite that was not agreed) and, on Claude Code, its check on
dangerous deletes.

## What would reopen it

- A worker's command that did harm which another mode would have stopped.
- `non-skip` typed in most runs.
- A run that went on in auto after a choice and then had to be undone, because the choice
  had not settled what it seemed to.
