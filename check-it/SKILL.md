---
name: check-it
requires: [lens, sweep, comment-it]
description: "Measure a finished change before anyone calls it done, cheapest check first. Use once a change is written and before it reaches a person."
---

# check-it — measure it before anyone calls it done

`make-it` wrote it. This measures it, and the two are separate on purpose:
**the hand that shaped a thing is the worst judge of whether it is finished.**

Nothing here fixes anything. It measures, attributes, and hands the result on.
No review edits: each is a fresh agent of this skill's that reports, and a
person picks which findings are fixed (*One report, one question*).

## What gets measured, cheapest first

| | What it answers | Call | Code change | Prose change |
|---|---|---|---|---|
| 1 | Did every check actually run, and pass; does a property the project's verify skill proved still hold | — ; the verify skill's own check, run in this session | the project has checks; the verify check where a verify skill covers a file the diff touches | — |
| 2 | Did the files land where the rule said they would | — | the change added or moved a file | the same |
| 3 | Does it work against something real | — | the change compiles or runs | — |
| 4 | Does it re-make what the repository already has, is it simpler, wasteful, rightly general, easy to maintain | the refactoring reviewer, a fresh agent | picked | picked |
| 5 | Does it do what the issue asked, and keep what the repository wrote down | the spec and rules reviewer, a fresh agent | always | always |
| 6 | What bugs does it carry, in whatever it makes run | the bug reviewer, a fresh agent | picked | picked |
| 7 | Can untrusted input reach it, or does it mishandle authentication, permissions or secrets | the security reviewer, a fresh agent | picked | picked |
| 8 | What did it leave out or do differently from its siblings and the prior art | `lens`, a fresh agent given its skill's body | picked | picked |
| 9 | Do the new comments and lint suppressions keep the repository's comment rule | `comment-it`, a fresh agent given its skill's body | picked | picked |
| 10 | Will it get slower | `benchmark.md`, when it applies | the change adds state, loops, or I/O | — |
| 11 | Which findings of 4, 6, 7 and 8 hold, and of 5 and 9 where they ran on Codex | the proving agent, a fresh agent | whenever 4, 6, 7 or 8 runs, or 5 or 9 on Codex | the same |
| 12 | Which surfaces now describe it wrongly | `sweep` | always | always |

