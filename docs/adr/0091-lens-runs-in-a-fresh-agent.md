# ADR-0091 — `lens` runs in a fresh agent, and it always runs

> **Amended by [ADR-0103](0103-what-a-step-makes-it-deletes.md).** A probe copy
> `lens` makes goes in its own folder in the run folder its brief names, gets a
> ledger line, and is deleted before the report returns, its size in the report.

> **Amended by [ADR-0102](0102-check-it-reviews-are-a-catalog-chosen-per-change.md).**
> `check-it` no longer runs `lens` on every change: it is offered, recommended on
> its own Use-when, and runs where the person chose it. Its findings go to the
> proving agent, which reproduces each one, instead of the caller re-opening every
> `CONFIRMED` citation. The fork, the brief and the saved report stand.

> **Amended by [ADR-0102](0102-check-it-reviews-are-a-catalog-chosen-per-change.md),
> for #86.** `lens` no longer inherits the session's model: its frontmatter
> sets Opus 5.5 at `high`, whatever the caller runs on. Since 2026-12-22
> (ADR-0102) it names the alias `opus`, not a version.

> **Amended by [ADR-0102](0102-check-it-reviews-are-a-catalog-chosen-per-change.md),
> for #105.** In `check-it`, `lens` is no longer forked with `Skill`: `check-it`
> starts a fresh agent with `Agent`, its prompt `lens`'s SKILL.md body followed
> by the brief, on the model and effort its row sets. The skill, its fork and
> its frontmatter stand for every other caller.

> **Amended by [ADR-0102](0102-check-it-reviews-are-a-catalog-chosen-per-change.md),
> for #112.** In `check-it`, `lens` is no longer offered and chosen by the
> person: `check-it`'s decision model, a Haiku 5.5 agent, picks it from six fixed
> questions, at the confirm stop and again at `check-it`'s start, and the person
> can change the pick in words. Since 2026-12-09 (ADR-0102) it picks once, at
> `check-it`'s start. Since 2026-12-15 (ADR-0102) nothing picks: `lens` runs
> on every change unless the person removes it in words.

> **Amended for #165 on 2026-11-30.** `thegraph`'s open-decision route no
> longer forks `lens` with `Skill` either: it starts `lens` as `check-it` does,
> with the issue and its options as `--change` in place of a diff, through
> `Agent` from Claude Code and through `check-it`'s script from Codex or
> Antigravity, which offer no `Agent` (#154 decision 3). The skill, its fork and
> its frontmatter stand for a caller that runs it with `Skill`.

> **Amended for #199 on 2026-12-09.** Started by `check-it` or `thegraph`
> with `Agent`, `lens` saves its own report at the path its prompt file names,
> as every Claude review does, and the caller only reads it, through
> `check-it.mjs saved`: three runs had saved a review's report condensed from
> the agent's message. Its `check-it-reviewer` hook lets a `Write`, `Edit` or
> `NotebookEdit` reach that path and its own folder and nothing else, so the
> sentence *the caller, not `lens`, writes the report file* holds only for a
> caller that runs it with `Skill`.

> **Amended for #93 on 2026-11-19.** `lens`'s sentence is now *edit nothing,
> and write no file outside the OS temp folder*, the line `check-it`'s reviewer
> already had: one fork had written a probe test in the reviewed repository and
> four in worktrees they made. A probe that must run inside the tree runs in a
> copy made there without its `.git`, since a linked worktree's `.git` points at
> the reviewed repository's own. Read-only still rests on that sentence alone.

**Status:** accepted. Implements #39, narrowed to `lens`.

`lens` carries `context: fork` and `background: false` in its frontmatter, so
every caller (`check-it`'s check 7 and `thegraph`'s open-decision route) gets a
subagent that has never seen the session that did the work. The brief is the
skill's argument. The report is the result. The caller saves it beside the run
sheet, or in the OS temp folder where there is none, and re-opens every
`CONFIRMED` citation at its source before acting on it. `check-it` runs it on
every change, and a skip is reported with its reason.

## The call, and whose it was

The maintainer's, grilled on 2026-10-27. The scope narrowed from all of
`check-it`'s judging steps to `lens` alone, because only `lens` had evidence.
They chose:

- the frontmatter fork over an instruction in `check-it`;
- *always, with a reported reason for any skip*;
- one reader, with the writing session as judge after it re-opens the
  citations, rather than Felix Rieseberg's *N attackers, then a separate judge*;
- the session's model, inherited.

## What it was decided on

- **Run by hand, it found what the writing session missed.** Through the
  session that made this change, a fresh agent given only the brief ran `lens`
  on #37, #41, #43/#46 and #47. It found 3, 5, 5 and 2 defects, and each was
  re-checked at its source before it was fixed.
- **The #44 audit:** of 32 `check-it` runs, the 5 that loaded `lens` all found
  something actionable. Inline passes found something in 2 of about 10, and
  about 17 runs skipped it silently. This was the one delegate the audit graded
  *needed*. Selection bias is likely, since `lens` was loaded on harder runs.
- **Felix Rieseberg:** the current session is a poor judge of its own work, and
  the outside signal should come first.

## Measured on the change itself

The edited `lens` was invoked once on this change, as its own completeness read:

- **It forked.** The tool reported a *forked execution*. The agent said it could
  see none of the invoking conversation. The brief arrived as the trailing
  `ARGUMENTS:` line, as the skills doc describes.
- **`disallowed-tools` did not reach the fork.** Edit and Write were still in its
  tool pool. The doc says the key applies *while the skill is active*, and it
  never says the key reaches a forked subagent. The key was removed. **Read-only
  now rests on `lens`'s own sentence**, *edit nothing and write no file*, which
  is also why the caller, not `lens`, writes the report file.
- It also found that this record was cited before it existed, and that a
  standalone `check-it` had nowhere to save the report. Both were fixed.

## Not decided here

- `assay` and the other delegates are #44's audit.
- `decant` still calls `lens` with a thin brief. It retires in #44.
- `agent: Explore` or `Plan` would remove the editing tools, but they start
  without `CLAUDE.md` and read excerpts rather than whole files, which `lens`'s
  *read every corpus end to end* rules out.
