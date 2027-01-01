# ADR-0098 — `thegraph-herdr` runs one worker terminal per issue

> **Out of date on its models (#79, 2026-11-21).** Since #85 (`9f9f1ae`) a
> person picks every model at the confirm stop, the route no longer does; the
> conductor names the model the run warrants and asks the person to switch when
> it runs below that or below a worker; Mythos 5.2 is offered on a cyber refusal.
> The live rule is `thegraph-herdr/SKILL.md`, *Who picks a model*.

> **Amended by [ADR-0109](0109-a-settled-question-is-not-asked-again.md).** The workers'
> permission mode is no longer asked: it approves everything unless `non-skip` is typed.
> The conductor no longer names a model the run warrants or asks the person to switch,
> and may run below a worker.

> **Amended by [ADR-0099](0099-a-mod-reads-another-mods-state.md).** `thegraph-panel`
> now follows this skill's runs too, conductor and worker, as a chip on `path-band`'s
> line; the Consequences line saying it does not is superseded.

> **Amended by [ADR-0102](0102-check-it-reviews-are-a-catalog-chosen-per-change.md).**
> The confirm stop also asks, for each prose or code issue, which offered reviews
> `check-it` runs, and the worker's brief carries the answer.

> **Amended by [ADR-0102](0102-check-it-reviews-are-a-catalog-chosen-per-change.md),
> for #86.** `check-it`'s reviews no longer inherit the worker's model.
> Each runs on a model fixed for its role, shown at the confirm stop beside the
> offered reviews, and the brief carries any row the person changed. So
> *"`check-it`'s reviewer and `lens` inherit the worker's model, so a code worker
> stays on Opus 5.5"* no longer holds, and neither does the Sonnet 5.5 code row's
> rejection ground *"the reviewer would inherit Sonnet"*. The row is not reopened
> by this.

> **Amended by [ADR-0102](0102-check-it-reviews-are-a-catalog-chosen-per-change.md),
> for #95.** The confirm stop asks every review `check-it` would run, the
> default ones too, in a call of its own after the reading, the models, the
> permission mode and the placement, and the worker's brief carries the reviews
> chosen and dropped.

> **Amended by [ADR-0102](0102-check-it-reviews-are-a-catalog-chosen-per-change.md),
> for #97.** The `done` check does not send a worker back for a file its report
> lists as kept by `/simplify` outside the change, once the saved `/simplify`
> report bears it out; such a list reaches `ask-it` with the carried items.

> **Amended by [ADR-0102](0102-check-it-reviews-are-a-catalog-chosen-per-change.md),
> for #105.** No review edits any more, so the `done` check's exemption for files
> kept by `/simplify` is gone. `check-it`'s one question on its gathered report
> reaches the person through the conductor, and the brief's reviews line names
> the new reviewers. The verify check is part of `check-it`'s check (1), so the
> confirm stop no longer asks it.

> **Amended by [ADR-0102](0102-check-it-reviews-are-a-catalog-chosen-per-change.md),
> for #112.** The confirm stop no longer asks the reviews in a call of their own:
> `check-it`'s decision model, a Haiku 5.5 agent, picks them per issue from the
> planned change, and its pick is one line in the reading question that the person
> changes in words. The worker's brief carries that pick, and the worker's
> `check-it` adds without asking a review its diff gives cause for.
> Since 2026-12-09 (ADR-0102) there is no pick at the confirm stop: the
> worker's `check-it` picks once, on its diff, and the brief carries only the
> reviews the person added or removed in words. Since 2026-12-15 (ADR-0102)
> nothing picks: the worker's `check-it` runs every review, and the brief
> carries only the reviews the person removed. Since 2026-12-23 (ADR-0102, #241)
> it runs all of them only where the change carries risk, the brief carries the
> reviews added or removed and the test suite agreed to, and its findings no
> longer stop the worker with a question.

> **Amended by [ADR-0102](0102-check-it-reviews-are-a-catalog-chosen-per-change.md),
> for #102.** The default reviews asked at the confirm stop include `check-it`'s
> verify review where a verify skill in the repository covers a file the change
> will touch, and the worker's brief carries it kept or dropped.

> **Amended by [ADR-0106](0106-the-confirm-stop-takes-the-run-agreement.md).** The confirm
> stop also takes the run's agreement, one question on push and close, leftover
> findings and outside machines. The worker's brief carries the machines.

> **Amended by [ADR-0108](0108-an-auto-run-asks-only-at-its-start-and-end.md).** In a run started with `auto`,
> a worker settles its own questions, and a stuck one gets one more attempt at most,
> on the same model at effort `high`, as agreed at the confirm stop.

> **Amended on 2026-11-17.** A worker no longer copies the conductor's permission
> flag. The confirm stop asks the person once for the run's worker permission mode:
> approve everything, auto mode, or ask each time. The maintainer chose this. The
> copy read `foreground.argv` from `hc get`, and on 2026-11-16 that answered the
> Herdr tab's PowerShell, not the conductor's `claude --dangerously-skip-permissions`.
> So that run's workers started with no flag.

> **Amended on 2026-11-18.** The confirm stop also asks, every run, where the run's
> workers show: a new tab, as before, or a split right of or below the conductor's
> pane. The maintainer chose to be asked every run, and to fix one placement later
> if one wins out in use. A split starts the worker with no label, so hidden, then
> gives it a pane with `herdr-app do pane.focus` on the conductor and
> `terminal.keep --place right` or `down`, since `terminal.keep` places beside the
> focused pane and takes no pane argument. Checked on 2026-11-18 on Windows, `hc`
> 0.1.21, `herdr-app` 0.1.16, with a shell in place of `claude`: both placements
> put the terminal in the focused pane's tab, by `herdr-app ls`, the right one also
> seen in a screenshot; the down one landed while the window, captured after,
> showed another space. `hc kill` closed the split pane and left its neighbour
> live. `terminal.keep` on a terminal that already has a pane returns that pane
> and does not move it. Herdr has no command that opens a separate window
> (`window.*` is close, minimize and maximize), so none is offered.

> **Amended again on 2026-11-18.** The conductor no longer holds its session in
> `hc wait --children any` while a worker runs: it ends its turn, so the person can
> talk to it meanwhile, and acts on what `hc` types into the session. The
> maintainer chose this for that reason. Measured that day on Windows, `hc`
> 0.1.21, Claude Code 2.1.327, from an idle Claude conductor with a hidden child:
> a shell child's exit arrived as `<hc>… exited (exit 0)`; a Haiku worker's
> question tool call arrived as `<hc>… is blocked (question)`; its `hc send`
> arrived as `<hc from="…">` with the text. Its turn ending without a report
> sent nothing in over four minutes, with `notify: true`. So at the start of every
> turn the conductor runs `hc get` on each live worker of the run, and a worker
> whose `status.state` is `done` with no report since it was last sent something
> has ended a turn without one. A silent turn end is therefore found when the
> conductor next wakes, by a note, a report or the person, not at once; the
> worker shows in the person's window meanwhile. The startup dialog at `turn` 0,
> found before by a wait's `timeout`, is found by the same check.
>
> Later the same day, the maintainer's call: the per-turn `hc get` for a silent
> turn end was replaced by a Stop hook. Each worker starts with `--settings` naming
> the run's `.stop-hook.json`, whose Stop hook runs `hc send <conductor> 'turn
> ended'`, so a turn end wakes the conductor at once instead of at its next turn.
> Measured that day, same versions: a hidden Haiku worker with that hook sent
> `<hc from="…">… turn ended</hc>` to the idle conductor at the end of each of two
> turns. The per-turn `hc get` remains only for a worker still at `turn` 0, since a
> startup dialog begins no turn. Not measured: whether the hook also fires after a
> turn that sent a report, which the conductor reads as no news either way.
>
> **Amended on 2026-11-19.** Where workers show is no longer asked: every worker
> runs without a pane, as the split's first step already started it, and the
> `pane.focus` and `terminal.keep` steps are gone. The maintainer chose this after
> a run's `terminal.keep` left one worker without its pane. Measured that day on
> Windows, `hc` 0.1.21, `herdr-app` 0.1.16: `herdr-app ls` listed
> that worker (`tg-2e876c6d-2791c`) only in its conductor's `sub_agents`, with no
> pane, and `hc read` showed it 32 minutes into `check-it`, working. The person
> sees a worker with `herdr-app do terminal.peek --terminal <address>`, which
> `herdr-app commands` describes as a peek over the tab with keep-as-tab and
> close controls, so "no command opens a separate window" above no longer bounds
> what is offered. Not measured: whether Herdr's own "agent needs you" notification
> fires for a worker without a pane, and where Esc goes while a worker is peeked.
>
> **Amended on 2026-12-23 (#241).** Repeated mechanical edits are proposed on Opus
> `low`, not Sonnet `medium`; every other issue stays at `medium` or above. The
> maintainer chose this. claude.dev's "What a task costs on Opus 5.5" says to keep
> Opus and set `low` for a mechanical edit across many files. A small issue alone
> does not get `low`: "Spending your effort" keeps it for work a person is
> watching, and a worker runs unwatched. Not measured: whether a worker at `low`
> follows `make-it` and `check-it` whole. One that skips a step reopens this.
>
> **Amended on 2026-12-22.** A Claude Code worker's turn that ends while its own
> `check-it.mjs review` runs in the background no longer wakes the conductor
> (#216). The `Stop` hook's input lists the session's background tasks, each shell
> task with its command. Any other background task still wakes it, since one that
> never ends, such as a dev server, would hide a worker that stopped. Measured
> that day on Windows, Claude Code 2.1.354, with a Code Mode worker and a stand-in
> for `review`: nothing was sent at the turn that waited, one `turn ended` at the
> turn after it. A Codex worker is as before.

> **Amended on 2026-12-23 (#202).** Every conductor, not only a Codex one, reads
> each live worker's report file and runs `hc get` on it before ending a turn.
> The Stop hook and a worker's `hc send` both type into the conductor, and `hc`
> refuses that while the conductor shows a question: a `done` was refused every
> 30 s for 30 minutes on 2026-12-08 and lost. The report is saved before it is
> sent, so a look after the question closes finds it, and a refused worker ends
> its turn instead of sending again. `hc` holding the message was not chosen,
> since `hc` is outside this repository (0.1.23's `send` has no option for it).

**Status:** proposed.

`thegraph-herdr` is a separate, user-invoked skill for runs inside Herdr. The
session the person talks to is the **conductor**: it runs `read-it`, the one
confirm stop, the run sheet and `ask-it`. Each issue goes to one **worker**, an
interactive agent in its own `hc` terminal, which runs `make-it` and `check-it`,
commits locally and reports back. Workers run one at a time.

## The call, and whose it was

The maintainer's:

- **A separate skill.** `thegraph` is left as it is, as `thegraph-codex` is a
  separate skill. ADR-0088 rejected a separate orchestrator on two grounds: a skill
  cannot invoke the user-invoked `thegraph`, and copying its order is a second copy
  of the method. This skill does not invoke `thegraph`. It writes a short order of
  its own, and reads `thegraph`'s signals, rules and habits from its `SKILL.md` at
  run time.
- **One worker per issue**, not per step. It was recommended because `check-it`
  already reviews in fresh agents (ADR-0091, ADR-0095), and a failed check is fixed
  in the session that wrote the change.

Derived:

- **It calls the four steps directly.** They are model-invoked; `thegraph` is not.
  So no worker needs `/thegraph`, and no per-issue confirm stop or `ask-it` returns.
- **Workers run in sequence**, on one working tree. A later issue is written on the
  earlier one's local commit (ADR-0088), so parallel workers would need worktrees
  and a merge step.
- **Only the conductor talks to the person and writes the run sheet**, so there is
  one list of carried items and one writer.
- **A worker is started without `--outlive-parent`**, since it would otherwise
  have nowhere to put a question. `hc` ends it when the parent's *program* ends.
  In a Herdr tab that program is the shell (`hc get` on the conductor showed
  `argv: ["/bin/zsh", "-l"]` with `claude` in `foreground`, 2026-11-11), so a
  worker can outlive the conductor's Claude session. A continued run therefore
  looks for its live workers by name prefix before anything else.

## Hardened on 2026-11-11

An adversarial read of the skill against the steps it calls and `hc --skill`
(hc 0.1.20) found these, now in the skill:

- **A worker runs with the conductor's permission flag**, the maintainer's call.
  Started with none, as before, it stops at every edit and command where user
  settings set no mode and allow nothing, which they did on this machine, and the
  person relays each approval. The 2026-11-10 test ran in auto mode and hid this.
- **The tree is checked before every worker and on continuing.** A worker closed
  after `stuck`, `error` or the conductor's end leaves its uncommitted edits, which
  the next worker's review (`git diff HEAD` plus untracked files) and commit would
  take in. The person decides: set aside with `git stash`, hand over, or stop.
- **A `done` report is checked against the commit and the tree before the worker
  is closed**, and a mismatch goes back to the same worker.
- **A turn that ends without a report is handled**, since `hc wait --children any`
  returns on any turn end, not only on a message. Since the second amendment of
  2026-11-18, by the workers' Stop hook instead.
- **Names carry the run id** (`tg-<run id>-<slug>`): `hc` names are unique among
  every live terminal and take only `a-z 0-9 - _`, which an issue file's name or a
  second run on the same number would break.
- **Each worker gets its own run-sheet name** for the skills it calls, since
  `check-it` saves `<run sheet>.review.md` and `.lens.md` and a second worker
  overwrote the first.
- **Carried items are written as they arise**, in the report's `## Carried`, as
  `thegraph` requires of the run sheet, so a compaction in a long worker does not
  lose them. Answers the person gives mid-worker go on the sheet under `## Answers`.
- **A worker's measurements are reproduced or marked as reported** before
  `ask-it`, which counts a subagent's probe as unmeasured until reproduced.
- **The brief names thegraph's path and the closing line**, which it had taken
  from the repo path and from a tracker doc that has no commit rule.
- **Waits run under the shell tool's limit.** Amended on 2026-11-17, the
  maintainer's call: the wait is `--timeout 590` under a 600000 ms shell timeout,
  the shell tool's maximum, and ten silent check-ins are no longer read and told to
  the person. `hc wait --children any` already ends on every turn end, block,
  error, exit and message, and the worker runs in the person's window, so the
  screen read only watched a worker that had nothing to report. The first form was
  `--timeout 100`, under the shell tool's 120000 ms default, with that screen read
  after ten check-ins. Superseded by the second amendment of 2026-11-18: no wait
  holds the session.
- **A continued run after `ask-it`'s *needed, now*** gets a confirm with a model
  proposal per new issue, and the sheet is deleted only after the last `ask-it`.
- **Launch recovery puts the trust prompt to the person** instead of following the
  manual's `hc keys … down enter`.
- **More than four children's models** go to the person in several question calls,
  the tool's limit.

**The signals for `high` were defined**, the maintainer's call on 2026-11-11, after
the first runs: three of six model questions proposed Opus `high`. Two rested on a
cause read as unconfirmed only because it had not been reproduced, though
`read-it` had traced it to the code path (just-tooltip #111, flutter-table-plus
#225), and #225 gave its other ground only in that repository's own term. A cause
traced to a code path that explains every symptom now counts as confirmed, since
the signal guards against a worker chasing the wrong cause and `make-it`'s first
failing test checks the trace. A test that passes regardless counts as no test.
Each model question names its row in the table's words.

Known and kept: every code worker relays `tdd`'s seam confirmation at least once,
and a visual choice `design-it` would show cannot pass through a report file.

## What it was decided on

One test worker in a throwaway repository, on Windows, `hc` 0.1.19, `herdr-app`
0.1.14, Claude Code 2.1.321, on 2026-11-10, started without a window label:

- `make-it` and `check-it` were in the worker's skill list.
- A question tool call was reported by `hc wait --children any` as `blocked`, with
  `kind: question` and the question text.
- The worker committed, wrote its report, and `hc send` reached the conductor as a
  tagged message, ending the wait with `reason: message`.
- The folder trust prompt in a new directory was **not** reported as blocked: the
  wait returned `timeout` with the worker at turn 0.

## Which model sits where

The maintainer's, on 2026-11-10, with the weekly usage limit as what is being
protected. The facts behind it are in
[`docs/research/thegraph-herdr-models-context.md`](../research/thegraph-herdr-models-context.md).

- **A person picks every model.** The conductor proposes each worker's model at
  the confirm stop, by question, with the recommendation first. Nothing starts on
  a model without an answer.
- **The conductor is the session the person invoked the skill in**, on the model
  they started it on. The skill names the issues worth conducting on Fable 5.2 (a
  root cause nobody has confirmed in a change across several layers, a large
  refactor, a migration or an architecture decision, or an earlier attempt that
  failed) and Opus 5.5 `medium` otherwise, for the person to settle before
  invoking.
- **"Judging is for Opus" applies to code review.** `check-it`'s reviewer and `lens`
  inherit the worker's model, so a code worker stays on Opus 5.5. The statement in
  ADR-0087 was made about an eval's judge; this extends it.
- **Workers:** route `prose` proposes Sonnet 5.5 `medium`; route `code` proposes
  Opus 5.5 `medium`, or `high` on a checkable signal with Fable 5.2 `medium`
  offered beside it. A large refactor, a migration or an architecture change
  proposes Fable 5.2 `medium` first, with Opus 5.5 `high` beside it. `xhigh` is
  not proposed. A worker's model and effort are always passed explicitly, since the
  user-level default would otherwise decide them.
- **A worker that falls short is offered the steps in order:** a way to check its
  own work, where it has none; one effort level up on the same model, as far as
  `high`; then the next model up, one effort level below the level that fell short.

### Revised on 2026-11-11

The maintainer's, after reading Anthropic's
[Which Claude model should you build with?](https://claude.dev/blog/which-claude-model-should-you-build-with/)
(2026-11-09) and weighing quality beside the weekly limit:

- **The conductor question and its new tab were removed.** Until this revision the
  run began by asking which model conducts, on a Haiku recommendation and a rule of
  `fable` at two or more open sub-issues, and opened a different choice in a new
  tab with a way back at the end. The post's default is Opus 5.5 `medium`, and its
  Fable rows are the hardest technical work, Opus at `high` falling short, and
  leading many subagents; it advises against a lead and workers for one chain of
  dependent steps, and workers here run in sequence. On Anthropic's defect search,
  Fable 5.2 as orchestrator in Opus 5.5's place cost 19% more for the same score.
  So most runs answered the question with the session's own model, while the
  person had already chosen a model by starting the session. A switch before
  invoking costs little, since the post's switching cost is rewriting the
  conversation into the new model's cache, and no worker exists yet to end with
  the session.
- **Fable 5.2 `medium` sits beside Opus 5.5 `high`.** On Anthropic's internal
  agentic coding, Opus 5.5 `high` is about 88.4% at about $1.39 per attempt
  (derived from the advisor row: 90.1% less 1.7 points, $2.92 over 2.1), and Fable
  5.2 `medium` 88.9% at $1.34 in a single run. On defect search Fable 5.2 `medium`
  scores F1 0.877 against 0.850, 2.7 points (1.5 to 3.8), for 1.6 times the cost.
  Opus `high` stays first on the signal row to spare Fable's share of the limit.
- **The escalation order** is the post's: self-verification, then effort, then the
  next model at lower effort.
- **Rejected:** a Sonnet 5.5 row for well-scoped code, which the post suggests for
  cost. On SWE-bench Pro Sonnet 5.5 `high` solves 87.6% at $0.11 per solved task
  against Opus 5.5 `medium` at 92.8% and $0.22, and the reviewer would inherit
  Sonnet. Opus 5.5 `high` as the code default (+2.5 points on SWE-bench Pro for
  about 1.4 times the cost) was weighed and left at `medium`. A Haiku `Explore`
  for workers: the post suggests one for cheap exploration, while Haiku subagents
  cost 4.2 points (1.3 to 7.1) on Anthropic's coding tasks. Checked on 2026-11-11
  in Claude Code 2.1.322 on a subscription: a Fable 5.2 session's built-in
  `Explore` ran on Opus 5.5, so it is not left on Fable.

All figures are Anthropic's, from the post and
[Optimizing for cost and intelligence](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence);
none is measured on this method.

Derived, on Anthropic's own figures, none measured on this method: SWE-bench Pro
over 463 problems has Opus 5.5 at 93.1% and $0.22 per solved task at its default,
95.5% and $0.30 at `high`, 96.5% and $0.75 at `xhigh`, and Fable 5.2 `high` at 96.3%
and $1.39. Internal defect search, on planted defects at 22M tokens, scores F1 0.760
for Sonnet 5.5, 0.827 and 0.850 for Opus 5.5 `medium` and `high`, and 0.909 for
Fable 5.2 `high`. Cost in a subscription's limit per model is not published, so
list prices stand in for it.

Checked on 2026-11-10: `hc run … claude --model opus --effort medium` started a
terminal showing Opus 5.5 at medium effort.

## Not measured

- Whether the conductor's model changes how well an issue is read. Count the
  readings corrected at the confirm stop, by conductor model.
- Whether a Fable 5.2 worker on the signal row needs less rework than Opus 5.5
  `high`.
- Whether the signals for `high` predict the issues that go `stuck` or need rework.
- What one worker uses of the weekly limit, by model.
- A real issue through `make-it` and `check-it` in a worker.
- `--label herdr.space=<id>` placing a worker in the window: the test ran hidden.
- A worker started with the conductor's permission flag, end to end.
- That a worker outlives a Herdr tab's Claude session: inferred from `hc run
  --help` and the conductor's `argv`, not run.
- Answering a question dialog in a worker with `hc keys`.
- Whether a cluster gains anything from this over one session. ADR-0088's three
  counts (offloading, overreach, outcome) still apply.

## Consequences

`thegraph-panel` acts only on the skill named `thegraph`, so it does not follow
this skill's runs; progress shows in Herdr's sidebar. A change to the sections this
skill reads in `thegraph` changes this skill too.
