# ADR-0108 — An auto run asks only at its start and at its end

> **Amended by [ADR-0109](0109-a-settled-question-is-not-asked-again.md).** A single issue
> turned down only for a choice goes on in auto once the person has chosen, the agreement
> taken in the same call. The workers' permission mode is no longer asked or recommended,
> and the conductor's model is not weighed.

> **Amended by [ADR-0102](0102-check-it-reviews-are-a-catalog-chosen-per-change.md)**
> (kihyun1998/skills#249). Where this record says the same failure after three fixes, it
> now holds for repairs that stopped sooner too, because nothing new was learnt about the
> cause.

**Status:** accepted. Implements kihyun1998/skills#245. Amends
[ADR-0088](0088-thegraph-takes-a-cluster.md),
[ADR-0089](0089-ask-it-absorbs-envelope-and-byartifact.md),
[ADR-0098](0098-thegraph-herdr-runs-one-worker-terminal-per-issue.md),
[ADR-0102](0102-check-it-reviews-are-a-catalog-chosen-per-change.md) and
[ADR-0106](0106-the-confirm-stop-takes-the-run-agreement.md) in the parts their
banners name.

The live rule is in [`thegraph`'s auto.md](../../thegraph/auto.md), and what makes an
issue fit for it in [`read-it`](../../read-it/SKILL.md) (*Whether it can run in auto*).

## What is decided

- **`auto`, typed with `/thegraph` or `/thegraph-herdr`, moves every answer to the
  confirm stop.** Nothing is asked from there until the end. Without the word a run
  asks what it asked before.
- **`read-it` says for each issue whether it can run so.** A single issue that cannot
  goes on as an ordinary run. In a cluster, the children that cannot are left out and named.
- **The agreement also holds** what a stuck worker's next attempt is and which of the
  repository's stand-ins may run, the second asked in each auto run.
- **A stuck issue in `thegraph-herdr` gets one more attempt at most**: a new worker on the
  same model at effort `high`, unless the person agreed to more or less. Where the worker
  already ran at `high`, or that attempt falls short too, the issue is left out.
- **What comes up is investigated, decided where the evidence settles it, and recorded
  with its options and evidence.** What stays unknown or is taste is finished with the
  option easiest to change and left for the end.
- **A change outside the agreed scope or hard to undo is not made.** That, and the same
  failure after three fixes with no attempt left, leaves the issue out with those that
  depend on it; the others go on.
- **An issue left out does not hold the push.** What finished is pushed and closed; the
  rest stays open and is on the run's page. An answer that changes a decision starts a
  new worker.
- **The yes is for a kind of item, given before the run.** Nothing goes to a tracker or a
  remote that no such yes covers.

## The calls, and whose they were

The maintainer's, in the issue and at its confirm stop (2027-01-01): everything above,
with the stand-ins asked each time instead of settled by a rule that headless ones
run. The one further attempt was settled the same day, during the build: shown climbing
to an agreed highest model, or leaving out at the third fix, they took neither and
limited it to raising the effort to `high`.

Derived at build, and open to a better derivation:

- **A left-out issue's uncommitted files go into a named stash**, which loses nothing and
  gives the next issue a clean tree.
- **A conflict with a run alongside is resolved only where both changes can be kept
  whole**, then checked again; otherwise the issue is stopped.
- **The push ends at the first commit that is not a finished one of this run**, since a
  push cannot leave out a commit in the middle.
- **A prompt on a worker's screen is refused, never approved**, the folder-trust dialog
  of the run's own worktree apart, which is agreed at the start.
- **The workers' permission mode carries a recommendation here**, which an ordinary run
  withholds, since the issue asks for one on each value.

## What it was decided on

Of 1,556 questions with a recommended option and a recorded answer, in the 14
`/thegraph*` sessions kept on one Mac, 1,421 (91%) took the recommendation (counted on
2027-01-01; some may not belong to a run). One question waited about ten hours while
nothing else moved.

## What would reopen it

- **Overreach**, now read from the page: the decisions of a run that the person changed.
- Issues left out that one short answer would have finished.
- A pushed change that had to be undone.