Rows 4 to 9 and 11 are the reviews, and none of them is asked per change
(*Choosing the reviews*). *Always* and *whenever 4, 6, 7 or 8 runs, or 5 or 9
on Codex* are the floor; *picked* means it runs where the decision model picked it, or a person
added it in words. `sweep` (12) is not a review, since the surfaces a change
leaves wrong are kept in line through it (ADR-0055), and the verify check is not
one either, since it is part of (1). A review the person removed in words is
reported as removed by the person, one not picked as not picked with the
decision model's reason, and any other skip with its reason; neither of the
first two is a skip (ADR-0102, amended for #112).

**The order is cost, then what each step needs.** A red gate makes every
expensive pass below it a waste, so 1 to 3 go first. Then 4 to 10 run at the
same time: they read the same diff and ask different questions, which is not
splitting material but the opposite. The proving agent (11) runs last of the
reviews, since it works on their findings. Then every finding goes into one
report and one question (*One report, one question*), the findings the person
picks are fixed, and `sweep` (12) runs on the change as it then stands.

**What each review cost goes in the result**, one line per review that ran,
and one per call of the decision model: the runner and the model it ran on,
its wall-clock time and its tokens. A review or a pick on Claude from Claude
Code is an `Agent` call, whose completion reports `subagent_tokens` and
`duration_ms`; one through this skill's script has the cost line it prints,
which names the runner and the model, and on Claude also the model the CLI
says it ran (*A review on Codex*, *A review on Antigravity*, *A review on
Claude from Codex or Antigravity*). A review that fell back says so in its
line, with the runner it was meant for. A person weighs the pick against these
numbers, so a line left out is a call whose cost nobody can weigh.

**A prose change has no gates to run and no round trip to prove**: it runs 2
where it added or moved a file, its reviews, and 12. A run that reports those as
passed has reported on work it did not do.

**Running the checks (1).** The list is the project's CI workflow, or the gate
list its guidance names where CI gates nothing, plus whatever those do not
reach. Run each one **bare**: no pipe, no `| tail`, no filter, since a
pipeline's exit status is the last command's and a red check reads green
through it. Read every result. **The repository's own property, fuzz and
benchmark lanes are part of the list**, nightly-only ones included: reproduce
them locally, as long as the repository's own workflow runs them. A fuzz lane
never ends by itself, so it is the kept inputs replayed, or the time the
workflow gives it; what the run adds that the repository does not keep (new
corpus entries, crash artifacts) goes as [`clean-it`'s rules](../clean-it/RULES.md) say.
A benchmark has no pass or fail of its own, so it is read through (10). Never move a threshold, narrow a scope or bypass a hook to turn
one green, and report a check not run, with why. **The same
failure surviving three fixes stops the repairs** and goes to a person as a
design question. **Where a verify skill covers a file the diff touches, its
check is on the list**, run without being asked: where the repository has a
`.claude/skills/` or `.agents/skills/` folder, read [verify.md](verify.md), which says how it is
found, run and read.

### Choosing the reviews

**No review is asked per change.** A fresh agent, **the decision model**,
answers six fixed questions about the change and picks the reviews from them;
the floor is added to its pick (ADR-0102, amended for #112). It runs twice:

- **At the confirm stop**, from the planned change. `thegraph` and
  `thegraph-herdr` start it for each issue once ② is written, with the issue
  and the two statements as its change (`pick-confirm` and `change` in
  *Briefing the fresh agents*), and wait for its answer as for any check
  started in the background. Where `read-it`
  asks ① alone first, the pick waits for ②; a correction to ① that rewinds the
  reading runs it again on the new statements. The pick is shown as one line
  inside the question that carries ②, and the person can change it there in
  words. Nothing else about the reviews is asked. The pick as the person left
  it reaches this step on the run sheet or in the worker's brief.
- **At this skill's start**, before (1), on the real diff: `git diff HEAD` plus
  every untracked file, less those the run folder's record or a claim leaves out
  (*Briefing the fresh agents*). A review it picks that is not already chosen
  is added without asking, and the result names it with the decision model's reason.
  **Nothing chosen is removed**, the person's additions and a review whose
  question now answers no included. A review the person removed at the confirm
  stop is not added back; the result names it with the reason it was picked
  again. **What it adds is written where the confirm stop's pick is kept**: on
  the run sheet's `confirm` or `## Reviews` line, or, in a `thegraph-herdr`
  worker, in its result, which the conductor writes under `## Answers` and puts
  in any later brief for the issue. A later start on the same issue begins from
  that set, so nothing added is lost. A direct `/check-it`, with no confirm stop
  before it, runs on this pick alone, and asks nothing about the reviews.

**Its questions, the reviews' descriptions and its answer's shape are
[reviewers/decision-model.md](reviewers/decision-model.md)**, which the script
puts in its prompt (its *At the confirm stop* section in `pick-confirm`'s
only). It holds six questions, each answered yes or no with the lines that
ground it, or the search that found nothing, an answer it could not settle
marked `(could not tell: …)`, then a `pick:` list with one line of reason for
each review, picked or not. At this skill's start no person sees the pick
before the reviews run, so the result names each marked answer.

**The floor is added after the pick, whatever the pick says**: the spec and
rules reviewer (5) always runs, and the proving agent (11) runs whenever the
refactoring, bug, security or `lens` reviewer runs, or the spec and rules
reviewer or `comment-it` runs on Codex (#141). Only the person removes a
floor review, in words at the confirm stop, and this skill's start does not add
it back. **The answer is read for gaps**: a question left unanswered, or answered
no with neither a line nor a search grounding it, is read as yes, and the review it points to is added with that as its reason; a
review the `pick:` list leaves out is read as picked. A call that returns no
answer, or fails, picks every review, and the result says so.

**The decision model writes its answer** where *Save each report* names it,
as a review writes its report, and the caller reads it through `saved`. Its cost line goes in
the result with the reviews', the confirm stop's from the run sheet or the
brief.

**The line in the reading question** names the reviews that will run, the floor
included, each answer marked *could not tell* with the review it points to, and
the path of the saved answer, for example: *reviews: the reviewer,
the bug reviewer, `lens`, the proving agent (the decision model; answers in
`….pick-confirm.md`); say which to add or remove*. **How the person's words
read**: a review they name to add runs, one they name to remove is removed by
the person, the floor's included, and words that name no review leave the pick
as it is. A removed proving agent leaves the findings of 4 and 6 to 8, and of
5 and 9 run on Codex, unreproduced: each goes into the report as *unproven* with what would show it,
and none is pre-ticked.

### Each review's runner and model

**Each review runs on a runner and a model fixed for its role and for the
product calling this skill, whatever model the session runs on** (ADR-0102,
amended for #86, #141, #158, #162 and #164): a session on a smaller model would otherwise
hand its reviews that model too. The calling product is the CLI this skill
runs in, Claude Code, Codex or Antigravity, and it picks the column; the runner
is the CLI a review runs in: Claude, through `Agent` from Claude Code and
through this skill's script from the other two, or Codex or Antigravity,
through the script. Each product completes the check with only its
own CLI installed, so from Codex every row is Codex and from Antigravity every
row is Antigravity.

| Review | From Claude Code: runner, model, effort | From Codex: runner, model, effort (proposed) | From Antigravity: runner, model (proposed) |
|---|---|---|---|
| the refactoring reviewer (4) | Claude, Opus 5.5, `medium` | Codex, `gpt-6.1-sol`, `medium` | Antigravity, `gemini-4-neon-medium` |
| the spec and rules reviewer (5) | Codex, `gpt-6.1-sol`; falls back to Claude, Opus 5.5, `high` | Codex, `gpt-6.1-sol`, `high` | Antigravity, `gemini-4-neon-high` |
| the bug reviewer (6) | Codex, `gpt-6.1-sol`; falls back to Claude, Opus 5.5, `high` | Codex, `gpt-6.1-sol`, `high` | Antigravity, `gemini-4-neon-high` |
| the security reviewer (7) | Claude, Opus 5.5, `high` | Codex, `gpt-6.1-sol`, `high` | Antigravity, `gemini-4-neon-high` |
| `lens` (8) | Claude, Opus 5.5, `high` | Codex, `gpt-6.1-sol`, `high` | Antigravity, `gemini-4-neon-high` |
| `comment-it` (9) | Codex, `gpt-6-luna`; falls back to Claude, Sonnet 5.5, `medium` | Codex, `gpt-6-luna`, `medium` | Antigravity, `gemini-4-hydrogen-medium` |
| the proving agent (11) | Claude, Opus 5.5, `medium` | Codex, `gpt-6.1-sol`, `medium` | Antigravity, `gemini-4-neon-medium` |
| the decision model (*Choosing the reviews*) | Claude, Haiku 5.5, `medium` | Codex, `gpt-6-luna`, `medium` | Antigravity, `gemini-4-hydrogen-medium` |

**The Codex column is a proposal, to be confirmed** from the real Codex runs
(#169): each model is one `codex debug models` listed on 2026-11-28
(codex-cli 0.172.0) with that effort among its levels, the Opus rows on
`gpt-6.1-sol` and the Sonnet and Haiku rows on `gpt-6-luna` as the Claude Code
column's Codex rows already run, and each effort the Claude Code column's.
Those Codex rows name no effort, so Codex runs them at the model's own
default.

**The Antigravity column is a proposal too, to be confirmed** from the real
Antigravity runs (#169), since `agy` is not installed where it was written.
Each slug is one in the `agy models` listing Antigravity's headless-mode
documentation prints (read 2026-11-29): the Opus rows on Gemini 4 Neon, the
model that documentation lists first and its models page calls the default for
new conversations, and the Sonnet and Haiku rows on Gemini 4 Hydrogen, the one
its models page offers on every plan and names for fast everyday work, each at
the Claude Code column's effort. An `agy` slug carries its effort
(`gemini-4-neon-high`), so these rows name none apart from it. Gemini 4 Neon
is on Google AI Pro and Ultra only; on another plan the listing does not name
it, and those rows are refused until the person changes them.

**From Claude Code, a Claude row is set on its `Agent` call**, as `model` and `effort`: `model:
"opus"`, `model: "sonnet"` or `model: "haiku"`, and the effort as the row says. `lens`'s and
`comment-it`'s frontmatter also names a model, for a caller that runs them with
`Skill`; here the `Agent` call sets it. From Codex or Antigravity a Claude row
is the same alias and effort, passed to `claude -p` by the script.

**A row may name another product's runner** (#164): the Claude Code column's
Codex rows do, and any row changes to another product's runner where the person
asks. **A review on another product's runner falls back to the calling
product** when that runner is missing or its run fails, unasked, and the result
names it as fallen back, with what the script said: from Claude Code to the
row's Claude model with `Agent` (*A review on Codex*), from Codex to the row's
Codex model, and from Antigravity to its Antigravity model, each through the
script. A review on the calling product's own runner has nothing to fall back
to, so a failed run is reported as not run, never as passed.

**Only a pairing a real run has verified is used** (#154 decision 4). A
pairing is a calling product and another product's runner; of the six, only
Claude Code calling Codex is verified, by #141's and #146's runs, and the
script holds that list (`VERIFIED` in [scripts/runners.mjs](scripts/runners.mjs)).
Any other pairing is announced as unsupported before anything starts, by the
confirm stop when it shows the table and by the script, which refuses it with
exit 1 and starts nothing; that review then runs on the calling product, its
row's model in that product's column, and the result says it ran there because
the other runner is unsupported. A verification run (#171) starts an unverified
pairing with `--unverified`; nothing else passes it. From Claude Code, the
proving agent and the decision model run only on Claude, whatever their row
says: from Claude Code, Claude is there, and the person kept them on it at the
#163-#165 run's ask-it. The verify
check has no row: it is part of (1), runs the project's own command in this
session, and its reading follows that project's skill.

`thegraph` and `thegraph-herdr` show this table at their confirm stop, before
the reading question that carries the pick. A direct `/check-it` shows it with
the pick, as lines before its reviews start, asking nothing, and again in its
result. **A row changes only where the person asks**, its runner as its model:
at a confirm stop in
the same words that change the pick, and in a direct run where the request that
started it says so. The changed row reaches this step the way the pick does. A
changed row takes effect for that run, except
that an `Agent` call takes only a model alias (`sonnet`, `opus`, `haiku`,
`fable`), so a Claude model with none cannot go on a row, and a session on another
Opus version runs the Opus rows on its own version. A Codex model and effort
are what `codex debug models` lists for that model, an Antigravity model
one `agy models` lists, with no effort apart from its slug, and a Claude model
through the script one of those four aliases, with an effort `claude --effort`
takes (`low`, `medium`, `high`, `xhigh`, `max`): the script refuses
any other before the runner starts and puts no other in its place, so that
review is not run. The confirm stop says so
when it shows the table, and a change asked anyway that cannot apply is
reported as not applied, with the reason. A row changed to a pairing that is
not verified (above) is shown at the confirm stop as unsupported, with the
calling product's runner it will run on instead.

### A review on Codex

**Read [codex.md](codex.md) where a review's row names Codex as its runner**,
which from Codex is every row: how that review is started, held, reported and
costed, when it falls back to the calling product, and what a Codex caller
does where this file says `Agent` or `Skill`.

### A review on Antigravity

**Read [antigravity.md](antigravity.md) where a review's row names Antigravity
as its runner**, which from Antigravity is every row: how that review is
started, held by its deny hook, reported and costed, and what an Antigravity
caller does where this file says `Agent` or `Skill`.

### A review on Claude from Codex or Antigravity

**Read [claude-runner.md](claude-runner.md) where a review's row names Claude as its runner
and the calling product is Codex or Antigravity**: how that review is started
as `claude -p`, what its tools are cut to, how its hook holds it, and how it is
reported, costed and fallen back from. From Claude Code a Claude row is an
`Agent` call, as this file says.

### Each review's own brief

Each review is one fresh agent (*Briefing the fresh agents*), and its own part
of the brief is a file beside this one, which the script puts in its prompt
whole. None of them edits.

- the refactoring reviewer (4): [reviewers/refactoring.md](reviewers/refactoring.md)
- the spec and rules reviewer (5): [reviewers/spec-rules.md](reviewers/spec-rules.md).
  Who could reach the change is the security reviewer's question (7); where 7
  did not run, nothing asked it, and the result says so.
- the bug reviewer (6): [reviewers/bug.md](reviewers/bug.md)
- the security reviewer (7): [reviewers/security.md](reviewers/security.md)
- `lens` (8) and `comment-it` (9): their skill's body, then
  [reviewers/lens.md](reviewers/lens.md) or
  [reviewers/comment-it.md](reviewers/comment-it.md) as its argument
- the proving agent (11): [reviewers/proving.md](reviewers/proving.md), then
  *Whose is it* whole and every finding of 4, 6, 7 and 8, and of 5 and 9 where
  they ran on Codex, each returned passed, dropped or unproven. Run on Claude,
  the reviewer's findings (5) and `comment-it`'s (9) carry their own evidence
  and do not go through it.

### One report, one question

**After the proving agent (11), every finding goes into one numbered report**:
those of the refactoring reviewer (4), the reviewer (5), the bug reviewer (6),
the security reviewer (7), `lens` (8) and `comment-it` (9). Save it as
`findings` (*Save each report*), and write its path on the run sheet; a `thegraph-herdr` worker, whose run sheet does
not exist, writes it in its report file's `## Question` and `## Result`. The
numbers run once through the whole report, **one number for one defect**: where
several reviews found the same one, its line names each, and it goes in the
highest group any of them reaches, as `ask-it` counts several sightings of one
gap as one item. The groups are four:

1. **To fix, pre-ticked**: reproduced here and introduced by this change. A
   finding of 4, 6, 7 or 8, or of 5 or 9 run on Codex, the proving agent passed as introduced by this change
   and asking for no decision; a refactoring proposal (4) asks for none only
   where the change **re-made something that already existed** (a duplicated
   copy of existing code, or a rule written a second time in a second place)
   and its fix changes no behaviour, even where that fix edits a file outside
   the diff; a finding of 5 graded *violation* whose command,
   re-run here, printed what it carries, on what this change wrote; a finding
   of 9 on a comment or suppression the diff adds or changes. This group is what
   *Going back, and stopping* sends to `make-it` (ADR-0102, amended for #105
   and #149).
2. **Passed, not pre-ticked**: reproduced, but this change did not introduce it,
   or it asks for a decision; a finding of 5 graded *judgement*, or graded
   *violation* and marked *not run*; a report of 9 on contributor mode or a
   missing rule. Every refactoring proposal group 1 does not take is here.
   **A proposal the repository's refactoring standard
   (`docs/agents/refactoring.md`) settles against is never pre-ticked and
   never hidden**: it is here, marked *against the standard, line N*, as a
   recommendation the person can take, and can change the standard over.
3. **Unproven**: with what would show it.
4. **Dropped**: each with its ground, as `ask-it` treats a drop: the proving
   agent's drops with why, the reviewer's *already decided* with the record,
   and a reviewer's finding whose command, re-run here, did not print what it
   carries, with what it printed.

Each line gives its number, the review it came from, the file and line, the
finding in one sentence, its evidence (the command and what it printed, or the
quoted source), and, for groups 1 and 2, whether this change introduced it and
how that was measured.

**Then one question**, with three options:

- **fix as pre-ticked**: group 1 is fixed, and the drops' grounds are taken as
  holding;
- **fix nothing**: nothing is fixed, and the tree stays as the reviews found it;
- **pick by number**: the person types the numbers to fix, from any group; a
  dropped finding picked is reopened and fixed.

The question names the report's path and lists group 1's numbers, each with its
one-line finding and, for a refactoring fix that edits a file outside the diff,
each such file, so the person can answer from the question. **An unproven
finding only model runs can show is listed there too**, with what would show it:
*N runs on model X, estimated cost* in tokens, as the review gave it. Picked by
number, this session, the run's own, makes those runs, never a review, and fixes
the finding where they show it; the result gives the runs, what they showed and
what they cost. **An unproven finding a stand-in reaches is listed there the
same way**: this session matches each unproven finding against the `stand-ins`
line `read-it` returned, on the run sheet or, in a `thegraph-herdr` worker, in
its brief, and lists a match as *measure with X*, put as `ask-it`'s *Before an
item goes out unmeasured* says; so is a stand-in [code.md](code.md)'s *Proving
it works* sends here. Where there is no such line, nothing is matched. Picked
by number, this session runs that command, never a review, and fixes the
finding where it shows it; the result gives the command and what it showed.
The proving agent and the scripts do not change: the match is this session's.
In a
`thegraph-herdr` worker the question goes through the conductor (the brief's
`## Question` and its `hc send` line); anywhere else, in a `thegraph` session or
a direct `/check-it`, it is asked directly, as `thegraph`'s *What holds
everywhere* says a question is put. A report
with no finding in it asks nothing, and the result says the reviews found
nothing.

**Before the question, the report is summed up in the chat.** The
**summary** is written from the saved file, the findings report where
`node <check-it>/scripts/check-it.mjs name findings --sheet <run sheet>`
puts it, or `--run-folder <run folder>` where there is no run sheet: every
finding of the four groups under its group, each as its number, its review,
its file and line, and its finding in one sentence. It is written for each
question, so a question asked again after a fix and a recheck sums up the
report as it then stands. The evidence stays in the report, which the summary
points into and does not replace. The run sheet and the question carry no copy
of the report. The question adds one line: *the full report is at <path>*. In
a `thegraph-herdr` worker the conductor writes the summary and adds that line
(its `question` row); anywhere else this session does, before it asks.

**No answer fixes nothing.** A question dismissed, or answered with text that
names neither an option nor a number, fixes nothing: the run stops there,
uncommitted, and the result says so. The run is not done, so its run sheet is
kept and the report stays where it points. A `thegraph-herdr` worker reports
this as `stuck`, its brief's way to say the issue cannot proceed. *Fix nothing*
is an answer: the run goes on to `sweep` (12) with nothing
fixed.

**After the answer**, each picked finding is fixed through `make-it`, called
again with `Skill` (from Codex or Antigravity, as [codex.md](codex.md) and
[antigravity.md](antigravity.md) say), then `check-it`
is called again the same way for 1 to 3 only: that call starts no decision model, and a review runs again only where a
fix opened a surface it did not walk (*Going back, and stopping*). The two
calls are what the thegraph-panel mod reads as the fix and the recheck (#152). **A passed finding the person left
unfixed is carried to `ask-it`**, with its number and evidence, marked as the
person's choice not to fix it here; a refactoring finding (4), fixed or not, is
carried with the reason the person gave, if any, as a draft line for the
refactoring standard (`ask-it`). An unproven finding left unfixed is carried
as *unproven*, with what would show it and the stand-in it matched, if any. A drop left unpicked is recorded in the
report with its ground, and is not carried.

### Where the files landed

`make-it` wrote the home for every new or moved file down as **concrete paths**, read
against the tree as it is, the layout rule a guidance file, `GLOSSARY.md` or a decision
record states, and the folder-structure reference. This is where that answer gets
checked: list what the diff actually added or moved, and match it.

**A file in the wrong place produces no error, no failing test and no warning** —
which is the whole reason the answer was written down rather than carried. A
mismatch is this change's own defect and goes back to `make-it`.

**No written answer at all is itself the finding.** The call was made and left
unrecorded, so nothing can check it — report that rather than reconstructing the
reasoning from where the files happen to be, which only ratifies them.

### Where the change compiles or runs

**Read [code.md](code.md) where the change compiles or runs, or where `comment-it`
(9) ran**: it holds cost (10), comments (9) and proving it works. A prose change
that ran no `comment-it` does not read it.

## Whose is it — the question that runs through all of it

Three findings, one question, one method.

| The finding | The question |
|---|---|
| a check went red | is this red mine |
| something is broken | did this change introduce it, reveal it, or is it unrelated |
| defensive code appeared | is this mine, or am I carrying somebody else's problem |

**Measure it, do not reason about it.** Where the tree without this change is
a worktree or a copy, it follows [`clean-it`'s rules](../clean-it/RULES.md). Take the tree as it stands **without this
change**, run the one command or reproduce the one case, and compare.

**Compare the failure, never the exit code.** A baseline tree can be red for its
own reason — a fresh checkout with nothing installed is the ordinary case, not an
exotic one — and then every red compares `1` against `1`, reads as *not mine*,
and the attribution inverts itself silently on exactly the branch that stops
work. Compare what the failure **says**.

| The baseline | The verdict |
|---|---|
| green | **this change's** |
| red, the same failure | **not this change's** |
| red, a different failure | **unmeasured** — the baseline is broken for its own reason and the comparison says nothing |

**Unmeasured is an answer and it is not a licence.** It sends nothing back and
stops nothing; it goes to a person as a question naming which tree was red, which
single command, and why the baseline could not answer. Repairing the baseline to
get the measurement is a legitimate next move and somebody else's to authorise,
because it is work this change did not ask for.

## The shape nobody will have marked

One thing here is hunted **assuming the person who wrote it left no help at
all** — no note, no comment, no entry in any list. Because the case worth
catching is the one they did not notice, and somebody who did not notice could
not have written it down.

**Ask it of the line, not of the author.** For each defensive-looking line the
diff added — a conditional, a fix-up, a default, a retry, a re-format, a swallowed
error:

> **What would have to be true for this line to be unnecessary?**

If the answer is *"if X, which I did not change, behaved correctly"*, then **X is
where it belongs**, and what is here is a patch standing in the place you happened
to be standing.

Ask whose invariant broke, and which layer can actually hold it correct, before
asking which layer is upstream. **Then stop and take it to a person**
— do not fix it here, and do not quietly file it. Patching may well be the right
call; what matters is that somebody decided it rather than an invisible
conditional deciding it for them.

**Some defensive code is legitimately the consumer's own job** — validating input
you are right not to trust. That does not answer *"if X behaved correctly"*, so it
does not fire. Anything genuinely ambiguous goes out as a question, not a verdict.

## Briefing the fresh agents

**Every review runs in a fresh agent** that never saw this session (ADR-0091,
ADR-0095, ADR-0102), 4 to 9 and 11, and so does the decision model that picks
them. That is the point: the hand that shaped the change is the worst judge of it. So the brief
is all it gets: the prompt of a newly started agent (not a fork of this
conversation, which inherits it), started with `Agent` as `check-it-reviewer`
on its row's model and effort, or, on a Codex or Antigravity row and on a
Claude row from Codex or Antigravity, by the script (*A review on Codex*, *A
review on Antigravity*, *A review on Claude from Codex or Antigravity*). **No
review starts a model run** (#123, #131), and none writes to a tracker (#146);
a review the script starts is held to both by the same decision script, as its
hook.
That type, [agents/check-it-reviewer.md](agents/check-it-reviewer.md), has no
`Agent` and no `Skill` tool, and a `PreToolUse` hook on its `Bash`,
`PowerShell`, `Write`, `Edit` and `NotebookEdit` ([scripts/no-model-run.mjs](scripts/no-model-run.mjs), deciding
in [scripts/model-run-check.mjs](scripts/model-run-check.mjs)) refuses six
kinds of call:

- one that starts an AI CLI: `claude`, `codex`, `agy` or `gemini` (#131,
  #143);
- one whose working directory is inside the reviewed repository and that is not
  a read (`git diff`, `log`, `show`, `status` and the like, `cat`, `grep`,
  `rg`, `ls`, `head`, `sed` that only prints a line range), and one that
  writes a path inside it from anywhere, through `rm`, `mv`, a copy's
  destination, `git --output` or a redirection, each with *run it in your copy*
  (#143), and one from anywhere that is not a read and has an argument naming a
  path inside it, with *point it at your copy* (#147): `make -C`, `npm
  --prefix`, `curl -o`, `cargo --manifest-path`, a `--flag=<path>`,
  `/flag:<path>` or `-o<path>` value (bundled short options too), a
  wrapper's own options (`env -C`, `npm exec --prefix`), the program's own
  path, a `git` command that is not a read, and an absolute path written in
  inline code (`node -e`, `python -c`), spaces in it included. The reviewed repository is the git root of the session's project
  folder, or of the call's working directory where that is not set, with every
  worktree of it: those `git worktree list` names and anything under
  `<root>.worktrees/`. `git` is judged where `-C`, `--git-dir` or
  `--work-tree` points. A `cd` moves where the rest runs only when a failed
  one would stop it: joined with `&&`, or in PowerShell `Set-Location …
  -ErrorAction Stop`; after `;` or a new line the rest is judged where it
  started as well. A variable the command sets (`export`, `$env:`) is read as
  set, and `${VAR:?}` as `${VAR}` (#195). In PowerShell `$VAR` and `${VAR}`
  are PowerShell variables, read only where the command sets them, the
  environment is `$env:VAR`, and `${VAR:?}` names a drive-qualified variable,
  so none of them is taken from the environment. A path it cannot place (an unset variable, `cd -`, a writer whose
  paths come from `xargs`, an argument of a non-read that starts as a path
  does, with `$VAR`, `~`, `%X%`, a drive or a `/`, and cannot be
  expanded) is refused; an argument it cannot expand that does not start so,
  such as inline code or a URL with a `$` in it, is not. A PowerShell command is read with
  PowerShell's quoting, where a backslash is a character. A tracker read
  (below) is a read here;
- one that runs `gh` or `glab` for anything but a tracker read, from anywhere
  (#146). A read is `issue` or `pr`/`mr` with `view`, `list`, `status`,
  `diff` or `checks` (`-R`/`--repo` and its value skipped wherever they
  stand), `gh api` or `glab api` whose method is GET, read as gh reads it,
  the last `-X`/`--method` winning and `-iX` clusters unpacked, with no
  field or `--input`, and `gh api graphql` with a `query=` field that names
  no `mutation` or `subscription`. Everything else, an alias and `gh auth
  token` included, is refused;
- one that kills processes by image name (#144): `pkill`, `killall`,
  `taskkill` with `/IM` or an `IMAGENAME` filter (`//IM` in Git Bash too),
  `Stop-Process -Name` (and `spps`, `kill -Name`), `Get-Process` by name piped
  through any stages to `Stop-Process`, and `wmic process` by name. This is the
  one list;
- one that rewrites a run's ledger instead of appending to it (#138), a file
  named `made.md` or `<repo>-<yyyymmdd>-<hhmm>-<8 hex>.md.made.md` (the run
  sheet's name as `thegraph` gives it, with `.made.md` added), and no file of
  any other name (#182): a `Write`, `Edit` or `NotebookEdit` on it,
  and in a shell a redirection with `>`, `>|`, `&>` or `>&` to a file,
  `rm`, `mv`, a copy's destination, `sed -i`, `sort -o`, `perl -i` or
  `ruby -i`, `Set-Content`, `Clear-Content`, `tee` or `Out-File` without
  its append switch (a PowerShell `-Path:<path>` read as `-Path <path>`),
  inline code (`node -e`, `python -c` and the like) whose code names it, and a
  PowerShell method call that takes it as an argument. `>>`, `Add-Content`,
  `tee -a`, `Out-File -Append`, a read, and its path handed to a script or
  set in a variable pass. A path with a glob, a brace, a variable or a
  command substitution in its file name cannot be read as written, so one
  ending `made.md` is taken for a ledger (`rm <dir>/*.made.md`). A
  `thegraph-herdr`
  worker's hook ([scripts/no-image-kill.mjs](scripts/no-image-kill.mjs) on
  Claude Code, [`codex-hook.mjs`](../thegraph-herdr/scripts/codex-hook.mjs) on
  Codex, which reads an `apply_patch` call's files as a `Write`) holds this
  rule and the kill rule, and no other;
- a `Write`, `Edit` or `NotebookEdit` anywhere but the review's report path
  and its own folder (#199). Which review makes the call is read from the subagent's own
  transcript, whose first message is the `Agent` call's one line naming its
  prompt file: the hook takes the call's `agent_id` and `transcript_path`,
  reads `<transcript_path without .jsonl>/subagents/agent-<agent_id>.jsonl`
  from its start, 64 KB and then four times as much each time, up to 4 MiB,
  until its first user entry is whole
  (where Claude Code 2.1.339 keeps a subagent's transcript; its hooks
  documentation names `agent_id` and that folder, not the file's first line),
  takes the first prompt file named in that message that is there, and only
  where its last line is its end line. That file's *Your report's path* line
  names the report, and the own folder is `<run folder>/<review>.<16 hex
  digits>`, its end line's value. A path is judged where it lands, through
  every link on the way, the report path and the own folder through their
  parent folder's, so a link a review makes in its own folder, or makes its
  folder or its report path, reaches nothing outside them; a relative path, one
  with `..` in it and one through a link to nowhere are refused. Everything
  else is refused, another
  review's report, the run folder's own files, the reviewed repository and the
  rest of the OS temp folder included, and so is every write whose agent,
  transcript or prompt file cannot be read. A `thegraph-herdr` worker's hook
  does not hold this rule, and a shell write outside the repository is not
  this rule's (#196).

The hook runs the `node` whose absolute path `scripts/install-skills.sh` writes
to `~/.claude/check-it-node` on each run that installs `check-it` for Claude
Code, and `node` from the hook shell's `PATH` only where that file names none
that runs, since that `PATH` may hold no `node` (#206). The hook is set to
block the call when it fails or times out, so a missing or broken script
refuses rather than lets through, and so does a missing `node` where neither
finds one (#173). A review whose shell
calls were refused that way still writes a report that reads as a full one, so
its report says so (*How you work* in [reviewers/brief.md](reviewers/brief.md)),
and the result names each review whose report says so as run without a shell:
its findings that needed a probe are unproven, and it is never a full pass.
**A limit** (#147): where
`CLAUDE_PROJECT_DIR` does not reach the hook, the repository is found from the
call's working directory, so a reviewer whose shell stays in a copy holding its
own `.git` gets that copy read-only. The error is a refusal, and Claude Code
resets a `cd` outside the project to its root
([mods/ENGINE-NOTES.md](../mods/ENGINE-NOTES.md)), so the working directory is
the repository in the usual case. The variable was empty in a reviewer's REPL
shell in #147's probe; whether the hook process receives it is not measured. It reads the command's text, so
it catches a name or a path written in the command itself, and not one reached
from a script file, another interpreter, a variable, an encoded command or a
renamed copy, nor a repository path written another way (escaped, globbed,
braced, drive-relative, `file:///`, `\\?\`, or built from pieces), reached
through a symbolic link, or deleted as the source of a move-like copy option
(`rsync --remove-source-files`, `tar --remove-files`, `robocopy /MOVE`): limits
of reading text, accepted with #131's renamed copy (#147). **From Claude Code, where the session's agent list lacks the type**
(a session started before the install), no review and no decision model starts
until the person is asked, as `thegraph`'s *What holds everywhere* says a
question is put: *open the session
again* (recommended, since the default agent holds `Agent` and `Skill` and only
its brief stops it using them, ADR-0053), or *run on the default agent this
once*, which starts each review and the decision model as the default agent
with the same prompt. The result names each one run that way. A review on Codex or Antigravity needs no type and
starts; where it falls back to Claude, it waits with the Claude reviews. **A Claude Code session started before the definition
changed** still starts the type, on the grant it had then. So each review's
report opens by saying whether `Agent` or `Skill` is in its tool list, and the
result names each review that had one as run on an older definition or the
default agent.

**The prompt is the file this skill's script writes, and the `Agent` call
hands it by its path** (#178), or, on a row the script runs, the script hands
that file's text to that CLI itself (ADR-0102, amended for #114 and #164). Run it in the repository, `<check-it>` being this
skill's folder:

```
node <check-it>/scripts/check-it.mjs prompt <review> --issue <issue> [--issue-file <issue file>] --run-folder <run folder> --ledger <ledger> [--sheet <run sheet> [--child <child>]]
```

- `<review>` is one of the names the script's usage lists (run it with no
  command): each review's own, `pick` for the decision model at this skill's
  start, and `pick-confirm` for it at a confirm stop.
- `proving` adds `--findings <report>` for each saved report of 4, 6, 7 and 8
  that ran, and of 5 and 9 where they ran on Codex; `pick-confirm` adds `--change <file>`, the issue and the two
  statements. `lens` takes `--change <file>` only on `thegraph`'s open-decision
  route, where it holds the issue and the options, read in place of the diff,
  since nothing is written yet.
- `<issue file>` is the issue's body and its decision comments as the caller
  read them from the tracker, written to the path `name issue --sheet <run
  sheet>` prints (`thegraph` writes it at its confirm stop, with `--child` in
  a cluster). The script puts it at the end of every review's prompt, Claude's,
  Codex's and Antigravity's, and the brief says it is there, so every review judges
  against the text the caller confirmed, whether or not it can reach the
  tracker (#146). Pass it wherever it exists; without it the brief tells the
  review to read the tracker.
- `--sheet`, and `--child` in a cluster, are the ones *Save each report*
  gives `name`: the prompt names the path the review writes its report at,
  where `name <review>` puts it, in the run folder where no run sheet is given,
  and its own folder.
- `<issue>` is the issue's reference, or the request where there is none; the
  run folder and the ledger are [`clean-it`'s](../clean-it/RULES.md), the run
  folder made before the first call (a direct `/check-it` makes its own).

It writes the whole prompt to `<run folder>/check-it.<review>.<16 hex
digits>.prompt.md`, a new file each call, and prints that path and nothing
else. **The `Agent` call's prompt is one line**, the path put in:
`Your whole brief is the file <path>. Read it whole, to its last line, and follow it.`
Nothing of the file is pasted, in whole or in part, and nothing is put in
place of a part of it: re-typing a prompt is how a review got a wrong skill
folder (#158) and a condensed method (#181), and pasting it writes 9 to 70 KB
into the caller's own output, paid for again on every later turn.

**The file's last line is its end line**, `End of this brief:
check-it.<review>.<16 hex digits>`, the value drawn fresh for each file, so two
files never end alike and no reviewer can write the line without reading to
the end. The brief asks every report to quote it among its opening lines, the
decision model's answer first of all. **A report that does not quote its
prompt's end line is a review that did not read its brief**: it is run again
from a new prompt file, and reported as not run where it cannot be, never as a
pass. On a row the script runs, `run` checks this itself and saves no report
without the line: it exits 4, as a run that did not finish, and the review
falls back as that run would. For a review started with `Agent`, `saved <prompt file>` checks
the report the review wrote (*Save each report*), before the report goes to
the proving agent or into the findings report.

The prompt is [reviewers/brief.md](reviewers/brief.md) filled in, the change
named as `git diff HEAD` plus every untracked file not left out (below), each
file listed (`range --run-folder <run folder>` prints the list; with `--paths`
it prints only the change's paths, one per line, for reading, and stops on an
empty change and on a path the shell's word splitting or a git pathspec would
not pass whole, naming it. `commit --run-folder <run folder> -F <message file>`
commits those same paths and no other: it adds the untracked ones and commits
them all, the paths handed to git on its standard input, NUL-separated, with
literal pathspecs, so any name goes through, no command-line limit stops a large
change, and what else is staged stays staged and out of the commit;
it prints the commit's hash and then each path it committed, one per line, the
paths `release` (below) takes. A message file that is one of the change's
paths stops it before anything is staged, since it would be committed; on an
empty change or a git failure it makes no commit, leaves the untracked files
untracked and says why. `thegraph` holds when a commit is made), then the
review's own part (*Each review's own brief*), each file's title kept and the paragraph after it, for its maintainers, left out.
`lens`'s and `comment-it`'s carry their skill's folder as an absolute path,
since a body's links do not resolve from the agent's own folder.

**A file that was untracked or modified before the run began is not the
change's** (#119, #148). `node <check-it>/scripts/check-it.mjs record --run-folder <run folder>`
writes `check-it.untracked.json` there, each untracked file with a hash of its
content and each tracked file already modified with a hash of its diff against
`HEAD`; when it runs is `thegraph`'s to say, where it makes the run folder.
Where the run folder holds that record, `range`, `verify` and `prompt`
leave out each file it names whose content or diff is unchanged, unless this
run took it (`claim --take`, below), and list the files left out under the
change, so none disappears unseen. A file the change edited is listed again. A
record made before tracked files were recorded lists none, so every modified
tracked file is listed. A run started over or moved carries the earlier
attempt's record into its new run folder with `record --run-folder <run folder>
--from <earlier run folder>` instead (`thegraph` says when), and the earlier
folder's claim with it where it holds one (below); a claim already in the new
folder, or one `range` would stop on, stops it before anything is written. Where the earlier
folder holds no record, the record made lists no file, so every untracked file
is listed and a later `record` there stops; where that folder is not there,
the script stops. An untracked file `record` cannot read is not recorded, so
it is always listed. A record naming a path outside the repository,
or made for another repository, stops the script. A direct `/check-it` makes
its run folder after the change and records nothing, so every untracked file
is listed.

**A run in the same tree as another reads only its own files** (#136).
`node <check-it>/scripts/check-it.mjs claim --run-folder <run folder> <path> ...`
writes `check-it.claimed.json` there, the paths this run takes; when a run
claims and releases them is `thegraph`'s to say (*A run alongside another*). It refuses a
path a claim in another run folder beside this one names, one that differs only
in case from a path changed in the tree, a folder, and a file the run
folder's record lists as there before the run, untracked or modified, while
it is still changed in the tree (once its commit has landed it is not), since
committing it would put another session's edits into this run's commit. Its
message puts the person's choice: take its earlier change as this run's, leave
that file alone, or stop the run. Where the person takes it, `claim
--run-folder <run folder> --take <path>` claims it, and `range` keeps it in the
change from then on; `--take` on a path the record does not list stops. A
path changed during the run that no other run folder claims is taken. `release --run-folder <run folder> <path> ...` takes
paths out of that claim once their commit has landed, so another run can claim
them; it refuses a claimed path still changed in the tree and a run folder
that holds no claim, and names on stderr each path the claim does not hold,
changed or not, leaving it alone without stopping the others, since `commit`
prints every path it took, one written without a claim included. `range`, `verify` and `prompt` leave
out the changed files a claim in another run folder beside this one names for
this repository; a changed file this run did not claim stays in its change. Only folders named `*.made` are read for that, as `thegraph`'s
run folders are, and a claim there that does not parse is passed over. Either way the files left out are
listed under the change. A claim naming a path outside the repository, or its
own made for another repository, stops the script.

**The script stops with an error when any piece is missing**: an empty diff, a
file that cannot be read or is empty, an option not given. A review it would
not assemble has not started: fix what the error names and run it again, or
report the review as not run with the error as the reason. A prompt written by
hand around the error is not that review.

**Never start `lens` or `comment-it` through `Skill`.** Their method is in the
prompt, so nothing is handed on and nothing can arrive empty. Calling them
through an agent that was to call `Skill` is what failed before (#87,
`docs/research/check-it-subagent-models.md` Part A): a quarter of `lens` forks
and 30% of `comment-it` forks did nothing, 85 of those 89 under a
general-purpose agent that held the brief in its own prompt and called `Skill`
with no `args`, or with `"see task message"`. **A reply saying the brief was
empty or missing is that check not run**, and it is reported as not run, with
that reply as the reason. It is never a pass, and a pass done by some other
agent in its place is not that check either.

**Save each report** at the path
`node <check-it>/scripts/check-it.mjs name <name> --sheet <run sheet>` prints,
or with `--run-folder <run folder>` in place of `--sheet` where there is no
run sheet, so a compaction does not lose it. The names are the script's, its
usage the one list: the review's, `verify` for the verify check of (1),
`findings` for the gathered report, and at a confirm stop `change` for the
planned change the decision model reads. In
`thegraph-herdr` the run sheet is the per-issue one; in a `thegraph` cluster
the name takes `--child <child>`, the child's issue number as its `## Children`
line names it, or its issue file's name. **A review, or the decision model,
started with `Agent` writes its own report there** (#199), since its prompt
names that path when `prompt` is given the same `--sheet` and `--child`:
the caller writes none of it, from the agent's message or from its
notification, since three runs saved a review's report condensed that way,
citations kept, not verbatim. Once the agent's notification has come,
`node <check-it>/scripts/check-it.mjs saved <prompt file>` prints the report's
path where the file is there and quotes its prompt's end line, and stops
otherwise. **A missing file is a review that did not report**, run again or
reported as not run as a report without its end line is (above). On a row the script runs, `run` saves the report from the
run's own output. The caller writes `verify`, `findings`, `change` and
`issue` itself. Then **re-run each command the
reviewer's kept findings carry, and each passed finding's reproduction, before
it goes into the report's first group**: a finding is a candidate until it was
reproduced here. An *unproven* finding is carried to a person with what would
show it. A skip, such as a two-sentence change with nothing for the reviewer to
read, is reported with its reason, never silent.

**A check started in the background is waited for, and its report read, before
the run moves on** (#92). An `Agent` call made from a script can come back at
once with `status: "async_launched"` and an `outputFile`. That file stays
empty: measured on 2026-11-19 on Claude Code 2.1.328 (#92), it was still 0
bytes after the agent had finished. The report arrives only in the task
notification naming that agent, as its `<result>`. Any other check whose call returns
before its report is the same case, the decision model's call at a confirm stop
included. Wait for each one's notification, then read
its report from the file the review wrote, through `saved`, never the launch
receipt. The
run does not move past the reviews, to the proving agent, the report, `sweep`
or the result, until every check it started has its report read or is reported
not run. **A check whose report never came back is reported as not run**: the
notification says it failed or was stopped, or the agent ended with no report.
The result names what was waited on and where, and it is never a pass.

## Going back, and stopping

| What happened | Where it goes |
|---|---|
| a red check, or a red the baseline does not produce (1 to 3) | back to `make-it` |
| a slowdown (10) measured against something to compare it with, that this change introduced | back to `make-it` |
| a review's finding of a real defect **this change introduced** | the report, pre-ticked; back to `make-it` where the person's answer keeps it (*One report, one question*). Re-read only if the fix **opened a surface the pass did not walk** — otherwise it is covered by that pass's own claim, and say which of the two it was |
| the same failure surviving three fixes | **a person**, as a design question, not a fourth repair |
| a defect this change **revealed or did not touch** | **not fixed here** unless the person picks it. The report, not pre-ticked, with the measurement |
| a patch standing in for a deeper fix | **not fixed here.** Where it belongs, then a person |

**Fixing somebody else's defect inside this ticket puts it on a budget sized for
this change's own repairs.** Three attempts later the ticket is over, the defect
is half-fixed, and nobody planned either.

## What this does not do

It does not open a branch, write a pull request, or file anything — those are
acts on the outside world and they go through the one door that asks first.

It does not report a pass it did not run. A check skipped for a reason is
reported with the reason; a check skipped silently and a check that does not
exist are the same thing to everyone who reads the result later.
