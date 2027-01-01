# ADR-0107 — A run leaves one page of what was decided, made by a script from a record kept as it ran

**Status:** accepted. Implements kihyun1998/skills#244. Extends
[ADR-0080](0080-a-run-keeps-a-run-sheet-while-it-lasts.md) and
[ADR-0103](0103-what-a-step-makes-it-deletes.md) in the parts their banners name.

The live rule is in [`thegraph`](../../thegraph/SKILL.md) (*The run's page*) and
[`run-page.md`](../../thegraph/run-page.md).

## What is decided

- **Every `/thegraph` and `/thegraph-herdr` run that gets past its confirm stop
  leaves one HTML page**: what was done, what is left to decide, how the
  decisions connect, the time each step took, and each finding with its evidence
  and who decided it.
- **It outlives the run.** It holds its evidence itself, in `pages/` beside the
  run sheet, and only `clean-it` deletes it, on the person's yes. It is a local
  file with no outside request, never published, since a run's record can hold
  internal hosts and a private repository's details.
- **The model writes data, never the page.** One script fills a fixed page, and
  refuses data in which a finding is missing or counted twice, or a reference
  matches nothing.
- **The record is kept as the run goes, and the script stamps the time**, so
  Claude Code and Codex record alike and no product's own log is read. Time spent
  waiting for the person is left out of the length.
- **It is made before `ask-it`'s questions and again at the run's end**, and is
  not opened for the person.

## The calls, and whose they were

The maintainer's, in the issue and at its confirm stop (2027-01-01): the design,
agreed on a prototype filled from two real runs; where the page is kept and who
deletes it; that a prose run gets one; when it is made.

Derived at build, and open to a better derivation:

- **Findings are counted against `check-it`'s findings report**, which a model
  writes as prose, so the report now states its own count and numbers each
  finding at the start of a line. A report that does not is refused, not guessed
  at. The count the last run of each review gave is held against it too, since a
  finding dropped while the report was gathered would otherwise be missing from
  both; a finding of a second run is named with its run (`reviewer 2.1`), so the
  first run's numbers cannot stand for it.
- **`check-it`'s script records the reviews and the commits it makes**, since it
  already knows when each began and ended. The model records only what no script
  can see.
- **A commit is followed by its author date and address** where an amend or a
  rebase gave it a new hash.
- **What the person decided shows a commit only where one was given**, since
  a link the script guessed may be false, and a gap is better than that. For what
  the run fixed or decided itself, the issue's next commit is taken.
- **A run that began without a record gets no page** and ends with its text
  report, since a record begun half way would show a part as the whole. `begin`
  knows one by `check-it`'s list of the files there before the run, which a new
  run makes only after its `begin`.

## What would reopen it

- Runs ending without a page because the data was refused, or records with steps
  missing: then the model is asked for too much.
- The pages going unread.
- A reader outside the machine, which a local file does not serve.
