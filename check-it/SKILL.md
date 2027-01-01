---
name: check-it
requires: [make-it, lens, sweep]
description: "Measure a finished change before anyone calls it done, cheapest check first. Use once a change is written and before it reaches a person."
---

# check-it — measure it before anyone calls it done

`make-it` wrote it. This measures it, and the two are separate on purpose:
**the hand that shaped a thing is the worst judge of whether it is finished.**

Nothing here fixes anything. It measures, attributes, and hands the result on.
No review edits: each is a fresh agent of this skill's that reports. What is
fixed without asking, and what waits for a person, is *One report*'s to say.

## What gets measured, cheapest first

| | What it answers | Call | Code change | Prose change |
|---|---|---|---|---|
| 1 | Did every check actually run, and pass; does a property the project's verify skill proved still hold | — ; the verify skill's own check, run in this session | the project has checks; the verify check where a verify skill covers a file the diff touches | — |
| 2 | Did the files land where the rule said they would | — | the change added or moved a file | the same |
| 3 | Does it work against something real | — | the change compiles or runs | — |
| 4 | Does it re-make what the repository already has, is it simpler, wasteful, rightly general, easy to maintain | the refactoring reviewer, a fresh agent | where there is risk (*Choosing the reviews*) | where the person adds it |
| 5 | Does it do what the issue asked and keep what the repository wrote down; what bugs does it carry; can untrusted input reach it; do its comments keep the comment rule | the reviewer, a fresh agent | always | always |
| 6 | What did it leave out or do differently from its siblings and the prior art | `lens`, a fresh agent given its skill's body | where there is risk (*Choosing the reviews*) | where the person adds it |
| 7 | Will it get slower | `benchmark.md`, when it applies | the change adds state, loops, or I/O | — |
| 8 | Which findings of 4 to 6 hold | the proving agent, a fresh agent | whenever one of those reports holds a finding | the same |
| 9 | Which surfaces now describe it wrongly | `sweep` | always | always |

Rows 4 to 6 and 8 are the reviews, and none of them is asked per change
(*Choosing the reviews*). `sweep` (9) is not a review, since the surfaces a
change leaves wrong are kept in line through it (ADR-0055), and the verify
check is not one either, since it is part of (1). A review the person removed
in words is reported as removed by the person, and any other skip with its
reason; the first is not a skip (ADR-0102).

**The order is cost, then what each step needs.** A red gate makes every
expensive pass below it a waste, so 1 to 3 go first. Then 4 to 7 run at the
same time: they read the same diff and ask different questions, which is not
splitting material but the opposite. The proving agent (8) runs last of the
reviews, since it works on their findings. Then every finding goes into one
report (*One report*), its first group is fixed, and `sweep` (9) runs on the
change as it then stands.

**Nothing writes to the tree while 4 to 8 run**, since the reviews read it as
it stands: a line broken on purpose, to see a check go red, reads to them as
the change. Do that before they start, or in a copy in the run folder. The
script finds a write that happened anyway (`tree changed:`, *Briefing the
fresh agents*).

**What each review cost goes in the result**, one line per review that ran:
the runner and the model it ran on, its wall-clock time and its tokens. Each
runs through this skill's script, which prints its cost line, naming the
runner and the model, and on Claude also the model the CLI says it ran (*A
review on Codex*, *A review on Antigravity*, *A review on Claude*). A review
that fell back says so in its line, with the runner it was meant for. A person
weighs the reviews against these numbers, so a line left out is a call whose
cost nobody can weigh.

**A prose change has no gates to run and no round trip to prove**: it runs 2
where it added or moved a file, its reviews, and 9. A run that reports those as
passed has reported on work it did not do.

**Running the checks (1).** The list is the project's CI workflow, or the gate
list its guidance names where CI gates nothing, plus whatever those do not
reach. Run each one **bare**: no pipe, no `| tail`, no filter, since a
pipeline's exit status is the last command's and a red check reads green
through it. Read every result. **The repository's own property, fuzz and
benchmark lanes are part of the list**, nightly-only ones included: reproduce
them locally, as long as the repository's own workflow runs them.

