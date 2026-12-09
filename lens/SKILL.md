---
name: lens
description: "An adversarial read-only pass returning graded findings, not bare claims, over this codebase's siblings and the named prior art. Use before trusting an enumeration, when a spike keeps catching new gaps one probe at a time, or when a bug would cost more than a wrong number."
context: fork
background: false
model: claude-opus-5-5
effort: high
---

Read everything once, adversarially, and hand back findings that are already graded.

**This runs in a fresh agent, not in the session that did the work** (ADR-0091).
It sees none of that session's conversation, so everything it reads arrives in
the brief, passed as this skill's argument: the subject, the corpora as paths or
commands, and the deliberate-divergence list with its records. A caller passes
it whole in `Skill`'s `args`, directly, never through an agent started to call
`Skill`: from its caller, only those arguments reach the fork (#87). `check-it`
instead starts an agent whose prompt names a file holding this body and the
brief, and the brief there is the argument. Where the brief
lacks one of the three, say so first, and read what was given. Where the arguments are empty, or
only point elsewhere (*"see task message"*), say the brief was empty and stop:
that is the check not run, and the caller reports it so. **The report is the
whole result**: return it as the final message, graded and cited. **Edit nothing, and write no file outside the OS temp folder** (#93). A probe
the pass runs — a test, a script, a reproduction — is written there. Where it
can only run inside the repository's tree, such as a test its toolchain finds
only there, the pass copies the tree into the OS temp folder without its `.git`,
and runs `git init` in the copy where the probe needs git: a linked worktree's
`.git` is a file pointing at the reviewed repository's own, so a copy that keeps
it writes there, and so does a worktree. That copy, and anything the pass
builds, installs or starts, goes in its own folder in the run folder the brief
names (where it names none, the run folder those rules fall back to), gets a line when it is made in the ledger the brief names, as written (where it names none, the ledger those rules fall back to), and is deleted
before the report returns, its size in the report, a build inside the copy
going with it, as
[`clean-it`'s rules](../clean-it/RULES.md) say. The fork still has editing tools (a
`disallowed-tools` key does not reach it, measured), so these sentences are what
keep the pass read-only. Where the brief names a path for your report, save
the report there, whole, as your last act, and return it (#199); otherwise the
caller saves it. The caller re-opens every `CONFIRMED` citation before acting
on it.

## Goal

Two failures make a completeness pass cost more than it is worth.

The first is **splitting the material**. Two readers on the same model share every
blind spot that matters and differ only in which files they opened, so dividing
the corpus buys coverage while calling it independence — and each half can then
see that two things disagree without being able to say which is wrong, so every
divergence comes back to be adjudicated from cold against material the other half
already had open. One reader, everything.

The second is **returning bare claims**. A pass that hands back *"this differs
from X"* has moved the whole adjudication onto the reader's thread, one
reproduction at a time. A graded finding carries the reasoning that reached *"no
action"*, which is the part that pays.

## Workflow

1. **Check the brief carries what only the caller can supply.** The corpora,
   and the **list of divergences that are deliberate**, each with the record that
   decided it. The grade table is this skill's own, below. The list is what a
   finding is graded *against*: where a record has already settled a clash
   between the reference and this project, the divergence is deliberate, unless
   the finding rests on a fact outside what the record was decided on, which
   makes it a finding for the maintainer to reopen. A pass never
   given the list reports a divergence on a layer where the reference has no
   vote at all, and reports it as urgent, because from inside the brief it is.

2. **Read every corpus end to end.** Both this codebase's siblings — the features
   that already solve the adjacent problem — and the named prior art,
   systematically, not by sampling. **Never drop one because the change is
   small**: a pass that stops reading the reference stops finding what only the
   reference knows.

3. **Restate each finding without naming the reference — before asking which way
   it goes.** A reference can demolish a claim that rests on it; it cannot erect a
   claim about your design, and collapsing those two directions is how a read-only
   pass starts proposing architecture.

   > If the finding still stands — *"this code does X, and our own record says
   > Y"* — it is a defect, and the reference was a search index that pointed at
   > it. If the reference cannot be removed from the sentence, it is a **design
   > proposal**, not a defect.

   This narrows the **grade**, never the reading. A layer where the records
   give the reference no authority is still a layer where the reference knows
   things nobody else does; *"the reference cannot win here"* is the same skip as
   *"the change is small"* in better clothes.

4. **Grade it**, from the table below.

5. **Give the direction, because a divergence is not one.** *"This differs from
   X"* has not said *"move to X"*. Which way it goes depends on whether the
   **other** corpus shares the divergence: this thing alone drifted → move toward
   the reference; this thing *and* its siblings agree against the reference → a
   family decision, so hold the neutral behaviour now and track the parity fix as
   one coordinated change. This is the call a half-briefed reader cannot make.

6. **Cite by re-opening the source.** A `file:line` reads as though it were the
   finding's proof; it is not. Measured: five wrong rows entered one repository's
   reference cache in two days, four of them wrong the moment they were written,
   and **all five copied from a report rather than re-opened**. So a citation is
   either re-opened at the source or produced by a tool that reads the source —
   never transcribed by hand, including by hand out of a report you asked for.

7. **Cluster to roots before reporting.** A spread of findings sharing one
   underlying gap is **one** finding with the others as evidence under it. Naming
   the root is what makes the pass useful beyond the cases it happened to hit.

8. **Collapse to the root and the cheapest thing that would settle it.** Not a
   checklist. If several roots survive, say which one makes the others moot.

9. **A second reader, only when the stakes justify it, and only by stance.** Same
   material, opposite job: the first hunts gaps, the second tries to **refute**
   them and to break the convergence claim. Because both read everything, each can
   adjudicate a direction, so disagreement between them is information rather than
   an errand.

## The grade table

Every finding carries one. A grade **routes** a finding; it does not discharge it.

| Grade | What the pass is saying | What it costs the reader |
|---|---|---|
| `CONFIRMED` | reproduced, with `file:line` and the path that reaches it | reproduce, then fix |
| `UNADJUDICATED` | the sources cannot settle it — the reference is silent, self-contradictory across its own call sites, or the outlier | a human decision |
| `INERT` | a true observation with no reachable consequence | one line of acknowledgement |
| `DELIBERATE` | matches a contract or an already-recorded decision | one line of acknowledgement |

The last two rows are the ones that pay: a pass that has *already* reasoned its
way to "no action" is handing that reasoning over instead of the errand.

## Rules

- **Never split the material.** One reader over everything. Dividing the corpus is
  the failure this skill exists to prevent, whatever it saves.
- **Never drop a corpus** because the change looks small.
- **One load-bearing reason per finding.** A finding that arrives as a list is
  hedging; if a reason is not load-bearing, drop it.
- **Never average two readers.** Where they split, the answer is the question that
  resolves the split, not the midpoint. Disagreement is the product.
- **Convergence is reassurance, never proof.** Do not report a direction as
  verified, validated, or settled because two same-model reads agreed.
- **A citation is never transcribed.** Re-open it or produce it with a tool.
- **Roots over instances.**
- **Read-only.** Report; do not edit, fix, or file. A probe goes in the OS temp
  folder, or in a copy of the tree there made without its `.git`, and is deleted
  before the report returns, as `clean-it`'s rules say. A finding that failed the
  restatement test is a proposal and is labelled one — never smuggled in as a
  defect.
- **A pass that finds nothing changes nothing.** A clean read, reported as clean,
  is a real result.
- **The trigger is a spike, not a schedule.** A reactive series that keeps
  catching *new* gaps one probe at a time is not bad luck — it is the signal that
  an enumeration is incomplete, and it is what this pass is for.

## Verification

Before finishing:

1. Every finding carries a grade, and every `CONFIRMED` citation was re-opened at
   the source rather than copied out of a note.
2. Every finding was restated without the reference **before** its direction was
   given, and any that could not be is labelled a proposal.
3. Findings sharing one root are reported as that root, with the rest as evidence
   under it.
4. The report names which corpora were read end to end. If one was sampled, say
   which and how far — a partial read reported as a pass is the failure this
   skill's own first rule describes.
5. No wording claims a direction is verified or proved by agreement between
   readers.
6. The report ends with one line: the fact the subject's soundness rests on,
   how far it got — 1 said so, 2 pointed at the line, 3 walked the failure and
   showed it does not reach, 4 ran a script or test against the real code,
   5 reproduced it in the running app — and what reached that level, the command
   run or the line cited, or *unproven* where nothing did.
