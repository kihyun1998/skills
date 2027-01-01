# ADR-0102 — `check-it`'s reviews are its own fresh agents: one reviewer, the refactoring reviewer, `lens` and a proving agent

**Status:** accepted. Implements #91; amended for #86, #95, #97, #102, #105,
#112 and #114, folded for #125 on 2026-11-23 into this one current record, and
amended since for #140, #141, #146, #138, #149, #150, #158, #162, #164 and #178,
on 2026-12-09 after a prompt audit (the decision model's unsettled answer,
and its pick made once), on 2026-12-10 for #218 (every review through the
script, from Claude Code too), and on 2026-12-15 (one reviewer in place of the
spec and rules, bug and security reviewers and `comment-it`, and no decision
model), on 2026-12-22 (Claude models named by alias), on 2026-12-23 for #241
(fewer reviews without risk, fixes made unasked, the suite agreed up front),
on 2026-12-25 (from Claude Code the reviewer runs on Claude), and on 2027-01-01
for #249 (repairs stop sooner where nothing new is learnt). The file
keeps its name, from when the reviews were picked per change, so links to it
hold.
The amendment history is in git:
`git log -p -- docs/adr/0102-check-it-reviews-are-a-catalog-chosen-per-change.md`
shows the record before the fold.
The measurements, trials and cost tables it held are in
[docs/research/check-it-review-catalog.md](../research/check-it-review-catalog.md). It amends
[ADR-0066](0066-there-are-no-gates.md),
[ADR-0090](0090-four-delegates-retire-into-their-callers.md),
[ADR-0091](0091-lens-runs-in-a-fresh-agent.md),
[ADR-0095](0095-check-it-reviews-in-a-fresh-agent.md),
[ADR-0098](0098-thegraph-herdr-runs-one-worker-terminal-per-issue.md) and
[ADR-0108](0108-an-auto-run-asks-only-at-its-start-and-end.md) in the
parts their banners name.

> **Amended by [ADR-0106](0106-the-confirm-stop-takes-the-run-agreement.md).** The findings
> left unfixed are one list at `ask-it` only where the run's agreement, taken at the
> confirm stop, does not cover them. Those it covers are fixed where small and
> otherwise filed in one issue.

> **Amended by [ADR-0108](0108-an-auto-run-asks-only-at-its-start-and-end.md).** In a run started with `auto`,
> a review whose tree changed runs once more unasked, and repairs that stopped do not
> wait for a person.

The live rule is in [`check-it`](../../check-it/SKILL.md); this record says what
was decided, on what, and what would reopen it.

## What is decided