**The test suite and those lanes run only on the person's yes**, since they
hold the whole machine and several sessions run on it. It is asked once, before
the work: at `thegraph`'s or `thegraph-herdr`'s confirm stop, which reaches
this step on the run sheet or in the worker's brief, and by a direct
`/check-it` before (1). The question names each command and the time the
repository gives for it, or that it gives none. Nothing asks again later; with
no answer on record they do not run. Every pass runs the rest of the list (a typecheck, a lint, a build)
and, in the suite's place, the tests that cover the files the change touched,
named in the result. On a yes they run once, on the tree the change ends
with: in the last recheck where something was fixed, and otherwise right after
the reviews, before any commit. On a no, the result reports them as not run, by
the person's word, with the tests that stood in. Where the suite's runner
cannot be told to run only some tests, nothing stands in for it. A red in that
run goes back to `make-it` as any red does, and the suite runs again after the
fix on the same yes. A fuzz lane
never ends by itself, so it is the kept inputs replayed, or the time the
workflow gives it; what the run adds that the repository does not keep (new
corpus entries, crash artifacts) goes as [`clean-it`'s rules](../clean-it/RULES.md) say.

**Called with `no-test`, or asked in words for no tests, no test runs**: not
the suite, not a lane, not the touched-file tests, and nothing is asked
about them. The rest of the list still runs, and the result reports
every test as not run, by the person's word.

A benchmark has no pass or fail of its own, so it is read through (7). Never move a threshold, narrow a scope or bypass a hook to turn
one green, and report a check not run, with why. A failure that comes back
after a fix goes by *When repairs stop*, below. **Where a verify skill covers a file the diff touches, its
check is on the list**, run without being asked: where the repository has a
`.claude/skills/` or `.agents/skills/` folder, read [verify.md](verify.md), which says how it is
found, run and read.

### Choosing the reviews

**The reviewer (5) runs on every change. The refactoring reviewer (4) and
`lens` (6) join it where a code change carries risk**, which is any one of:

- a bug whose cause is unconfirmed. A cause is confirmed where it was
  reproduced, a failing test shows it, or it was traced to a code path that
  explains every symptom reported;
- a change to a public API or to a boundary between modules;
- code with no test to lean on: no test runs the changed code and would go red
  if it broke;
- a large refactor, a migration, or an architecture change.

The proving agent (8) runs whenever a report holds a finding (ADR-0102, amended
on 2026-12-23). Read the list twice: for the confirm stop, which says which
reviews will run and on which signal, and here on the diff, where a signal the
plan did not show adds the two. The result names the signal, or says that none
applied. The cost is known: `lens` and the refactoring reviewer found defects
the reviewer did not (`docs/research/check-it-review-catalog.md`, 2026-12-15).
The reviewer holds what the spec and rules, bug, security and `comment-it`
reviews held, each as an item it applies where the diff triggers it.

**A person's words come first.** At `thegraph`'s or `thegraph-herdr`'s
confirm stop the person may add or remove a review, in words; no question of
its own is asked about them. What they said reaches this step on the run sheet
or in the worker's brief, and a direct `/check-it` takes it from the request
that started it. A review they removed does not run, whatever the diff shows,
and one they added does.

**Where every report found nothing, the proving agent does not start**, since
it has nothing to reproduce; the result names it as not needed, with the
reports that found nothing, and it is not a skip (ADR-0102, amended on
2026-12-09). **A review the person removed is removed by the person**, the
proving agent included. A removed proving agent leaves the findings of 4 to 6
unreproduced: each goes into the report as *unproven* with what would show
it, and none is fixed unasked.

### Each review's runner and model

**Each review runs on a runner and a model fixed for its role and for the
product calling this skill, whatever model the session runs on** (ADR-0102): a
session on a smaller model would otherwise
hand its reviews that model too. The calling product is the CLI this skill
runs in, Claude Code, Codex or Antigravity, and it picks the column; the runner
is the CLI a review runs in, Claude, Codex or Antigravity, each started by
this skill's script from every product. Each product completes the check with
only its own CLI installed, so by default every row runs on the calling
product's own runner: Claude from Claude Code, Codex from Codex and Antigravity
from Antigravity.

| Review | From Claude Code: runner, model, effort | From Codex: runner, model, effort (proposed) | From Antigravity: runner, model (proposed) |
|---|---|---|---|
| the refactoring reviewer (4) | Claude, Opus, `medium` | Codex, `gpt-6.1-sol`, `medium` | Antigravity, `gemini-4-neon-medium` |
| the reviewer (5) | Claude, Opus, `high` | Codex, `gpt-6.1-sol`, `high` | Antigravity, `gemini-4-neon-high` |
| `lens` (6) | Claude, Opus, `high` | Codex, `gpt-6.1-sol`, `high` | Antigravity, `gemini-4-neon-high` |
| the proving agent (8) | Claude, Opus, `medium` | Codex, `gpt-6.1-sol`, `medium` | Antigravity, `gemini-4-neon-medium` |

**The script holds this table** as `ROWS` in
[scripts/runners.mjs](scripts/runners.mjs), and `check-it.mjs rows --caller
<product>` prints a column of it; `review` and `run` take a review's row from
it where the call names no runner and model.

**The Codex column is a proposal, to be confirmed** from the real Codex runs:
each model is one `codex debug models` listed on 2026-11-28
(codex-cli 0.172.0) with that effort among its levels, every row on
`gpt-6.1-sol`, and each effort the Claude Code column's.

**The Antigravity column is a proposal too, to be confirmed** from the real
Antigravity runs, since `agy` is not installed where it was written.
Each slug is one in the `agy models` listing Antigravity's headless-mode
documentation prints (read 2026-11-29): every row on Gemini 4 Neon, the
model that documentation lists first and its models page calls the default for
new conversations, each at the Claude Code column's effort. An `agy` slug carries its effort
(`gemini-4-neon-high`), so these rows name none apart from it. Gemini 4 Neon
is on Google AI Pro and Ultra only; on another plan the listing does not name
it, and those rows are refused until the person changes them.

**A Claude row is a model alias and an effort**, such as `model: "opus"`,
passed to `claude -p` by the script from every product. `lens`'s
frontmatter also names a model, for a caller that runs it with `Skill`; here
the row sets it.

**A row may name another product's runner**: none does by default, and any row
changes to another product's runner where the person asks. **A review on
another product's runner falls back to the calling product** when it cannot run
there for any reason, unasked: the runner is missing, its listing no longer
holds the row's model, it is out of usage or its run fails. **Never put to the
person which model takes its place**, and never drop the review for it: the
fallback is the answer, and the result names it as fallen back, with what the
script said. It runs on the review's own row in the calling product's column,
through the script. A review on the calling product's own runner has nothing to
fall back to, so a failed run is reported as not run, never as passed.

**Only a pairing a real run has verified is used.** A
pairing is a calling product and another product's runner; of the six, only
Claude Code calling Codex is verified, and the
script holds that list (`VERIFIED` in [scripts/runners.mjs](scripts/runners.mjs)).
Any other pairing is announced as unsupported before anything starts, by the
confirm stop when it shows the table and by the script, which refuses it with
exit 1 and starts nothing; that review then runs on the calling product, its
row's model in that product's column, and the result says it ran there because
the other runner is unsupported. A verification run starts an unverified
pairing with `--unverified`; nothing else passes it. From Claude Code, the
proving agent runs only on Claude, even where the person changes its row: from Claude Code,
Claude is always there, and the person chose to keep it on it. The verify
check has no row: it is part of (1), runs the project's own command in this
session, and its reading follows that project's skill.

`thegraph` and `thegraph-herdr` show this table at their confirm stop, before
the reading question. A direct `/check-it` shows it as lines before its
reviews start, asking nothing, and again in its
result. **A row changes only where the person asks**, its runner as its model:
at a confirm stop in
the same words that remove a review, and in a direct run where the request that
started it says so. The changed row reaches this step the way those words do. A
changed row takes effect for that run, given to `review` as `--row
<review>=<runner>:<model>[:<effort>]`. A Codex model and effort
are what `codex debug models` lists for that model, an Antigravity model
one `agy models` lists, with no effort apart from its slug, and a Claude model
one of the aliases `opus`, `sonnet`, `haiku` and `fable`, with an effort `claude --effort`
takes (`low`, `medium`, `high`, `xhigh`, `max`): any other
on another product's runner falls back as above, and on the calling product's
own is refused before it starts, with no other in its place, so that review is
not run. A change that cannot apply is reported as not applied, with the reason. A row changed to a pairing that is
not verified (above) is shown at the confirm stop as unsupported, with the
calling product's runner it will run on instead.

### A review on Codex

**Read [codex.md](codex.md) where a review's row names Codex as its runner**,
which from Codex is every row: how that review is started, held, reported and
costed, when it falls back to the calling product, and what a Codex caller
does where this file says `Skill`.

### A review on Antigravity

**Read [antigravity.md](antigravity.md) where a review's row names Antigravity
as its runner**, which from Antigravity is every row: how that review is
started, held by its deny hook, reported and costed, and what an Antigravity
caller does where this file says `Skill`.

### A review on Claude

**Read [claude-runner.md](claude-runner.md) where a review's row names Claude
as its runner**, which from Claude Code is every row: how that review is
started as `claude -p`, what its tools are cut to, how its hook holds it, and
how it is reported, costed and fallen back from.

### Each review's own brief

Each review is one fresh agent (*Briefing the fresh agents*), and its own part
of the brief is a file beside this one, which the script puts in its prompt
whole. None of them edits.

- the refactoring reviewer (4): [reviewers/refactoring.md](reviewers/refactoring.md)
- the reviewer (5): [reviewers/reviewer.md](reviewers/reviewer.md)
- `lens` (6): its skill's body, then [reviewers/lens.md](reviewers/lens.md)
  as its argument
- the proving agent (8): [reviewers/proving.md](reviewers/proving.md), then
  *Whose is it* whole and every finding of 4 to 6, each returned passed,
  dropped or unproven.

### One report

**After the proving agent (8), every finding goes into one numbered report**:
those of the refactoring reviewer (4), the reviewer (5) and `lens` (6). Save it as
`findings` (*Save each report*), and write its path on the run sheet; a `thegraph-herdr` worker, whose run sheet does
not exist, gives it with the rest of its report file's `## Result`, at the end. The
numbers run once through the whole report, **one number for one defect**: where
several reviews found the same one, its line names each, and it goes in the
highest group any of them reaches, as `ask-it` counts several sightings of one
gap as one item. The groups are four:

1. **To fix**: reproduced here and introduced by this change. A
   finding of 4 to 6 the proving agent passed as introduced by this change
   and asking for no decision; a refactoring proposal (4) asks for none only
   where the change **re-made something that already existed** (a duplicated
   copy of existing code, or a rule written a second time in a second place)
   and its fix changes no behaviour. A finding whose fix edits a file outside
   the diff is not here but in group 2. **This group is fixed without asking**.
2. **Passed, for a person**: reproduced, but this change did not introduce it,
   its fix edits a file outside the diff, or it asks for a decision. Every refactoring proposal group 1 does not take is here.
   **A proposal the repository's refactoring standard
   (`docs/agents/refactoring.md`) settles against is never fixed unasked and
   never hidden**: it is here, marked *against the standard, line N*, as a
   recommendation the person can take, and can change the standard over. Going
   against the standard is a decision, so the run's agreement files it and does
   not fix it.
3. **Unproven**: with what would show it.
4. **Dropped**: each with its ground, as `ask-it` treats a drop: the proving
   agent's drops with why, and the reviewer's *already decided* with the
   record.

**The report opens with a line `Findings: <n>`**, and each finding's line starts
with its number and a full stop (`3. `), 1 to n; no other line in it starts so,
since a script counts them. Each line gives its number, the review it came from and the
finding's number there (`reviewer 2, lens 1`), the file and line, the
finding in one sentence, its evidence (the command and what it printed, or the
quoted source), and, for groups 1 and 2, whether this change introduced it and
how that was measured.

**In a run that keeps a record** (`thegraph`'s *The run's page*), give the
report's findings to it now, before anything is fixed: group 1 as `fixed`,
groups 2 and 3 as `open`, group 4 as `dropped`.

**Then group 1 is fixed**, through `make-it`, called again with `Skill` (from
Codex or Antigravity, as [codex.md](codex.md) and [antigravity.md](antigravity.md)
say), and `check-it` is called again the same way for 1 to 3 only, the test suite
and the lanes running only where this recheck is the last (*Running the checks
(1)*): a review runs again only where a fix opened a surface it did not walk
(*Going back, and stopping*). The two calls are what the thegraph-panel mod reads
as the fix and the recheck. The result lists each fix with its finding's number.

**The rest waits for the end, and stops nothing.** Groups 2 and 3 are carried to
`ask-it` with their numbers, evidence and the report's path. It fixes or files
those the run's agreement covers, as its *Under the run's agreement* says, and puts
the others to the person as one list; a direct `/check-it`, which no `ask-it`
follows, puts that list itself, as `ask-it`'s *What `check-it` left unfixed* says, once group 1
is fixed and before the suite and `sweep`, and a fix picked there joins the
uncommitted change. An unproven
finding is carried with what would show it:

- *N runs on model X, estimated cost* in tokens, where only model runs can;
- *measure with X*, where a stand-in on the `stand-ins` line reaches it (the run
  sheet's, or in a `thegraph-herdr` worker its brief's), a stand-in
  [code.md](code.md)'s *Proving it works* sends here included;
- *drive the screen, about N minutes*, where only the running app shows it and
  this session has a tool that sees and clicks a screen: with what it would open
  and do, and whether it takes the person's screen and mouse meanwhile.

A drop is recorded in the report with its ground, and is not carried. A report
with no finding says so in the result.

**One question about the reviews can still stop here: one that printed
`tree changed:`.** Ask,
before anything is fixed, whether to run it again, naming the review, the files,
what wrote them where this session knows, and what the review cost. On a yes,
`review` runs again with those reviews and the report is made anew; on a no, or
no answer, its findings stand and the result names it as run on a tree that
changed. In a `thegraph-herdr` worker the question goes through the conductor;
anywhere else it is asked directly, as `thegraph`'s *What holds everywhere* says. In an
auto run nobody is asked, here or where repairs stop (*When repairs stop*):
[`thegraph`'s auto.md](../thegraph/auto.md) says what the run does.

### Where the files landed

`make-it` wrote the home for every new or moved file down as **concrete paths**, under
`## New files` in the run sheet, in a `thegraph-herdr` worker's report file, or in the
chat where there is neither, read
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

**Read [code.md](code.md) where the change compiles or runs, or where the
reviewer (5) reported a finding on a comment**: it holds cost (7), comments
and proving it works.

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
asking which layer is upstream. **Then carry it to a person**, in
group 2: do not fix it here, and do not quietly file it. Patching may well be the right
call; what matters is that somebody decided it rather than an invisible
conditional deciding it for them.

**Some defensive code is legitimately the consumer's own job** — validating input
you are right not to trust. That does not answer *"if X behaved correctly"*, so it
does not fire. Anything genuinely ambiguous goes out as a question, not a verdict.

## Briefing the fresh agents

**Every review runs in a fresh agent** that never saw this session (ADR-0091,
ADR-0095, ADR-0102), 4 to 6 and 8. That is the point: the hand that shaped the change is the worst judge of
it. So the brief is all it gets: the prompt of a new process this skill's
script starts on its row's runner, model and effort, from every product (*A
review on Codex*, *A review on Antigravity*, *A review on Claude*; ADR-0102).
**No review starts a model run**, and none
writes to a tracker: each runner's hook holds it to both, deciding a
shell call with [scripts/model-run-check.mjs](scripts/model-run-check.mjs).
What it refuses, how it runs and what it cannot catch are in
[review-hook.md](review-hook.md), read where a refusal or a hook failure needs
explaining, or before the rules change. **A review whose shell calls were
refused because the hook could not run** still writes a report that reads as a
full one, so its report says so (*How you work* in
[reviewers/brief.md](reviewers/brief.md)), and the result names each review
whose report says so as run without a shell: its findings that needed a probe
are unproven, and it is never a full pass.

**The reviews start with one command**, run in the repository,
`<check-it>` being this skill's folder:

```
node <check-it>/scripts/check-it.mjs review <review> ... --caller <product> --issue <issue> [--issue-file <issue file>] --run-folder <run folder> --ledger <ledger> [--sheet <run sheet> [--child <child>]] [--row <review>=<runner>:<model>[:<effort>] ...] [--without-proving]
```

- `<review> ...` is each of 4 to 6 that *Choosing the reviews* calls for:
  `reviewer`, and `refactoring` and `lens` where they join it. The proving agent is not named:
  `review` starts it itself.
- `<product>` is the product running this skill: `claude`, `codex` or
  `antigravity`.
- `--row` is a row the person changed (*Each review's runner and model*).
- `--without-proving` is given where the person removed the proving agent in
  words (*Choosing the reviews*); it prints `proving: not run, removed by the
  person`.
- `<issue file>` is the issue's body and its decision comments as the caller
  read them from the tracker, written to the path `name issue --sheet <run
  sheet>` prints (`thegraph` writes it at its confirm stop, with `--child` in
  a cluster). The script puts it at the end of every review's prompt, and the
  brief says it is there, so every review judges against the text the caller
  confirmed, whether or not it can reach the tracker. Pass it wherever
  it exists; without it the brief tells the review to read the tracker.
- `--sheet`, and `--child` in a cluster, are the ones *Save each report*
  gives `name`: each report is saved where `name <review>` puts it, in the
  run folder where no run sheet is given.
- `<issue>` is the issue's reference, or the request where there is none; the
  run folder and the ledger are [`clean-it`'s](../clean-it/RULES.md), the run
  folder made before the first call (a direct `/check-it` makes its own).

It starts every review named at once, each as `run` starts it (below), on its
row, and each review that falls back starts again as soon as it fails, not
once the others end. A row on a pairing no real run has verified, or one that
puts a review the calling product keeps on its own on another product, runs
on the calling product's own row from the start. A review whose runner is
another product's and failed, does not list the row's model or effort, or is
out of usage (exit 4 or 3) runs again on the
calling product's own row; both are printed as `fell back: <review> from
<runner>: <what the script said>`. A review whose call the script refused
(exit 1, a model or effort the calling product's own runner does not list among
them), or that
failed on the calling product's own runner, is printed as `not run: <review>:
<what the script said>`, and nothing runs in its place. Where such a review left
a report that did not read the whole change and may hold a finding, its path
follows as `partial: <review> <path>`: its findings go to the proving
agent and into the report like any other, each marked as from a review that
read only part, and the review still counts as not run. Where the second run
read everything, only its report is used. Then it reads each
report's `Findings:` line and starts the proving agent on the reports that
hold a finding, a report without the line counted as holding one, or prints `proving: not needed, no finding to reproduce in
<reports>`. It prints each report's path as `report: <review> <path>`, and
each cost line.

**`tree changed: <review>: <files>` says those files were written while that
review ran**, put back since or not, so it may have read them in between. It
covers what git tracks and the change's untracked files, less what a run
alongside claimed, and not a submodule's own files. Its report and findings are kept, and the
result names it as run on a tree that changed, with the files, never as a full
pass. Nothing starts again by itself: *One report* asks.

**A run that fails once started keeps its brief and its
output** in `<run folder>/failed/<review>.<16 hex digits>/`, as `prompt.md`
and `output.txt`, with `report.part` where the runner wrote a report the
script did not save, and its message names that folder, so a person can read
why. Its line in the ledger says it goes at the run's end, the person asked
first, as [`clean-it`'s rules](../clean-it/RULES.md) say.

**One review on its own, and `lens` on `thegraph`'s open-decision route**
run with `run`, as each runner's file says, on the
review's row where the call names no `--runner` and `--model`:

```
node <check-it>/scripts/check-it.mjs run <review> --caller <product> --issue <issue> [--issue-file <issue file>] --run-folder <run folder> --ledger <ledger> [--findings <report> ...] [--change <file>] [--sheet <run sheet> [--child <child>]]
```

`<review>` is one of the names the script's usage lists (run it with no
command). `proving` takes `--findings <report>`
for each report it proves. `lens` takes `--change <file>` only on the
open-decision route, where it holds the issue and the options, read in place
of the diff, since nothing is written yet.

**The prompt is a file the script writes**, `<run folder>/check-it.<review>.<16
hex digits>.prompt.md`, a new one each run, whose text it hands the runner's
CLI on stdin (ADR-0102). `prompt <review>`, with
the options of `run` that shape the prompt (`--issue`, `--issue-file`,
`--run-folder`, `--ledger`, `--findings`, `--change`), writes that file and prints its path without starting anything,
for reading what a review is given. Nothing of it is re-typed: re-typing a
prompt is how a review got a wrong skill folder and a condensed method.

**The file's last line is its end line**, `End of this brief:
check-it.<review>.<16 hex digits>`, the value drawn fresh for each file, so two
files never end alike and no reviewer can write the line without reading to
the end. The brief asks every report to quote it among its opening lines.
**A report that does not quote its
prompt's end line is a review that did not read its brief**: `run` saves no
report without the line and exits 4, as a run that did not finish, and the
review falls back as that run would, or is reported as not run, never as a
pass. **So is a review that did not read the whole change**: each report
but the proving agent's says `Unread: none`, or names what of the change or the
guidance files it could not read, and `run` exits 4 on a report that names
anything or has no such line. The line is the review's own word: a cut it did
not notice is not caught.

The prompt is [reviewers/brief.md](reviewers/brief.md) filled in, the change
named as `git diff HEAD` plus every untracked file not left out (below), each
file listed (`range --run-folder <run folder>` prints the list; with `--paths`
it prints only the change's paths, one per line, for reading, and stops on an
empty change and on a path the shell's word splitting or a git pathspec would
not pass whole, naming it. `commit --run-folder <run folder> -F <message file>`
commits those same paths and no other, or, with paths given after it, only
those, and stops on one that is not in the change. While `thegraph-herdr` has
a worker under way with that run folder, whose unfinished files are in the same
change, it stops unless it is given paths or `--all`, which says the whole
change is meant. It adds the untracked ones and commits
them all, the paths handed to git on its standard input, NUL-separated, with
literal pathspecs, so any name goes through, no command-line limit stops a large
change, and what else is staged stays staged and out of the commit;
it prints the commit's hash and then each path it committed, one per line, the
paths `release` (below) takes. A message file that is one of the change's
paths stops it before anything is staged, since it would be committed; on an
empty change or a git failure it makes no commit, leaves the untracked files
untracked and says why. `thegraph` holds when a commit is made), then the
review's own part (*Each review's own brief*), each file's title kept and the paragraph after it, for its maintainers, left out.
`lens`'s carries its skill's folder as an absolute path, since a body's links
do not resolve from the agent's own folder.

**A file that was untracked or modified before the run began is not the
change's.** `node <check-it>/scripts/check-it.mjs record --run-folder <run folder>`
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

**A run in the same tree as another reads only its own files.**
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

**Never start `lens` through `Skill`.** Its method is in the
prompt, so nothing is handed on and nothing can arrive empty. An agent
told to call `Skill` often hands it no brief, and the review then does nothing
(measured, `docs/research/check-it-subagent-models.md` Part A). **A reply saying the brief was
empty or missing is that check not run**, and it is reported as not run, with
that reply as the reason. It is never a pass, and a pass done by some other
agent in its place is not that check either.

**Save each report** at the path
`node <check-it>/scripts/check-it.mjs name <name> --sheet <run sheet>` prints,
or with `--run-folder <run folder>` in place of `--sheet` where there is no
run sheet, so a compaction does not lose it. The names are the script's, its
usage the one list: the review's, `verify` for the verify check of (1),
`findings` for the gathered report, and on `thegraph`'s open-decision route
`change` for the options `lens` reads. In
`thegraph-herdr` the run sheet is the per-issue one; in a `thegraph` cluster
the name takes `--child <child>`, the child's issue number as its `## Children`
line names it, or its issue file's name. **The script saves each review's report there**, from the run's own output; the caller writes none of
it, since three runs whose caller saved a review's report kept it condensed,
citations kept, not verbatim. The caller writes `verify`, `findings`, `change` and
`issue` itself. **A finding is a candidate until the proving agent reproduced
it**: one it passed goes in on the evidence its reproduction printed, and is
not run again here, since that run shows the same output a second time. An
*unproven* finding is carried to a person with what would
show it. A skip, such as a two-sentence change with nothing for the reviewer to
read, is reported with its reason, never silent.

**`review` is started in the background and waited for, and what it printed
read, before the run moves on.** Its reviews run for minutes, past a
shell call's time limit, so from Claude Code it is one of two calls, by the
tool the session has:

- with `Bash`, a call with `run_in_background` and `timeout: 7200000`, read
  once its completion notification has come;
- with `REPL` (Code Mode), whose `Bash` refuses `run_in_background`, a script
  that awaits `$(<the command>, 7200000)` and returns its output, which waits
  until `review` has ended.

The time is given either way: a session that runs unattended stops a background
command that has none at 30 minutes, or at 10 under `claude -p` with its prompt
given as text (Claude Code's tools reference, *Time limit for background
commands*), and `review` can take up
to 60 minutes, since each runner is stopped at 30 and the proving agent runs
after the reviews, or up to 90 where a row the person changed to another
product's runner falls back first. Another
product waits on it as its shell allows. Where `review` was started wrong, stop
its task and start it again: stopping the task ends the processes under it too
(measured on Windows, from both tools), so none is looked for or killed by hand. The run does not move past the
reviews, to the report, `sweep` or the result, until `review` has ended. **A
review it printed as `not run:`, or one named with no `report:` line, is
reported as not run**, with what the script said, and it is never a pass.

## Going back, and stopping

| What happened | Where it goes |
|---|---|
| a red check, or a red the baseline does not produce (1 to 3) | back to `make-it` |
| a slowdown (7) measured against something to compare it with, that this change introduced | back to `make-it` |
| a review's finding of a real defect **this change introduced** | the report's group 1; back to `make-it` without asking, unless its fix edits a file outside the diff (*One report*). Re-read only if the fix **opened a surface the pass did not walk** — otherwise it is covered by that pass's own claim, and say which of the two it was |
| the same failure again after a fix | *When repairs stop*, below |
| a defect this change **revealed or did not touch** | **not fixed here.** The report's group 2, with the measurement |
| a patch standing in for a deeper fix | **not fixed here.** Where it belongs, then a person |

**Fixing somebody else's defect inside this ticket puts it on a budget sized for
this change's own repairs.** Three attempts later the ticket is over, the defect
is half-fixed, and nobody planned either.

### When repairs stop

**Repairs of one failure stop when it survives the third fix, or sooner, where
nothing new can be learnt about its cause.** They then go to **a person**, as a
design question, not another repair; in an auto run,
[`thegraph`'s auto.md](../thegraph/auto.md) says what happens instead.

**Before a second or third fix for the same failure, write down what is now known
about its cause that was not known at the last fix, and what that rests on**: a
measurement, a log line, a passage of the code or a document. That the last fix
did not work is not enough by itself. Where there is nothing new, look for it
before changing anything. Where looking finds nothing either, repairs stop there.

**Keep a line for each fix as it is made, the first included: what it changed and
what it was based on.** The lines go on the run sheet under `check-it`, in a
`thegraph-herdr` worker's report file under `## Fixes`, and in the chat where
there is neither. The result gives them for every failure that needed a second
fix or where repairs stopped, with what was looked at last where looking found
nothing, so that the next attempt does not repeat a fix.

## What this does not do

It does not open a branch, write a pull request, or file anything — those are
acts on the outside world and they go through the one door that asks first.

It does not report a pass it did not run. A check skipped for a reason is
reported with the reason; a check skipped silently and a check that does not
exist are the same thing to everyone who reads the result later.
