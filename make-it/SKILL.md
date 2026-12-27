---
name: make-it
requires: [ki-tdd, ki-writing-for-agents, design-it, encode-it]
description: "Write the change, test-first where it alters what code does. Use as the writing step of `thegraph`, after `read-it` has named a route."
---

# make-it — write the change

`read-it` said what this change is and which route it takes; this is the
route being walked.

**It does not decide it is done.** That is `check-it`, and the two are kept apart on
purpose: the hand that shaped a thing is the worst judge of whether it is
finished.

## A new screen

When the change adds a screen or reshapes one's structure, call `design-it`
before the first test. A style fix or a bug in an existing screen is not one.
The design the person picks, its look included, is what this step then writes,
test-first; the prototype's code is not promoted. `design-it` has already moved
the variants out of the working tree, beside the run sheet.

**Where the change alters how a screen looks**, a style fix included, render it
once when it is written, look at the image beside the design or the issue's
images, and fix what looks worst. Use a way that leaves the person's screen and
keyboard alone; where there is none, carry it as not looked at. A fresh agent's
critique runs only where the person asks for polish, two rounds at most.

**Where ② says *look to be agreed*, show the person that look before
`check-it`**: the screen drawn with its real components, as an image or a page
they can open, with its path in the question. The change is not committed before
their yes; what they want different is changed and shown again. Where no image
can be made, ask how they want to see it. A look that turns out to change though
② did not say so is shown the same way.

## A check

When the change adds a check that stops a repeated mistake (a structure, a type,
a lint or a test), call `encode-it`: the level, the message and the proof on the
past mistake are its.

## Prose an agent reads

When the change writes or edits a skill, an agent definition, or an instruction
file agents read (`AGENTS.md`, `CLAUDE.md`), call `ki-writing-for-agents` before
writing it: how such prose is shaped is its. A skill that also carries scripts
takes the test section below for those scripts as well.

## A goal that is a number

**Where the issue asks for a number to move** (faster, smaller, more accurate),
measure it before changing anything, and say what must stay the same. How to
reach it is yours: try what the measurement points at, and *one behaviour at a
time*, below, does not apply. Keep what is clearly better, by more than the
measurement varies between runs, with the tests that cover it passing, and take
the rest out. Stop at the number asked for, or where nothing left is worth its
cost, and hand on the command and the numbers before and after. A number not
reached is reported as not reached.

## Tests

**Where the change alters what code does** — a new behaviour, or a bug fixed —
call `ki-tdd`: what a good test is, where seams go, and the anti-patterns are
all its. **Where it changes code without changing what it does** — a rename, a
move, a refactoring the existing tests already cover, a message's wording no
test asserts — no test is written: run the tests that cover the changed code,
and name them in what the step hands on. Where none covers it, that is carried,
not filled with a test written for the occasion.

**The seams were confirmed at the confirm stop**, in `read-it`'s ②, which names
the seams a behaviour change's tests go at. A test goes at a seam confirmed
there, or at one an existing test already tests through; that meets `ki-tdd`'s
bar of confirming seams with the person, and nothing is asked again here. A
seam neither covers is a question for the person, put as `thegraph`'s *What
holds everywhere* says.

Drive it **one behaviour at a time**, one test per behaviour the change alters.
Take side effects — ports, clock, clipboard, scroll, DOM, IPC — through
**injected seams**, and assert against *structural* types the real thing already
satisfies. The logic under test depends on no infrastructure, which is the whole
reason it can be tested at a seam at all.

**Where a property, a fuzz target or a kept-input corpus already covers the code
being changed, the change extends it**: a new input class gets a property case or
a kept input, beside the example test. A bug fix counts: the input it is
about is a new class. The repository already runs that lane, and an example test
alone leaves the lane blind to it. Where nothing covers the code, nothing is
added; introducing a lane is a scope call, and scope is the maintainer's. The
new case is watched failing like any other test, below. Where the lane cannot
run here (a fuzz target on a nightly toolchain or another OS), add the kept
input or the property case the lane can take, say that the case was not watched
failing and the lane was not run, and never report it as run.

**Then watch every test you write or change fail**, and every fixture, golden,
snapshot and guard. `check-it`'s reviews cannot do this for it, since they read
the test rather than run it against the code without the change: **a green from
a test nobody ever watched fail is not evidence.**

