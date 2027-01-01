# ADR-0106 — The confirm stop takes the run's agreement: push, leftovers and outside machines

**Status:** accepted. Implements kihyun1998/skills#246. Amends
[ADR-0088](0088-thegraph-takes-a-cluster.md),
[ADR-0089](0089-ask-it-absorbs-envelope-and-byartifact.md),
[ADR-0098](0098-thegraph-herdr-runs-one-worker-terminal-per-issue.md) and
[ADR-0102](0102-check-it-reviews-are-a-catalog-chosen-per-change.md) in the
parts their banners name.

> **Amended by [ADR-0108](0108-an-auto-run-asks-only-at-its-start-and-end.md).** In a run started with `auto`,
> the agreement holds more values, what is *still asked* here waits for the end, and an
> issue left out does not hold the push.

The live rule is in [`thegraph`](../../thegraph/SKILL.md) (*Stop, and have the
reading confirmed*) and [`ask-it`](../../ask-it/SKILL.md) (*Under the run's
agreement*).

## What is decided

- **One question at the confirm stop of `/thegraph` and `/thegraph-herdr`
  settles four things for the whole run**: push and close, review findings left
  unfixed, problems outside the scope, and the servers and other machines the run
  may use. The recommended values are shown together, and the person names only
  what to change.
- **What is the person's stays the person's.** Only when they answer moves: the
  yes covers a kind of item instead of each one.
- **A small finding is fixed in its own commit, and every other one goes into one
  issue**, a decision included, without a question. Small is all three: the cause
  is known, the fix needs no decision, and it changes no public name or behaviour
  outside the issue.
- **Still asked**: a push that would send commits not this run's, a completion
  condition not met or a human check open, what the agreement does not cover, and
  a server or machine it does not name. A line in a guidance file is still written
  only on the person's yes to it.
- **A person who declines is asked as before.**

## The call, and whose it was

The maintainer's, in the issue and at its confirm stop (2027-01-01), where the
meaning of *small* was settled as proposed.

Derived at build, and open to a better derivation: the values are lines on the
run sheet's `## Answers` in both forms, so `ask-it` reads one place; an
unmeasured leftover is filed with the command that would measure it, while a
stand-in that would prove the run's own change is still asked about, since it is
no finding; an item an open issue already holds goes into the one
issue as a link; that issue's parent is never the anchor, since only the
person's *needed* widens a cluster.

## What it was decided on

824 questions asked after work had begun, in the 15 sessions on one Mac that ran
a `/thegraph*` command, counted on 2027-01-01. About 40% were about findings, the
push, filing or the test suite. They were sorted by question title, so the counts
are approximate, and some predate #241, which had already removed part of them.
Four questions at the start were rejected: they would move the cost instead of
removing it.

## What would reopen it

- The person undoing a fix, a push or a filed issue made under the agreement.
- The one issue collecting items nobody works, or decisions that should have
  been put to the person before the push.
- The agreement being declined or changed in most runs.