- **The reviews** (#91, #105, amended on 2026-12-15). `check-it`'s reviews
  are its own reviewer and refactoring reviewer, `lens` and the proving agent.
  The reviewer holds, as items it applies where the diff triggers them, what
  the spec and rules, bug and security reviewers and `comment-it` held:
  correctness, the issue, the repository's written rules, security and the
  comment rule. Each review is a fresh agent the script starts as a headless
  process on its row's runner, from every product (#141, #218), briefed by its
  prompt alone, and none edits. Claude Code's bundled `/review`,
  `/security-review` and `/simplify` are not run. `lens` gets its skill's body
  in the prompt and is not started through `Skill`.
- **The proving agent reproduces; it does not vote** (#91). It takes each
  finding of the three reviews and returns it passed, dropped with why, or
  unproven for a person, saying whether this change introduced it. Since
  2026-12-15 no finding bypasses it: the spec and rules reviewer's and
  `comment-it`'s findings, which on Claude carried their own evidence, are now
  the reviewer's, and the session no longer re-runs a finding's command
  itself.
- **The reviewer runs on every change; the other two where there is risk**
  (#241, 2026-12-23, replacing 2026-12-15's three on every change). The
  refactoring reviewer and `lens` run on a code change with an unconfirmed
  cause, a public API or module boundary, no test to lean on, or a large
  refactor, migration or architecture change. The run reads that list itself,
  on the plan and again on the diff; no model picks. The proving agent runs
  whenever a report holds a finding. At the confirm stop a person may add or
  remove a review in words, and a removed one is not added back.
- **The test suite is agreed at the confirm stop** (#241, 2026-12-23), with
  each command and its time, and not asked about later.
- **Each review's model** (#86, #105, #158): fixed for its role and the
  calling product whatever model the calling session runs on, passed by the
  script to the row's CLI, `claude -p` for a Claude row, shown at the
  confirm stop, and changed only where the person asks. The table is
  `check-it`'s. A Codex model or effort that `codex debug models` does not list
  is refused before Codex starts and never replaced by another Codex one (#158).
  From another product the review then falls back to that product, as on any
  other failure, and the person is not asked which model takes it (#242, the
  maintainer, 2026-12-24): Codex's listing dropped `gpt-6.1-sol` within hours,
  and every run since had stopped at that question. From Codex itself it is not
  run.
  Since 2026-12-22 `lens`'s and `comment-it`'s frontmatter name a Claude model
  by its alias (`opus`, `sonnet`), as the script's table already did, so a new
  version is taken up with no edit here. The role still fixes the model family
  and the effort. The cost: a version changes unannounced, and the efforts were
  chosen on 5.5 figures; the cost line names the version that ran.
  `read-it`'s evals keep a full model name
  ([ADR-0087](0087-thegraph-reading-step-has-a-regression-suite.md)).
- **Each review's runner** (#141): the table also names the CLI each review
  runs in, changed at the confirm stop as a model is. From Claude Code every
  review defaults to Claude; until 2026-12-25 the reviewer defaulted to Codex
  `gpt-6.1-sol`, and the maintainer took it out of the default; a person can
  still move a row to Codex for one run. A Codex
  review runs from the same prompt through `check-it.mjs run`, as `codex exec`
  held read-only with the prompt on stdin, is a static review whose findings
  the proving agent reproduces, reports its tokens and wall time with no
  dollar figure, is stopped after 30 minutes, and, from Claude Code, falls back unasked to
  the review's Claude model when Codex is out of usage or fails otherwise, the result
  saying so. Another CLI is one more runner entry.
- **The runner is keyed to the calling product** (#158, amending the fixed
  runner per role above). Each product completes the check with only its own
  CLI installed, so the table has a column per product, and the row above is
  Claude Code's. From Codex every role runs on Codex through `check-it.mjs run`,
  the proving agent included, and a failed run has no
  other product to fall back to, so it is reported as not run, never as
  passed. The proving agent there reproduces in a copy the script makes of the
  files git lists, the one folder the sandbox lets it write, deleted when the
  run ends; the repository stays read-only and the hook unchanged. The Codex
  column's models are proposals until the real runs confirm them (#169).
- **Antigravity is the third calling product** (#162). From Antigravity every
  role runs on Antigravity through `check-it.mjs run`, as a fresh headless
  `agy` in `--mode plan` with the prompt on stdin, the proving agent included, and a failed run is reported as not run, as from
  Codex. `agy` has no read-only sandbox to hold it, so a `PreToolUse` hook is
  the boundary: written for the run into a folder the script makes and starts
  `agy` in, matching every tool, it approves reads, searches and the shell
  commands the review rules' decision script lets through, with that
  folder held as the repository is, and hard-denies every other tool and
  every file write but the proving agent's in its copy. The Antigravity
  column's slugs, which carry their effort, are proposals until the real runs
  confirm them (#169).
- **Any product's runner, falling back to the calling product** (#164,
  amending the two items above). A row may name another product's runner: from
  every product a Claude row runs as a fresh headless `claude -p`
  through `check-it.mjs run`, never through `Agent` (#218), its tools cut by the CLI
  to reading, searching, the shell and the web (`--tools`, no MCP tool or
  server, `--permission-mode dontAsk`), a hook given through `--settings`
  holding every shell call to the review rules and approving the
  proving agent's `Write` and `Edit` only under its copy by real path, as
  Antigravity's does, and only the person's user settings read. A review on another
  product's runner falls back to the calling product when that runner is
  missing or fails, the result saying so; on the calling product's own runner
  a failed run is still reported as not run. Every review's cost line names
  the runner and the model it ran on, on Claude also the model the CLI
  reports. **Only a pairing a real run has verified is used** (#154 decision
  4): today only Claude Code calling Codex (#141, #146). Every other pairing
  is announced as unsupported before anything starts and runs on the calling
  product, the script refusing it unless `--unverified` is given, for the
  verification runs (#171), which add each pairing they verify to the
  script's list. From Claude Code the proving agent still runs only on
  Claude.
- **A review's shell writes stay in the run folder** (#196, 2026-12-24). On Claude
  and Antigravity the hook refuses a shell command that names a path to write or
  delete outside the run folder and the ledger, the proving agent's outside its
  copy. A proving agent had emptied a file in `/tmp` that was not its own, where
  only the prompt's text said not to. The issue was closed on 2026-12-10 on the
  ground that such a rule refuses ordinary builds; it reads only paths a command
  names, and replayed over earlier reviews it refused next to nothing else
  (`check-it/review-hook.md`). Writes inside a script or a test stay uncaught.
  Claude Code's sandbox would catch them, and was not taken: it closes the network
  and the caches a review uses, and does not run on native Windows.
- **How a Codex review is held** (#146): read-only files in Codex's
  `unelevated` Windows sandbox, with command network on, so a reviewer reads
  its tracker with the person's own login; only the core environment, so no
  token variable reaches a command; and Codex's sub-agent tool and connectors
  off.
  The review rules' decision script runs as a Codex `PreToolUse` hook on
  every shell command and refuses what it refuses for a Claude review: an AI
  CLI, a kill by image name, a non-read inside the repository or naming a path
  inside it from anywhere (#147), any `gh`
  or `glab` command but a known read, and a write to a run's ledger but an
  append (#138), for either runner: an allowlist, as the
  repository rule is (#143), since a list of writes missed aliases, unlisted
  verbs and a `-R` between subcommand and verb at the first review. The issue's text also reaches every review through the prompt: the
  caller writes its body and decision comments to a file at the confirm stop,
  and `check-it.mjs` puts it at the prompt's end. **Known gap, accepted by the
  maintainer**: a command or a script that reads a stored credential (`gh auth
  token` reached through a variable, another interpreter, an encoded command or
  a script file) and calls a model API, a tracker's write API or any other host
  itself is held by no check, since the network is open and the hook reads only
  the command's text. **Two more known gaps, accepted by the maintainer at
  #147**, both Codex's own behaviour as its hooks documentation states it (read
  2026-11-24, not measured): `write_stdin` into a shell already started does not
  run `PreToolUse` again, so input sent to a running shell is not read by the
  hook; and a `PreToolUse` error, timeout or malformed answer lets the command
  run. Files stay read-only through the sandbox in both. Where the hook command would
  need quoting, the review falls back to Claude as any Codex failure does.
- **One report, and no question in the middle of a run** (#105, changed for
  #241 on 2026-12-23): after the proving agent, every finding goes into one
  numbered report. A finding reproduced, introduced by this change, asking for
  no decision and fixed inside the diff's files is fixed without asking. A
  refactoring proposal is among those only where the change re-made something
  that already existed and the fix changes no behaviour; any other, and one the
  repository's `docs/agents/refactoring.md` settles against, is not (#149,
  #150). The rest is one list at `ask-it`, fixed or filed by number, and no
  answer there fixes nothing.
- **Repairs stop at the third fix, or sooner where nothing new is learnt about
  the cause** (#249, 2027-01-01). Before a second or third fix for the same
  failure, what is newly known about its cause is written down with what it
  rests on; where there is nothing and looking finds nothing, repairs stop as
  they do after the third. What each fix was based on goes in the result and in
  the next worker's brief. What follows the stop did not change.
- **The verify check is part of check (1), not a review** (#102, #105): where a
  project's verify skill covers a file the diff touches, its check runs unasked.
- **The briefs are files, and the fixed steps a script** (#114). Each brief is a
  file under `check-it/reviewers/`, and `check-it/scripts/check-it.mjs` writes
  each prompt to a file in the run folder, ending with a line made for that
  file, whose text it hands the review's CLI and whose last line the review's
  report quotes (#178), and saves the report (#199, #218); it names each report, lists the diff's range and matches the verify
  coverage, stopping with an error where a piece is missing; CI runs its tests
  on macOS and Windows. **The instructions an agent reads are in markdown; the
  script makes paths, order, labels, headings, fixed values and the change's
  listing line (`changeLine`)**, which depends on the diff's file list and in markdown would
  need a conditional in the template (#140).
- **Each review's cost goes in the result** (2026-11-20): its time and tokens,
  from the cost line the script prints for every run (#141, #218), one line
  per review.
- **From Claude Code too, through the script, and started by one command**
  (#218, amending the items above). The `check-it-reviewer` agent type, its
  hook and the review's own report write are gone: a review the session
  started with `Agent` was held by a hook that read the session's transcript
  to tell which review wrote, and by prose the model carried out, and each
  part broke in its own issue. `check-it.mjs review` starts every review at
  once, each on its row as `ROWS` in `check-it/scripts/runners.mjs`
  holds it, falls back a failed review on another product's runner to the
  calling product's own row, starts the proving agent only on the reports
  whose `Findings:` line counts a finding, and keeps a failed run's brief and
  output in the run folder's `failed/` for the person, who is asked at the
  run's end whether to keep it ([ADR-0103](0103-what-a-step-makes-it-deletes.md)
  holds: the run deletes what it made, asked first). The script starts each
  runner without `ANTHROPIC_API_KEY`, so a Claude review draws on the
  person's subscription limits as `Agent` did, not on an API key. There is
  no fallback to `Agent`: a Claude review that fails from Claude Code is
  reported as not run, as any review on the calling product's own runner is.
  `review` prints each report's path and cost line and writes no findings
  report, unlike #218's body: gathering the findings into one report is judgement, so the
  calling model keeps it (the maintainer, at #218's check-it question).

What a review copies, builds or starts follows `clean-it/RULES.md`
([ADR-0103](0103-what-a-step-makes-it-deletes.md)), and no review starts a model
run ([ADR-0053](0053-a-delegated-nodes-license-is-its-tool-grant-not-its-brief.md), #131).

## What it was decided on

Each call above is the maintainer's, made in a grilling or at a confirm stop or
`ask-it` and recorded on its issue: #91 (four rounds, 2026-11-19), #86, #95,
#97 and #102 (2026-11-19 to 20), #105 (two grillings), #112 and #114
(2026-11-20). What was derived at build is in the commits that made it. The
maintainer was shown:

- **For the catalog and the proving agent** (#91): a trial on `e88b0de` in
  which each review found what the others did not and the three lists shared
  three findings of about eighteen; Anthropic's own review practice, with
  separate finders, a separate group judging each finding, a separate security
  review and depth matched to risk; and this repository's measurement that about
  half of `lens`'s findings need no action. A reproduction is stronger evidence
  than agreement, and one agent costs less than a voting group.
- **For the models** (#86): published comparisons in which diff review peaks at
  Opus `high` and classification against a list holds on a small model. The
  `medium` rows are chosen from the work's kind, and whether a review's model
  changes what it catches in this method is not measured.
- **For replacing the bundled reviews** (#105): their prompts, read from Claude
  Code 2.1.329. `/simplify` always applies its fixes, and in a
  `thegraph-herdr` run its edits went through the checks with no person in
  between; `/review` also reports rules and cleanups, with no way to turn that
  off; `/security-review` reads only commits, skips markdown, and trusts
  arguments and environment variables. A skill per reviewer was weighed and not
  taken: each has one caller, and a model-invoked skill's description loads in
  every session (ADR-0090).
- **For the decision model** (#112, replaced on 2026-12-15, below): asking every review per change (#95) and a
  strength question (2026-11-20) had both been run; running one review too many
  costs less than missing one. It reverses the strength question's rejection of
  a Haiku layer, the maintainer's call reversed; it picks reviews, not models.
  That ground first made an answer the model could not settle a yes. On
  2026-12-09 the maintainer dropped that rule, shown a prompt audit of the
  thegraph skills: an instruction to default to yes makes a current model pick
  more than the change needs, and in that day's four-issue run five to seven of
  the seven reviews ran on each issue. An unsettled answer is now marked with
  what is unclear and why, and put to the person before the reviews run, the
  model's answer as the recommendation: a guess either way costs a review run
  for nothing or a review missed, and a question costs one stop. For the same
  reason a malformed answer no longer reads as yes and a failed call no longer
  runs every review: the decision model runs once more, then the person is
  asked. How often it cannot tell is not measured yet. The same day the
  maintainer dropped the pick at the confirm stop, which ran on the planned
  change before anything was written: the start, on the diff, could only add
  to it, so a review the plan suggested and the diff did not need still ran.
  One pick, on the diff, is the one that sees what is reviewed; what is lost is
  seeing the pick before the worker starts, and the person's words at the
  confirm stop still add or remove a review.
- **For one reviewer and no decision model** (2026-12-15): Anthropic's
  "Unhobbling agent harnesses" (2026-12-08) and the verification post it links
  argue against stacking reviewers. Measured on six past changes with 18
  defects a later commit fixed, one run per arm per case, Codex absent so the
  Codex rows ran on Claude: the catalog with the decision model found 14;
  `lens` beside one merged reviewer found 8, every key it missed a
  refactoring finding; `lens`, the refactoring reviewer and one reviewer found
  15 at 0.72 of the catalog's input tokens and 0.61 of its output. No key was
  found by the security review alone, and `comment-it` was never picked. The
  maintainer chose the third, the merged review named the reviewer, on Codex
  from Claude Code falling back to Claude. The runs are in the research
  document's three 2026-12-15 sections.
- **For fewer reviews and stops** (#241, 2026-12-23): Anthropic's "Getting the
  most out of Opus 5.6" (2026-12-21) says to decide how much checking a task
  needs, and to tell the model when to stop on a minor fix. The maintainer
  chose all three changes, shown their costs: on 2026-12-15's cases the
  refactoring reviewer and `lens` found defects the reviewer did not, a fix
  made unasked is not seen beforehand, and how busy the machine will be when
  the suite runs is not known at the confirm stop. Nothing was run to measure
  the new set.
- **For keeping `high` on Opus 5.6** (#241, 2026-12-23): the reviewer's Claude
  row and `lens` keep the effort set on Opus 5.5, though the same post says to
  retest. The maintainer chose not to run the comparison: `lens` now runs only
  where there is risk, and that Claude row only where Codex fails. Whether
  `medium` would do is not known; the cost lines of real runs reopen it.
- **For the reviewer on Claude** (2026-12-25): the maintainer asked for the GPT
  review to be taken out. Nothing was run to compare the two. The Claude row
  above now runs on every change, and a failed run has no other product to fall
  back to, so it is reported as not run. The ground above for not retesting
  `high`, that this row runs only where Codex fails, no longer holds for the
  reviewer.
- **For stopping repairs sooner** (#249, 2027-01-01): the maintainer asked
  whether the three-fix limit wastes time. The number has stood since the first
  public import with no reason given, and no case of it being reached was found
  in the 151 sessions on one Mac that mention `thegraph`, searched by phrase, so
  a case worded differently would be missed. Lowering it would also stop work
  close to done; a fix made with no new understanding of the cause is the part
  that is wasted. What the earlier stop saves is not measured.
- **For the runner** (#141): one trial of the bug prompt on `codex exec`
  (codex-cli 0.171.0, 2026-11-23, on the issue's decision comment): 60 s,
  136,205 input tokens (95,104 cached), 1,994 output, no bug reported; writes
  refused inside and outside the tree; every command refused until
  `windows.sandbox` was set again under `--ignore-user-config`. Gemini's CLI
  was looked at and not taken. Measured at build (2026-11-24): no console
  window opens from the script's spawn (a visible-window watcher); from inside
  the read-only sandbox, `curl.exe` to `api.openai.com` and `api.anthropic.com`
  failed on its proxy at `127.0.0.1:9`, while `claude --version` ran (#146
  then measured that this held only for programs that honour the proxy); a
  timed-out run leaves no child process behind on Windows. At the check-it
  question the maintainer chose that the proving agent also takes the Codex-run
  spec and rules reviewer's and `comment-it`'s findings, that any Codex failure
  falls back, and the 30-minute limit. Not measured: how
  a Codex review compares with a Claude review of the same change. Codex out
  of usage was seen once in #146: the error text the script reads, exit 1.
- **For the sandbox** (#146, at `/grilling 143, 144, 146` and three questions
  during the build, 2026-11-24, codex-cli 0.171.0, Windows 11 build 26200).
  The legacy read-only sandbox (`-s read-only`) sent `glab` to the dead proxy,
  so the spec reviewer could not read its issue, and a Node script in it
  reached `api.openai.com` directly (HTTP 401), so turning the network off had
  never held model runs for a program that ignores the proxy. Tried and left: the MXC
  sandbox with a tracker-host allowlist blocked the APIs but refused to change
  directory into the read-only tree, so `git diff` and `git status` failed;
  the elevated sandbox (one UAC setup) ran git, but its allowlist held nothing
  (`api.openai.com` answered with `Server: cloudflare`, through the proxy and
  with `--noproxy`), and with network off it blocked every host but once
  failed to start on Windows error 1909; tracker CLIs could not log in in
  either. Shown those, the maintainer chose the network on, read-only files,
  the tracker-write rule, the issue text and the hook, and accepted the gap
  above. Measured for the choice: with `inherit="core"`, `gh auth status`
  (keyring) and `glab auth status` (config file) still log in and `gh issue
  view 146` reads, the environment drops from 109 variables to 38 with none
  named for a token or key; in a real `codex exec` with the runner's
  arguments the hook refused `gh issue comment`, `codex --version` and a
  write in the repository while `gh issue view` and `git diff` ran. The hook
  loads from `-c` only with `--dangerously-bypass-hook-trust`, denies only
  through its JSON answer, and does not run when its command is quoted (Codex
  runs it through PowerShell, inferred). A hook in the reviewed tree's
  `.codex` does not load: under `--ignore-user-config` no saved project trust
  is read, so that layer stays disabled (0.171.0 source), and a run with the
  runner's arguments in a temporary repository listed as trusted showed it:
  its `.codex/hooks.json` SessionStart and PreToolUse hooks wrote nothing. Not measured: macOS and Linux.
- **For the calling product** (#158): #154's grilling (2026-11-27) decided
  that each product completes alone, that independent reviews and the decision
  model run as headless processes behind `check-it.mjs`, since a fresh process
  cannot share the author's context and in-session sub-agents inherit the
  parent's write permissions, and that each product gets a model column
  proposed from its CLI's own listing. At #158's confirm stop the maintainer
  chose the proving agent on Codex reproducing in a copy the script makes over
  a static proving agent whose findings would all stay unproven. Measured at
  build (2026-11-28, codex-cli 0.172.0, macOS, no model run): `codex debug
  models` lists each model with its efforts in 0.19 s, and under `codex
  sandbox` the profile with that copy as its one `write` path let a write and
  `git init` run there and refused one in the repository, the run folder and
  `/tmp`. Not measured: a real review run from Codex, and Windows.
- **For Antigravity** (#162): #154's grilling decided the headless `agy` in
  plan mode with a deny hook and the Antigravity column; at #162's confirm
  stop the maintainer chose, as for Codex, the proving agent reproducing in a
  copy the script makes over a static proving agent. Derived at build from
  Antigravity's documentation read raw on 2026-11-29, `agy` not being
  installed: a hook loads only from a workspace's `.agents/hooks.json`, the
  global `~/.gemini/config/hooks.json` or a plugin, so the run writes its own
  workspace folder; headless `agy` soft-denies a tool its policy would ask
  about, so the hook answers `auto_approve` to what it allows; and a prompt
  goes on stdin as a `stream-json` event, since a Windows command line holds
  32,767 characters. Not measured: any real `agy` run, so whether plan mode
  offers the shell and the file tools and returns a `SUCCESS` result is open.
- **For any product's runner** (#164): #154's grilling (2026-11-27) decided
  that mixing is allowed for review runners only, falling back to the calling
  product, that a Claude reviewer from Codex or Antigravity takes the same
  headless route as the other runners, since in-session sub-agents inherit the
  parent's write permissions, and that a combination no real run exercised is
  announced as unsupported and runs on the calling product; the person
  confirmed at #164's confirm stop that this leaves only Claude Code calling
  Codex in use until #171. Derived at build from `claude --help` (Claude Code
  2.1.332) and Claude Code's documentation read raw on 2026-11-30: `--tools`
  removes every built-in tool it does not name, a hook that blocks stops a
  call before any allow rule, a hook in exec form needs no quoting, a hook's
  `allow` approves a call in `dontAsk` while an allow rule for a path must
  match both the path named and its real path, which macOS's `/var` link
  breaks, so the hook and not an allow rule bounds the proving copy (#164's
  check-it), and a
  `-p` run shows no trust dialog, so a reviewed tree's settings hooks, `env`,
  `apiKeyHelper` and `.mcp.json` would run unless `--setting-sources user`
  leaves them out. Not measured: any real `claude -p` review, and whether a
  Codex conductor's sandbox lets the `claude` it starts reach its API. Known
  gap, from the same documentation: without managed settings, an installed
  mod answering `tool.check` can approve a call the hook blocked.
- **For the script** (#114): `check-it` had grown to 673 body lines against the
  repository's 500-line guidance, an agent not following the prose had twice
  been answered with more prose (#87, #92), and #87 measured a quarter of
  `lens` runs and 30% of `comment-it` runs doing nothing, nearly all of them
  started through `Skill` with an empty brief
  ([docs/research/check-it-subagent-models.md](../research/check-it-subagent-models.md),
  Part A).

The runs, times, tokens and costs behind each are in
[the research document](../research/check-it-review-catalog.md), and #87's in
[docs/research/check-it-subagent-models.md](../research/check-it-subagent-models.md).

## Left open

- **Security is one item of the reviewer**, applied where the diff triggers
  it. None of the 18 defects measured on 2026-12-15 was a security defect, so
  whether the item finds what the security reviewer found is not measured.
- **How the reviewer on Codex compares with the reviewer on Claude** on the
  merged brief is not measured: the 2026-12-15 measurements ran it on Claude.
- **Whether the reviewer's Claude row needs `high` on Opus 5.6**, now that it
  runs on every change, is not measured.
- **Whether the new reviewers catch what the bundled ones caught**, and whether
  the proving agent gets a time cap: each finding's time is recorded for #96's
  measurements to decide.

## What would reopen it

- A defect that reached a commit on a change without risk, which `lens` or the
  refactoring reviewer would have found (#241).
- A fix made unasked that the person had to undo (#241).
- `check-it` reviewing changes written by someone else, where a security
  defect the reviewer's item misses costs more than a separate review.
- A measurement with security keys, more runs per case or the reviewer on
  Codex showing it missing what the separate spec and rules, bug or security
  reviewers found.
- #96's measurements showing a review missing what the bundled reviews caught.
- The real Codex runs (#169) refusing a proposed model, or the proving agent's
  copy failing on a platform's sandbox.
- A `claude -p` review failing on Windows, where none has run (#218), or
  drawing on an API key or extra usage rather than the subscription.
- The verification runs (#171) showing a pairing failing where its runner
  runs alone, or a headless Claude review withheld a read it needs under
  `dontAsk`, or a mod approving what the hook blocked.
- The real Antigravity runs (#169) showing plan mode withholding the shell or
  the file tools, or ending in a plan rather than a report, or another hook's
  answer overriding this hook's `deny`, or a run with `--sandbox`, which the
  call does not pass, holding what the hook lets through.
- A trial showing the reviewer on Claude missing what a Codex review of the
  same change caught, or the reviewer often reported as not run because Claude
  failed or was out of usage (2026-12-25).
- Codex out of usage printing what the script does not read as out of usage.
- A bundled review gaining what removes the ground for replacing it:
  `/simplify` or `/security-review` a report-only mode that reads uncommitted
  and untracked files, or `/review` a way to leave out its rules and cleanups.