**A test written before the code it drives was watched failing when it ran red
first**, `ki-tdd`'s red: name the assertion before that run, and read that it
went red for the right reason, side conditions included, as the bullets below
read it. It is not run again with the change turned off, since that run shows
the same red a second time. **Turn the change off for what was not red before
the code**: a test written or changed after the code it tests, and every
fixture, golden, snapshot and guard.

- **Name the assertion first**: which one should go red.
- **Turn the change off and run.** The named assertion reddens, and for the
  right reason: assert the side conditions too, such as the callback that must
  **not** fire, the exact count and the resulting state. A single positive
  assertion can be made true by a bug. Where it stays green, **confirm the edit
  that turned the change off landed** before reading anything into it ([ADR-0035](../docs/adr/0035-a-mutation-is-confirmed-to-have-landed.md)).
- **Save the original before you mutate a file**: copy it to
  `<run folder>/mutated/<its path from the repository's root>`
  ([`clean-it`'s rules](../clean-it/RULES.md) say which folder that is), since
  a session or a script that stops half way takes an original held in memory
  with it. A script that mutates does the same. `check-it.mjs commit` refuses
  the change while an original is there.
- **Restore, and re-run the baseline in the same pass**. It must be green
  again. Then see that the file is the same as its original, and delete the
  original.
- **Where work goes on after a stop** (a restart, a resumed session, another
  attempt at the issue), look in `<run folder>/mutated/` before anything else:
  compare each file there with the tree's, put back what the mutation changed
  and nothing else, since the tree's may hold later work, and delete the
  original.
- **Mutate a file a live hook loads in a copy.** Where installed skills or
  hooks run straight from the working tree, as this catalog's links make
  them, a mutation written over such a file is live for every session on the
  machine while it stands, and one that does not parse refuses all their
  calls. Copy what the test loads into the run folder, mutate it and
  run the test there.

**Where the change adds or alters a condition** — a guard, a branch, a
comparison, a filter — neither its red before the code nor turning the change
off is enough, since a moved guard and a wrong guard are different mutations. **Mutate the predicate itself** as well,
confirm that mutation landed before reading the count, and restore. Never loosen
the target to make a mutation redden. **A mutation that survives is a finding:**
name which of the five patterns below it is, report the root and the cheapest
assertion that closes it, and add that assertion before fixing anything else.

| Pattern | What happened | The repair |
|---|---|---|
| **Shared wrong model** | test and code encode the same misunderstanding, so they confirm each other | derive the expected value from outside the code: a spec, a second implementation, a hand-computed case |
| **Surface ablation** | the mutation removed a label the behaviour does not depend on | mutate the predicate itself |
| **Vacuous window** | the state the assertion tests never occurred | assert the window exists before asserting inside it |
| **Proxy condition** | it measured a stand-in: a flag for a state, an event for a transition | assert the state directly, or drive the real surface |
| **Self-drawn fixture** | the graded artifact was produced by the thing under test | re-record it under the failing condition, or pin the value independently |

The first and last are the expensive ones: both read as new coverage while
proving nothing.

**One exception, and it is narrow.** Where **compilation itself enforces
completeness** — a new field on the wire that every layer has to thread — strict
RED is awkward, because the code does not compile until every site is done. A
round-trip test takes its place. **Still write the new-behaviour test before the
implementation**, so the test never merely trails the code it was supposed to
drive.

**Where the change is prose** — documentation, configuration, a skill — there is
nothing to redden, and none of the above applies. Everything below still does.

## The rhythm

**Typecheck and run the nearby tests often. The whole suite is not run here,
nor the repository's own lanes (a blackbox harness, a fuzz or property lane)**:
`check-it` runs them once, as its gates (1), on the tree the change ends with,
and only on the yes the confirm stop took.
Running them at this step's end too runs them on a tree that is not yet the
one committed.

The full suite at every step is slow enough that it stops being run; the nearby
tests are what keeps a problem attributable to the edit that made it.

## What a run leaves

A copy, a build, an install, tool state or a process that a test run, a
mutation or a probe makes outside the working tree goes in the run folder, gets
a line in the run's ledger when it is made, and is deleted with its size
written, as [`clean-it`'s rules](../clean-it/RULES.md) say: at the end of the
step. A build goes inside the tree it builds and is deleted with it. A recursive
delete in a test or script removes only a folder this run made, checked by its
name and its parent before the delete; a path worked out from what the code
under test returns is never one.

## What a comment carries

**A comment is one of the few kinds the repository's comment rule allows, and
nothing else; a surprise in our own code is fixed, not explained.** Which kinds,
and where everything else goes, is written in the repo's guidance files, read as
[`read-it`'s guidance.md](../read-it/guidance.md) says, or in `CLAUDE.local.md`
in a repository you contribute to, because comments are
written on every edit and most edits never pass through here. `grill-the-graph`
puts it there and `check-it`'s reviewer holds each change to it.
Follow that, not a copy of it — and where it defers to the repository's own
guidance, that guidance wins over this paragraph's first sentence too.

Where neither says anything about comments, the first sentence's second half
still holds and the rest goes to the commit message — unless the repository is
one you contribute to rather than own, where its guidance and the closest merged
PR touching the same file decide instead. Say that the rule is missing, and name
`grill-the-graph`.

## Four signals that only appear here

These do not have a place in a sequence, because **you cannot schedule the moment
you will feel them.** They arrive with your hands in the code. When one does, act
on it there.

### *"This is a bit odd — I'll just fix it up here"*

**Stop.** That sentence is the tell that the problem is not where you are: you are
about to patch, in the place you happen to be standing, something that is wrong
one step further in.

It is tempting because it works, it takes five minutes, and the tests go green.
What it costs is invisible: everyone else calling that same thing writes the same
patch, none of them knows about the others, and **the day somebody fixes the real
problem, every patch becomes wrong** — silently, with no error and no failing
test.

Work out where it actually belongs: whose invariant broke, and which layer can
hold it correct. Then **come to the maintainer with it**. Do not patch it alone, and do not quietly file an issue and
move on. Patching may well be the right call — what matters is that it is a
decision somebody made, not an `if` nobody can see.

### About to make or move a file

**Write its home down first, as a concrete path, however obvious it looks**: under
`## New files` in the run sheet, in a `thegraph-herdr` worker's report file, or in
the chat where there is neither. `check-it` matches the final diff against it, and
a home written afterwards only copies where the file already is.

Where a file goes is where a boundary is **physically** expressed, so putting one
in the wrong place breaks the boundary while producing no error, no failing test
and no warning.

Read three things together: the tree as it actually is, any layout rule a
guidance file, `GLOSSARY.md` or a decision record already states, and the
folder-structure reference the build names. **A stated rule beats what the tree
merely happens to look like** — otherwise you ratify the drift instead of
catching it.

**Where the home is not obvious**, the same reading decides it. Where two
directories hold the same kind of file and nothing says which is the rule, that
is a structure call — take it to the maintainer.

### About to write an outside fact you have not read

A version number, a *"supported since"*, how a library, API, platform or tool
behaves, another project's approach, a published spec: **when you are about to
write one from memory, or carry it over from somebody else's claim, read the
source first.** Use the local copy where there is one (the package cache,
`node_modules`, the installed SDK), and the web where there is not. `firsthand`
holds how. Read the real source rather than a summary, since a summary drops
method bodies and a handler that is there reads as absent. Pin a runtime value
with a throwaway probe rather than reasoning about what the code must do.

**Read what is reachable; mark only what is not.** Unconfirmed is a gap, not an
absence, and it becomes a question, never a premise.

### A call that is the maintainer's

Naming, structure, scope, direction. **A pure technical mechanism is not one of
these** — anything derivable from the code plus a named reference is yours to
decide, and asking about it hands the work back.

Present the options **with their consequences enumerated**, not one option and an
argument for it, and stop.

## What you notice and do not fix

Writing is when you see the most and should act on the least. A defect in
passing, a test that looks weak, a name that is wrong, a doc that contradicts the
code — **carry them.** Nothing is filed here, and nothing becomes an issue here.

They go to `ask-it` at the end, in one batch, each with what you measured and
what you already did about it. **Nothing reaches a tracker unasked.**
