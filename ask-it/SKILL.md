---
name: ask-it
requires: [encode-it]
description: "Put everything that has been carried in front of a person, once, and file only what they agreed to. Use at the end of a change, once anything has accumulated for a person."
---

# ask-it — put it to a person, once

Everything the earlier steps carried instead of acting on arrives here: the
sibling signal, the gap nobody could confirm, the defect seen in passing, the
patch that stood in for a deeper fix, the finding the adversarial read could not
settle, the correction the person made, what the release will oblige.

**This is the only door.** Nothing reaches a tracker without a person having been
asked, here or in the run's agreement at the confirm stop, and nothing may
evaporate into a pull-request body or a code comment on the way — those are
buried on merge.

**In a cluster run it runs at the end**, over what every child carried. Where
the person answers *needed, now* for anything, the run continues and ends with
another `ask-it`. **The push, and the question of closing the anchor, belong to
the last one.** No child's issue closes before every batch has been put to the
person or settled under the run's agreement, and the anchor is not offered for
closing, or closed, while work under it is still in hand.

**In an auto run** (the run sheet's `auto` line), what the agreement covers is done and
what finished is pushed before anything is asked; then everything left is put to the
person. [`thegraph`'s auto.md](../thegraph/auto.md), *The end*, holds that order and
what may be pushed, in place of the order and the push conditions below.

## What goes to the person, and what does not

**Only what is theirs**, which is the one list `thegraph` keeps under *What holds
everywhere*. A technical call is not on it. Measure it, decide it, and report it
with what it was decided on.
A reported call that the person later reverses is **overreach**, and it is
counted ([ADR-0088](../docs/adr/0088-thegraph-takes-a-cluster.md)'s measure), as
is a technical question asked of them, which is **offloading**.

**A small, measured follow-up is done, not offered for filing.** Where the
cause is found and the fix's shape is known (under the run's agreement, where it
is *small* as that defines it), do it now as its own commit and
report it; *"file it"* is not an option beside it. The context that makes it
cheap is loaded now, and a filed item pays the reading again. Filing is for an
item a judgement still holds open. What `check-it` left unfixed is done here
only under the run's agreement, or once picked as *What `check-it` left unfixed*
says.

**Collect, and do not file as you go.** Several sightings of one gap are one
item, with the rest as evidence under it. **Only what is real now**: a
consequence that needs a hypothetical consumer or a feature nobody asked for is
a drop, with that as its ground.

## The run's page, before the questions and at the end

In a `/thegraph` or `/thegraph-herdr` run that keeps a record, the person reads
the run's page beside the questions. [`thegraph`'s run-page.md](../thegraph/run-page.md)
holds the commands.

1. **Before the first question**, and after what the run's agreement let this
   step fix and file: give each item its group as it now stands (`fixed` with
   its `commit`, `filed` with its issue, `dropped`, or `open` with its options
   for each one about to be asked), then run `page` with what was done and each
   issue's result. Give its path with the first question. Where nothing is left to ask,
   this is skipped and only the last page is made.
2. **Around each question**, `ask` before it and `answer` after it.
3. **At the run's end**, after the push and the closed issues and before the
   run's files are deleted: give each answered item what came of it, its
   `commit` or the issue it was `filed` in, then run `page` again with `closed`,
   and name its path in the closing report.

## Under the run's agreement

**Read the `agreement` lines under the run sheet's `## Answers` before asking
anything.** `thegraph`'s *Stop, and have the reading confirmed* says what each
settles and what **small** is. Where there is no sheet, no line, or the line
reads `ask`, every section below holds as written. Where a line covers an item,
this section replaces the question the others put:

1. **Fix each small one**, from `check-it`'s groups 2 and 3 and from the problems
   carried from outside the scope: through `make-it`, rechecked by `check-it` for
   1 to 3 only, each in its own commit. A fix that turns out not to be small, or
   whose repairs stop (`check-it`'s *When repairs stop*), is taken out of the tree
   and its finding joins the next step, with what each fix was based on.
2. **File every other one in one issue**, a decision included, each with its
   five things and its *why not now*.
   - Each is still searched for first (*Before opening anything*). One an open
     issue already holds goes in as a link to that issue and what this run adds;
     one that adds nothing is left out and reported.
   - An unmeasured one goes in as not reproduced, with what would show it and the
     stand-in's exact command where one reaches it. The stand-in is not run, but for one an
     auto run's agreement names, which runs before the item is filed. The
     proof of this run's own change is not such an item (*Still asked*).
   - Its parent is the issue worked; in a cluster, the child most of the items
     came from, each item naming its own. Never the anchor: only the person's
     *needed* widens the cluster.
   - Drops go in the closing report with their grounds, unconfirmed.
3. **Ask what is still to be asked** (below), before the push, since an answer can
   add a commit. The run's page is made first (above).
4. **Push and close**, where every completion condition is met: each issue's
   acceptance is shown to hold, `check-it` passed, no child is stopped, every
   commit is on the branch being pushed, and no human check is open. *Before the
   push* says how. An issue the push did not close is closed then, the anchor
   only where no child of it is open.

**Still asked, whatever the lines say**:

- the push, where the list holds a commit that is not this run's, where a
  completion condition is not met, naming which, or where the remote refuses it;
- a stand-in `check-it` offered to prove this run's own change: it is no finding,
  so no line covers it, and it is put as *Before an item goes out unmeasured*
  says;
- what else no line covers: an item for another repository, what a release will
  oblige, an item that changes the agreed direction (*Still the plan?*);
- a line in a guidance file or the refactoring standard, and a check candidate:
  each is written or built only on the person's yes to it. A finding settled by
  the agreement drafts no line for the standard.

**The closing report says what was done under the agreement**, each read back
from the remote or the tracker: what was pushed and where, which issues closed,
each finding fixed with its commit, and the issue filed with what it holds.

## Every item carries five things

| | What it holds | Where there is no answer |
|---|---|---|
| **Measured** | what you reproduced, with the number. A subagent's probe, a `lens` report or your own inference is not this until you have reproduced it | *"not reproduced; settling it would cost X"*, with the cheapest thing that would, a stand-in on the run sheet first (*Before an item goes out unmeasured*). The item is then a question you are asking, said in words |
| **From** | which child and which step it came from | *"unprompted, while reading X"*. Never blank |
| **Tracker** | which tracker was searched, for what, and what came back | *"not searched: proposed as a drop"* or *"…as a decision"*. Every item that could be filed is searched before it is presented (see below) |
| **Done already** | what you changed, ran or committed on its account | *"nothing yet"*, written out, since silence reads as *a fix is already in the tree* |
| **Still the plan?** | whether the agreed direction survives this item | *"it moved: here is where"*. Never omitted, since a batch of reasonable items can add up to a different plan from the one approved |
| **Why not now** | for an item proposed for filing, the judgement that still holds it open: a call that is the person's, or a design nobody has settled | *"none"* means it is not filed: it is done now, as *a small, measured follow-up* says, and reported as done. Several items in one filed issue each carry their own |

**A decide item arrives with each option's consequences and a
recommendation.** That includes deferring: where deferring is recommended, say
what deferring costs. An option listed without its consequences is not ready to
present.

## Before an item goes out unmeasured

**Match each item whose Measured is empty against the run sheet's `stand-ins`
line**, the one `read-it` returned. Only the match is automatic; nothing runs
without the person. One that an auto run's agreement names has had its yes.

- **A stand-in reaches it**: ask first, every time, whether it opens a window
  or not, in the usual batch: *measure this with X? (opens a window, or
  headless; about N min, an estimate)*, with the exact command it would run,
  since that command comes from a repository document another contributor may
  have written. It runs only on a yes, and what it shows fills **Measured**
  before the item is filed or dropped. On a no, Measured says the person
  declined it.
- **None reaches it**: **Measured** names, in one line, a stand-in that would,
  as a recommendation only (*a fake state that shows this dialog with the real
  fonts would measure it headless*). Nothing is proposed for filing on its
  account unless the person asks, and no list of declined recommendations is
  kept.

Asking before every run is for now: once it proves unnecessary in use, the
person may make a matched run automatic.

## Asking

**One item, one answer, and the count that remains**
([ADR-0064](../docs/adr/0064-a-human-stop-asks-one-reply-at-a-time.md)), put
as `thegraph`'s *What holds everywhere* says a question is put. Present each as
a proposal to confirm, so
that the person replies rather than composing the sentence you should have
written. Where the answer is genuinely open-ended rather than a disposition,
plain text is right.

## Group by kind before you sequence

**Sequence by where the items came from.** What arrives here has dispositions that share no vocabulary:

| Kind | What the reader is being asked |
|---|---|
| something to **file** — a defect, a follow-up, a deferral, each with its *why not now* | file it, or drop it |
| a **check candidate** — a repeated correction a check could hold, carried with where it was already written, or a constraint taken out of a comment | build it now through `encode-it` where its shape is known; otherwise file it as an issue that `/thegraph` builds through `make-it` and `encode-it`; or drop it |
| a **first correction** to record as a rule — carried with where the rule would go and a draft line | write the line there as drafted or reworded and commit it before the push, or drop it |
| something to **decide** — an adversarial finding the sources could not settle, a patch standing in for a deeper fix | a judgement, not a filing |
| something that belongs to **another repository** — a defect in the method itself rather than in this code | it is filed elsewhere, and this repository is the wrong tracker to search |
| something the **release will oblige** | consumer work, dated by a release that has not happened |

Interleaved, the reader classifies each item before answering it — which is
exactly the sorting that presenting one at a time was bought to remove. Group
them, and say which group an item belongs to as it arrives.

**Drops are one group and one confirmation.** A drop carries its ground, and a
ground is a record rather than a decision, so they arrive as a list, once, asking
only whether the grounds hold. Sequencing them item by item spends the reader's
attention on exactly the items already declined.
A ground is citable (the record, the contract, the measurement). A drop that
has none, or that would need fresh investigation to justify, is not a drop: it
comes to the person as an item.

## What `check-it` left unfixed

**The findings `check-it` carried, those no agreement covers, are one list and
one question**, asked before the other items: each with its number, the issue it
came from in a cluster, its file and line, the finding in one sentence, why it was not fixed (not this
change's, a file outside the diff, a decision, or unproven), and for an unproven
one what would show it. One line gives each report's path, which also holds what
was dropped and why.

- **fix by number**: they are fixed through `make-it` and rechecked by `check-it`
  for 1 to 3 only, as its *One report* says for group 1, in one commit for each
  issue. An unproven one is measured first, the way its line names (model runs, a
  stand-in or driving the screen), and fixed where that shows it; the report says what was run,
  what it showed and, for model runs, what they cost. Picking it is the yes
  *Before an item goes out unmeasured* asks for, so its line gives the exact
  command and whether it opens a window, and it is not asked about apart;
- **file by number**: each goes on as an item to file;
- **leave the rest**: recorded as dropped, the person's choice.

No answer fixes and files nothing: the closing report lists the findings as
unanswered, and no draft line below is made from them.

## The refactoring standard

**First, look for the file.** Where `docs/agents/refactoring.md` does not
exist, no draft is made and nothing is asked about one: in your own repository
say once that there is no standard and name `grill-the-graph`, whose update
makes it; in a repository you contribute to, which gets none, say nothing.

**Where it exists, a refactoring finding the person dropped or accepted in that
list comes back as a draft line** for the repository's refactoring
standard, `docs/agents/refactoring.md`: the choice, its reason and the issue
it came from, in one line, as `a duplicated parser in two skills is not merged:
sharing would tie two skills together (#140)`. The reason is the one the person
gave; where they gave none, the draft proposes one from the finding and says so.
Several findings of one kind are one draft. Each draft is an item, put as a
proposal to confirm; **only a line the person keeps is written**, and a drop can
be a one-off, so none becomes a standard unasked. A kept line that changes or
contradicts one already there replaces it, shown as old line and new. The kept
lines are written and committed as this step's own commit, as *Before the push*
says.

**Only where the person hesitates, or asks which standard applies**, research
the fork there and then: the canonical positions on it (the rule of three
against DRY, deep modules against small functions, tidying first against
tidying apart, and the like), each read from its source as `firsthand` says,
with the consequence of taking each side for this repository, put as the
choices. Otherwise nothing is researched, and only the kept lines accumulate.

## Before opening anything, find out whether it has a home

**For every item that could be filed**, before it is presented, since whether it is filed is the person's answer. An item proposed as a drop or a decision needs none.

**Search by the artifact, not the feature name**: the file, the symbol, the wire
field, the config key, the error string, and their neighbours. A related issue
was named after somebody else's symptom, so the feature name is the one
vocabulary it does not use. Then take one of four outs, and name it:

- **It already exists.** Comment on it, and read what it decided and rejected
  before proposing anything.
- **It conflicts** with an issue this change would break. Cross-link both ways
  in the same act, and say which comes first.
- **It shares a root.** File under the root's home where one exists.
- **Nothing.** A real answer.

**Name the tracker searched, and the terms.** An item bound for one repository
and searched in another gets a true answer about the wrong place. A defect in
the method is filed where the method lives: derive that address from the
installed skill's own checkout, and say *"could not check"* where there is none.
**An empty search rules out "it already exists", never "it conflicts"**, since
no query finds a conflict.

## In a cluster run, the goal decides what joins it

Each item a cluster run discovered and no agreement covers takes **one answer**,
which settles filing, scope and timing together:

| Answer | Filed under | Worked |
|---|---|---|
| **needed, now** | the anchor | in this run, which continues and ends with another `ask-it` |
| **needed, next run** | the anchor | by the next `/thegraph` on the anchor |
| **out of scope** | the child it came from | later, by `/thegraph` on that child |
| **needs design** | `needs-grill`, under its source or the anchor | after grilling, a spec and tickets |
| **drop** | — | listed with its ground |

Outside a cluster run the first two do not apply. **The tree records where a
thing came from; only the person's "needed" widens the cluster.** Following the
subtree instead would chase follow-ups of follow-ups without end.

**A bug in a child already pushed and closed** is filed new, never fixed by
reopening the child: under the anchor where its goal needs it. If the anchor is
already closed, ask whether to reopen it.

## A follow-up is parented in the same act as filing it

An issue produced by working another issue is **enrolled through the tracker's
own parent/child relation**, at the moment it is created. A *"came out of X"* line
in the body is the fallback for a tracker with no such relation, never a
substitute for one that has it: the relation is what renders the tree and reports
each node's state, and it answers the question no amount of re-reading answers a
month later — **what came out of this** — because every issue describes a defect
and none describes the shape of the work that found it.

**Whether it also joins the cluster is a separate judgement.** What a follow-up
shares with its parent is *provenance*; whether it shares the **root** is a
different claim, and only that one routes. Two cases pull in opposite directions:

- **Same provenance, different root** — it stays a child of its parent, because
  the lineage is the true thing about it, and the anchor's body records the
  exclusion. Do not lift it out to keep a roster tidy; that trades a fact for a
  neat list.
- **Same root, provenance from outside the cluster** — its parent would land it
  in an unrelated subtree, so parent it to the **anchor** and put the lineage in
  its body.

**Getting this wrong is not symmetric.** Missing a real sibling costs a
reconstruction later. Counting an adjacent one **corrupts the roster** — and a
roster is what anyone later copies almost verbatim, so a padded one launders
provenance into evidence for something nobody tested.

## Write back to the anchor

Where the change belonged to a cluster, the anchor is a surface nobody reaches by
walking the repository, and it is the one place the work's own result lands: the
suspected root **confirmed or falsified**, the numbers actually measured, any new
sibling, and what is still open.

Judgements go in the body, where they read as current state. Evidence goes in a
comment, which is append-only because it is a record of what was believed. A new
sibling is **enrolled into the tree** rather than announced in prose — and the
roster never enters the body at all, since the tracker already answers which
siblings exist and which are open.

## What the release will oblige

**Only where this project publishes something other projects use.**

This discovers nothing. If the proof step linked this build into a real consumer
and ran its suite, **the tests that broke there are the list** — especially any
that had pinned the old bug as their expected value, since a symptom somebody
else independently froze has now disappeared.

It runs now rather than after the release, because the obligation is *dated* by
the release and the knowledge is not: afterwards the branch is merged, attention
has moved, and the one person who could say whether a given workaround was
bug-avoidance has stopped looking.

Per consumer test that broke: **name it**, not *"consumers may be affected"*. Then
the direction — remove the workaround, or **keep it** because it was never
bug-avoidance, with the reason recorded so nobody later mistakes it for stale.
And a purely additive release obliges consumers **nothing**, which is an answer
worth writing rather than an empty section.

**Derive the consumer list when you act; never store it.** Grep the sibling
manifests for this package's name. A stored roster is a derivable fact that rots
the day a consumer changes.

## Before the push

**A push sends every local commit ahead of the remote, not only this run's.**
A commit this step makes (a rule recorded, a small follow-up) names the files it
commits, as `thegraph`'s *A run alongside another* says, and goes on the run
sheet's `commits` line when it lands, as `thegraph`'s run sheet says, and on the
run's record with `commit`. That
section also says how it claims and releases its files in the main tree, and
that in a worktree run it is made in the worktree and merged by the same steps
as an issue's commit, the new hash going on the `commits` line. Before
the push, asked or agreed, run `git fetch <remote>` and list what it would
send, `git log --format='%h %s' <remote>/<branch>..<branch>` in the main tree,
`<remote>` and `<branch>` being where the push goes (`origin` and `main` in
most runs); where `<branch>` is not on the remote yet, list against the branch
it started from. **A run that worked in a worktree pushes from the merged
branch**: each of its commits is merged into the main tree's branch first, as
`thegraph`'s *A run alongside another* says, and the hashes on its sheet are the
merged ones. A commit still only on its `tg-<run id>` branch is not in the list
and does not go out: say so with its hash, and the issue it closes stays open.
Hold each hash against the run's commits on its sheet, the `commits` line and
the hashes on its `## Children` lines, two short hashes matching where one
starts with the other.

**A run that made a commit comes here even when `check-it` carried nothing**:
its sheet is kept for the push (`thegraph`'s run sheet), and the push is
the only thing left to settle.

**The push is the person's either way**: agreed at the confirm stop, or asked
here. Where the agreement covers it, every commit listed is the run's and every
completion condition is met (*Under the run's agreement*), push without asking.
Otherwise ask, and the list decides only what the
question offers. Where every commit listed is the run's, the question is the
push of those commits. Where any one is not, show those commits, each with its
hash and subject, and offer:

- *push them too*: they go out with this run's.
- *push up to this run's last commit*. Offered only where the order allows it:
  every commit between `<remote>/<branch>` and that one is the run's, and only
  commits after it are not. Those stay local.
- *do not push*: nothing goes out; the run's commits stay local, and an issue
  they close stays open.

**Push a hash from the list, never `HEAD`**: `git push <remote> <hash>:refs/heads/<branch>`
(a bare `<hash>:<branch>` is refused where `<branch>` is not on the remote yet),
`<hash>` being the newest commit listed for *push them too* or where every one
is the run's, and the run's last commit for *push up to*. A commit that lands
while the question is open is then not sent unseen.

A run whose sheet is gone or holds no commits has nothing to hold the list
against: every commit counts as not the run's.

## What this does not do

**It does not file anything the person did not agree to**, item by item here or as
a kind in the run's agreement. Presenting is not filing,
and an item shown and not kept is recorded as dropped with its ground — so a
candidate this change declined does not simply disappear.

**It does not decide whether this repository uses branches or pull requests.**
That is the project's own convention and none of this method's business.

**It does not send a bare reminder.** *"Check your consumers"* hands the whole job
back to memory at the moment attention is lowest. Every item arrives with what was
measured and what has already been done about it, or it is not ready to arrive.
