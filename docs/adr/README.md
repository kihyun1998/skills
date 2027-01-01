# Decision records

One decision per file, numbered in the order it was made. A record is **never
silently edited to match a later decision** — when a later record supersedes,
scopes, or amends an earlier one, the earlier one gains a banner at the top
pointing forward, and keeps its reasoning intact.

Some numbers are **vacated**: their record was folded into a merged one because
several records had become layers on a single current rule, and reading only one
of them gave the wrong answer. A vacated number is never reused, and the table
at the bottom says where it went — a commit message or another repo may still
cite it.

## By area

### The toolkit itself

| # | Decision |
|---|---|
| [0027](0027-retirement-moves-a-skill-to-the-retired-folder.md) | Retirement moves a skill to `retired/`, and five skills move there now |
| [0033](0033-checkup-retires-and-its-script-is-promoted.md) | `checkup` retires, and the one part of it that ever ran becomes a script |
| [0048](0048-the-gates-fire-from-a-hook.md) | The gates fire from a pre-commit hook, because the rule to run them was written three times and did not fire twice |
| [0049](0049-a-prose-rule-and-the-pattern-that-reads-it-are-one-design.md) | A prose rule and the pattern that reads it are one design, because the fix the rule demands is the edit that blinds the pattern |
| [0050](0050-a-skill-declares-what-it-invokes-and-prose-still-has-to-resolve.md) | A skill declares what it invokes, and prose still has to resolve, because naming a skill and needing one are different acts |
| [0051](0051-a-copy-names-its-authority-and-is-checked-against-it.md) | A copy names its authority and is checked against it, because a build stamp labels and does not warn |
| [0052](0052-the-build-side-of-the-split-is-a-generalisation-not-an-enumeration.md) | The build side of the split is a generalisation, not an enumeration, because five builds walked one unchanged list and returned three different answers |
| [0053](0053-a-delegated-nodes-license-is-its-tool-grant-not-its-brief.md) | A delegated node's license is its tool grant, not its brief, because eight generated agents declared read-only and eight were handed a shell |
| [0054](0054-a-catalog-gap-has-its-own-slot-and-its-own-destination.md) | A catalog gap has its own slot and its own destination, because every destination a run can reach belongs to the repository it is running in |
| [0055](0055-a-new-rule-is-swept-for-before-it-is-called-finished.md) | A new rule is swept for before it is called finished, because three records claimed completion on the day they shipped and none of the three had it |
| [0056](0056-one-file-is-not-one-home.md) | One file is not one home, because the catalog stated its own graph three times in one document and the three disagreed in eleven places |
| [0057](0057-the-catalog-points-somewhere.md) | The catalog points somewhere — 1,503 lines to 654 across three files, because a skill that is its own reference material has no progressive disclosure to use inappropriately, it has none at all |
| [0058](0058-grill-code-is-retired.md) | `grill-code` is retired — the maintainer's call on use, made while its description was being fixed for a different finding |
| [0059](0059-to-deck-is-retired.md) | `to-deck` is retired — the maintainer's call on use, which also settles the `/grill-me` alias two skills were claiming |
| [0060](0060-a-delegable-node-declares-what-is-delegated.md) | A delegable node declares what is delegated, because the catalog said a node writes documents and said the same node is read-only, and only a pronoun held the two apart |
| [0065](0065-this-repos-thegraph-build-is-retired.md) | This repo's `thegraph` build is retired, and the three gates whose corpus was the skill go with it — the maintainer's call on use, with the four things that stopped being checked named rather than discovered later |
| [0066](0066-there-are-no-gates.md) | There are no gates — `check-skills.py` and its hook are deleted, because all seven checks asserted that two copies of a fact still agreed, and the selftest proving they could fail was larger than the checks; amended for #114: CI runs the tests of the scripts a skill runs, and for #124: CI checks that every relative link in markdown outside `retired/` resolves |
| [0069](0069-tickets-is-retired.md) | `tickets` is retired, and the schema it filled keeps its reader — the maintainer's call on use, with the falsification 0045 wrote in advance recorded as having fired, and the provenance taxonomy measured one value wider than any node that reads it |
| [0070](0070-promote-is-retired.md) | `promote` is retired — the maintainer's call on use, with the worry that records would pile up faster than they earned their place. Two things narrowed what a reversal must answer: the `triggers` slot that made its bar a count was already deleted, and in the session that retired it the skill was installed, invocable, trigger 1 squarely met, and fired not once. The two-occurrence bar survives in `sift` |
| [0071](0071-thegraph-is-four-skills-in-order.md) | `thegraph` is four skills in order and there are no nodes — 88 KB across five files becomes 8 KB in one. A node was a skill call, a header and a sentence; 24% of the node file was the form itself, and all eleven sibling skills describe themselves as triggers rather than steps. Three merges each made a sentence sayable that could not be written while the parts were apart, and the guess that eleven of eighteen nodes were thin measured as seven |
| [0073](0073-the-measurement-record-is-deleted.md) | The skill-shape measurement record is deleted — confusing rather than wrong, since most of it anatomised a `thegraph` that no longer exists and six evaluations that are all gone. Two survivors move to `skill-authoring.md`: the corpus comparison and four disproved hypotheses, three of which had already been acted on and reverted once |
| [0074](0074-the-evaluations-directory-is-deleted.md) | The evaluations directory is deleted and its measured failures are kept in the record — it had emptied on its own, both sets having gone with the things they were about, and what was left was a method with no subject pointing at a deleted results file. Eleven findings about running an evaluation survive, each one bought by a run that failed in a way nobody predicted |
| [0075](0075-sift-is-retired.md) | `sift` is retired, and `decant` is the one comment pass — the maintainer's call, made while `decant` was being cut for length. The guard layers, strandings and the two-occurrence bar do not carry over |
| [0076](0076-a-comment-says-what-the-code-is.md) | A comment says what the code is, and the evidence for that lives here — `decant`'s measurements move out of the skill, which kept a policy against exactly that shape |
| [0077](0077-an-always-loaded-document-keeps-its-rules-and-history-leaves.md) | An always-loaded document keeps its rules, and the history leaves — `winnow` is the procedure, cut from a `CLAUDE.md` that went 933 → 234 lines and whose detail docs went 721 → 417 once dates and stories were dropped. History is asked last so a decision-bearing number survives |
| [0078](0078-work-skills-move-to-their-own-repo.md) | Work skills move to their own repo — `nit`, `unregistered-archives`, the three paste-file retirees and their records leave for `kihyun-work-skills`, history preserved, numbers kept |
| [0079](0079-in-a-repository-you-contribute-to-its-conventions-win.md) | In a repository you contribute to, its conventions win and setup leaves no trace — `grill-the-graph`'s contributor mode commits nothing, defers comments to upstream guidance read every run (0076 included), and a hook blocks Claude attribution on the way out |
| [0080](0080-a-run-keeps-a-run-sheet-while-it-lasts.md) | A run keeps a run sheet while it lasts, outside the repository — amends 0071's "no run state": steps checked off, a note each step leaves the next, and what is carried, in `~/.local/state/thegraph/` and deleted at the run's end. Twelve sessions showed steps unrecorded and a confirm asked in a question box that nothing outside the conversation saw; the built-in task list is off for current models; extended by 0103, a ledger and a run folder beside the sheet; extended by 0107, a record beside the sheet and a page that stays |
| [0081](0081-path-band-draws-the-working-location-above-usage-band.md) | `path-band` draws the working location on its own line above `usage-band` — two chips, `[ skills/mods/usage-band ] [ main ]`, no glyph; the path is cut at its start so the branch stays whole. Chosen from a four-placement HTML prototype, deleted once chosen; merging into `usage-band` crowded its context column, and `PromptHint` takes no chip |
| [0082](0082-grill-map-is-rewritten-to-read-the-repo.md) | `grill-map` is rewritten to read the repo — README, identity docs, records, folder tree as a guide, entry points, backlog, the caller — and records answers by provenance; done is a blind reading test, not a checker. Built as `map-it`, renamed on the maintainer's call so instructions in other repos still resolve; the first version retires to `retired/grill-map-v1`. Lost the first blind comparison on `justerm` (0.59 vs 0.69), won after fixes (0.62 vs 0.42) and on a held-out repo (0.86 vs 0.70); update compared once (#23), parity with a maintained map |
| [0083](0083-grill-map-runs-no-map-checker-and-offers-to-remove-one.md) | `grill-map` runs no map checker — `check_map.py`, a vendored copy, or one the repo wrote — and offers to remove one in use, on the maintainer's yes |
| [0084](0084-check-map-retires.md) | `check_map.py` retires to `retired/check_map/` — nothing runs it once `grill-map` stopped |
| [0085](0085-grill-the-graph-runs-again-as-an-update.md) | `grill-the-graph` runs again: disk decides init or update, update brings installed pieces and the links to them up to date and keeps the build, and `init` rebuilds on the maintainer's approval — ending "never rebuilt" |
| [0086](0086-the-pub-dev-release-bar-is-one-skill.md) | The pub.dev release bar is one skill, `pub-ready`; `grill-the-graph` asks whether a Dart package uses it, recommending it for open source, records the answer in the build, and on a yes offers to replace the per-repo copies with a pointer |
| [0087](0087-thegraph-reading-step-has-a-regression-suite.md) | `/thegraph`'s reading step has a regression suite in `read-it/evals/`, run with `claude plugin eval`: five closed issues rebuilt at the commit before work, each also run with no plugin, agent and judge on Opus — amending 0074's "no evaluation at all" |
| [0088](0088-thegraph-takes-a-cluster.md) | `/thegraph` takes a cluster: an issue with open sub-issues runs its children in blocking order in one session, one confirm stop at the start and one `ask-it` at the end; the tracker decides the mode, and the run sheet lists children without checkboxes so the panel needs no change; amended by 0106: the run's agreement at the confirm stop; amended by 0108: a run started with `auto` |
| [0089](0089-ask-it-absorbs-envelope-and-byartifact.md) | `ask-it` absorbs `envelope` and `byartifact`, never loaded in 64 runs, and both retire; only what is the person's is asked, items carry five things, decide items come with consequences, and a cluster's discoveries join it only on the person's "needed"; amended by 0106: the run's agreement at the confirm stop; amended by 0108: a run started with `auto` |
| [0090](0090-four-delegates-retire-into-their-callers.md) | `redden`, `spine`, `bare` and `boundary` retire into `make-it`, `read-it`, `check-it` and `thegraph`, which a transcript audit showed already did their work; `security-review` leaves `check-it`'s `requires:`; amended by 0095 and 0102 |
| [0091](0091-lens-runs-in-a-fresh-agent.md) | `lens` runs in a fresh agent (`context: fork`): the brief is its argument, the report its result, saved and re-checked by the caller; `check-it` runs it on every change and reports any skip. `disallowed-tools` was measured not to reach the fork, so read-only rests on `lens`'s own sentence; amended by 0102, which makes `lens` offered and, for #86, runs it on Opus `high`, and for #93, which lets its probes write in the OS temp folder only, in a copy without `.git` where they must run in the tree; amended by 0103, which deletes that copy before the report returns; amended by 0102 for #105: in `check-it`, `lens` starts with `Agent` given its body, and for #112: `check-it`'s decision model picks it instead of the person; amended for #165: `thegraph`'s open-decision route starts it as `check-it` does, its options given as `--change`; amended for #199: started with `Agent`, it saves its own report where its prompt names, and the caller only reads it |
| [0092](0092-assay-silt-and-decant-retire.md) | `assay` and `silt` retire into `check-it`'s review and cost checks; `decant` retires on the maintainer's call, and the comment rule no longer names it. `sweep` and `firsthand` stay |
| [0093](0093-user-level-instructions-are-distilled-from-feedback.md) | The maintainer's cross-project preferences, distilled once from feedback memories and a month of corrections, live in `docs/environment/CLAUDE.md` (20 lines) and are linked to `~/.claude/CLAUDE.md` and `$CODEX_HOME/AGENTS.md`; duplicate memories are deleted |
| [0094](0094-an-older-build-is-found-by-its-stamp.md) | `grill-the-graph` §2 and `salvage` find an older build by a stamp carrying a revision, as well as by two paths; a left `theflow.md` is reported, not stopped on, and `salvage` clears it on request; ADR-0067's premise corrected |
| [0095](0095-check-it-reviews-in-a-fresh-agent.md) | `check-it`'s review and harm checks run in one fresh agent on every code change, briefed and handled as `lens` is; cost stays with the writing session; amended by 0102, which moves harm to `/security-review` and, for #86, runs the reviewer on Opus 5.5 `high`, and for #95, lets the person drop it at the confirm stop, and for #105, gives harm and bugs to `check-it`'s own security and bug reviewers |
| [0096](0096-salvage-clears-a-left-theflow-md.md) | `salvage` clears a left `theflow.md` by default, into the map by a table, stopping for no map, a run-time reader, or a recorded keep |
| [0097](0097-a-new-screen-is-agreed-before-it-is-drawn.md) | A new screen is agreed before it is drawn: `design-it` takes a design brief and hands it to `prototype`, which stays upstream's and unedited (amended by 0105: `ki-prototype`, this repository's copy; by 0110: a grilling question on a mock-up needs no brief); `make-it` calls it for a new screen and writes the picked design test-first; the brief and the variants wait beside the run sheet for `ask-it`, and the questions go one at a time (ADR-0064) |
| [0098](0098-thegraph-herdr-runs-one-worker-terminal-per-issue.md) | `thegraph-herdr` is a separate skill for runs inside Herdr: the conductor reads, confirms once and asks; one worker terminal per issue, in sequence, writes and checks; the conductor is the invoked session, and a person picks each worker's model from the conductor's proposal; amended by 0102, which asks the offered reviews at the confirm stop, for #86, fixes each review's model whatever the worker runs on, and for #95, asks every review in a call of its own, and for #102, includes the verify review among the defaults where a verify skill covers the change, and for #105, drops the `done` exemption for `/simplify`'s files and passes `check-it`'s one question through the conductor, and for #112, shows `check-it`'s decision model's pick as a line in the reading question instead of asking the reviews, a line dropped on 2026-12-09 when the pick moved to `check-it`'s start alone; amended by 0106: the run's agreement at the confirm stop; amended by 0108: a run started with `auto`; amended by 0109: the workers' permission mode and the conductor's model are no longer asked |
| [0099](0099-a-mod-reads-another-mods-state.md) | `thegraph-panel`'s line folds into one chip on `path-band`'s line, the first mod to read another's state: the panel writes the chip (kind, issue, step, time, children, the way back) and acts on its buttons' presses through `ui.press`; `path-band` draws only that, and nothing when the panel is absent; the remaining steps are in the pane |
| [0100](0100-salvage-gives-every-part-of-an-old-build-a-destination.md) | `salvage` gives every part of an old build a destination: an old `thegraph.md` shares the `theflow.md` table, issue-only divergences move to the map, Informs and Binds are asked before the one approval |
| [0101](0101-herdr-mods-hold-herdr-app-mods-and-session-restore-is-the-first.md) | `herdr-mods/` holds Herdr-app mods, linked by their own install script; the first, `session-restore`, is a kept chip on `main` that saves the live Claude sessions when Save is pressed and unfolds a Sessions panel that reopens them in place, conductors before workers. Folded for #126 into a short record of that first decision: the decisions of its amendments still in force are on their issues (#65, #69, #99, #104, #109), and its table names the commit that replaced each superseded one, and its measurements and the amendments with no issue moved to [`docs/research/session-restore.md`](../research/session-restore.md) |
| [0102](0102-check-it-reviews-are-a-catalog-chosen-per-change.md) | `check-it`'s reviews are its own fresh agents that edit nothing: one reviewer (correctness, the issue, the written rules, security and comments, each applied where the diff triggers it), the refactoring reviewer, `lens`, and a proving agent that reproduces findings rather than voting, the reviewer on every change and the other two where there is risk since 2026-12-23 (#241), with no decision model, each on a runner and model fixed for its role and the calling product (from Claude Code, every role on Claude since 2026-12-25; from Codex, every role on Codex since #158), every finding in one report, the clear ones fixed unasked and the rest listed at `ask-it`, the briefs files and the fixed steps a script, which since #218 starts every review from every product. Folded for #125 into one short current record of what is decided, on what, and what would reopen it; its amendments for #86, #95, #97, #102, #105, #112 and #114 stay in git, and their measurements moved to [`docs/research/check-it-review-catalog.md`](../research/check-it-review-catalog.md). Amends 0090, 0091, 0095, 0098, 0108; amended by 0106: the run's agreement at the confirm stop; amended by 0108: a run started with `auto` |
| [0103](0103-what-a-step-makes-it-deletes.md) | What a step makes, it deletes: `clean-it/RULES.md` is the one copy of the cleanup rules, pointed at by every skill that makes copies, builds or tool state; a ledger line when a thing is made, deleted at the step's end with its size, TLC state under `-metadir`; its one build folder per repository per run amended 2026-11-23 for #136 and removed by #142: a build goes inside its tree and is deleted with it; amended 2026-11-24 for #138: the ledger is only appended to, a deletion a line of its own; `clean-it`, run by a person, measures known places only and deletes what the person confirms; extended by 0107: the run's page is kept, and by 0110: a grilling session's page too |
| [0104](0104-ki-skills-are-own-copies-beside-the-upstream-skills.md) | `ki-skills/` holds this repository's own copies of fourteen mattpocock/skills skills, named `ki-<name>`, copied at one commit with only the names among the fourteen renamed, installed beside the upstream skills rather than replacing them; amended by 0105, which supersedes the coexistence call, for #160, where `ki-setup` makes `AGENTS.md` a repository's canonical guidance file, and for #134, where `ki-setup` brings an earlier setup to its current form and `ki-teach` joins the copies |
| [0105](0105-the-catalog-calls-the-ki-copies-and-upstream-is-reference-only.md) | The catalog calls the `ki-` copies and mattpocock/skills is reference only: the forty hand-installed upstream folders move to `~/.claude/skills-replaced/` once this is on `main`, `ki-wayfinder` and `ki-improve-codebase-architecture` join the copies so `ki-setup` names only installed skills, and every `requires:` key and prose call names the `ki-` skill; amends 0104 (its coexistence call superseded), 0001 and 0097; amended for #134, where `ki-teach` is a seventeenth copy |
| [0106](0106-the-confirm-stop-takes-the-run-agreement.md) | The confirm stop of `/thegraph` and `/thegraph-herdr` takes the run's agreement, one question on push and close, leftover findings, problems outside the scope and outside machines: a small finding is fixed in its own commit, every other goes into one issue, and only what the agreement does not cover is asked later; amends 0088, 0089, 0098 and 0102; amended by 0108: a run started with `auto` |
| [0107](0107-a-run-leaves-one-page-of-what-was-decided.md) | A run leaves one page of what was decided, made by a script from a record kept as it ran: every run past its confirm stop, kept after the run and deleted only through `clean-it`; the model writes data, and the script refuses a finding missing or counted twice against `check-it`'s findings report |
| [0108](0108-an-auto-run-asks-only-at-its-start-and-end.md) | `auto`, typed with `/thegraph` or `/thegraph-herdr`, moves every answer to the confirm stop: what comes up is decided on evidence and recorded, or left for the end; an issue that needs a change outside the agreement, or keeps failing, is left out while the others are pushed and closed; amends 0088, 0089, 0098, 0102 and 0106; amended by 0109: an issue that only waits on a choice; amended by 0102: repairs that stop before the third fix |
| [0109](0109-a-settled-question-is-not-asked-again.md) | `thegraph-herdr` starts its workers in the mode that approves everything unless `non-skip` is typed, and no longer asks about the conductor's model; an auto run turned down only for a choice goes on in auto once the person has chosen; amends 0098 and 0108 |
| [0110](0110-a-grilling-session-shows-what-follows-from-each-option.md) | A `ki-grilling` question whose options open different further questions gets a page that shows what follows from each, questions on how one screen looks get one mock-up on it that changes as options are chosen (#253), and such a session ends with one of what was decided: for reading only, the answer still through the question tool; its script, template and data form live in `ki-skills/ki-grilling/`, for which `sync-ki` has the kind `added here`; kept beside the runs' pages and never published |

### `gate` — the Acceptance Gate

| # | Decision |
|---|---|
| [0001](0001-acceptance-gate-delegates-to-review.md) | Acceptance Gate delegates its review engine to the `code-review` skill — amended: renamed upstream from `review`, and the recorded consequence named the wrong cause; amended by 0105: it calls `ki-code-review`, this repository's copy |

### `grill-code` (retired)

| # | Decision |
|---|---|
| [0002](0002-grill-code-is-standalone.md) | `grill-code` is standalone — it does not delegate to `code-review`/`audit` |
| [0003](0003-grill-code-learning-mode-uses-its-own-value-axis.md) | The learning mode scores on its own Value axis, not the defect priority matrix |
| [0005](0005-grill-code-defect-modes-report-strengths.md) | The defect modes report a capped list of Strengths, not findings only |

### `thegraph` and its siblings

**Lineage**

| # | Decision |
|---|---|
| [0019](0019-theflow-is-frozen-thegraph-inherits-by-copy.md) | `theflow` is frozen; `thegraph` inherits its rules by copy |
| [0034](0034-bindings-are-spent-at-the-first-build.md) | Bindings are spent at the first build, and `grill-the-graph` says which run it is on |

**The method/bound seam**

| # | Decision |
|---|---|
| [0042](0042-a-nodes-method-leaves-its-bound-stays.md) | A node's method leaves and its bound stays — twelve extractions under one seam |

**The node catalog** — every record here predates
[0071](0071-thegraph-is-four-skills-in-order.md), which deleted the nodes. Each
carries a banner saying what survived and where it went; several rules did, in the
skill that now does the work.

| # | Decision |
|---|---|
| [0030](0030-the-staying-nodes-absorb-their-reflexes.md) | The staying nodes absorb their reflexes, and an inventory that cannot say "yet" is not an inventory |
| [0032](0032-downstream-writes-a-candidate-at-proof-time.md) | `downstream` writes a candidate at `proof` time, because it never discovered anything |
| [0037](0037-placement-is-a-node-because-the-alternative-was-four-files.md) | Placement is a node, because spreading it over four files was the alternative |
| [0039](0039-the-traversal-is-a-run-level-statement-and-sweep-gets-a-slot.md) | The traversal is a run-level statement, and `sweep` gets the slot it never had |
| [0045](0045-the-issue-contract-is-thegraphs-schema-and-the-producer-lives-outside.md) | The issue contract is thegraph's schema, its producer lives outside, and the downgrade keys on who decided |
| [0047](0047-a-state-slot-declares-how-it-combines.md) | A state slot declares how it combines, and only the main thread writes one — amended twice: the column has a third value, `keyed`, and the body holds an address where it first held the entry |
| [0040](0040-the-peer-comparison-is-a-method-and-leaves-as-plat.md) | The peer comparison is a method, so it leaves as `plat` |
| [0062](0062-the-issue-contract-names-the-cases-and-the-comparison-keys-on-answered.md) | The issue contract names the cases, and the comparison that reads them keys on answered rather than on `human`, because a check that can only add a finding has no silent direction to fail in |
| [0064](0064-a-human-stop-asks-one-reply-at-a-time.md) | A human stop asks one reply at a time, because two skills in this repo gave opposite instructions for the same act and nine call sites resolved it one at a time; amended for #165: where the product offers no question tool, numbered questions in plain text and the turn ended stand in for it |
| [0067](0067-the-theflow-migration-path-is-gone.md) | The `theflow` migration path is gone, because a branch whose condition will not become true again is not a path — recoverable from `retired/theflow/` on request |
| [0068](0068-the-two-thegraph-working-specs-are-deleted.md) | The two `thegraph` working specs are deleted, reversing one line of 0065: a `Status: draft` document competes with the decision record that replaced it and loses, because only one of the two is maintained |

**Builds and artifacts**

Rules about what a `/grill-the-graph` build emitted. Both are **superseded by
[0071](0071-thegraph-is-four-skills-in-order.md)**, which deleted the queue one
gave an address to and the stamp the other graded: a build is now short prose that
grows by being appended to, compiled from nothing.

| # | Decision |
|---|---|
| [0036](0036-a-carried-build-gap-needs-a-durable-address.md) | A carried `build_gaps` entry needs a durable address, and the flush is two-way |
| [0041](0041-a-behind-stamp-with-no-missing-slot-is-informational.md) | A behind build stamp with no missing slot is informational, and there is no second stamp — amended: the stamp half has no implementation again |

**Testing**

| # | Decision |
|---|---|
| [0035](0035-a-mutation-is-confirmed-to-have-landed.md) | A mutation is confirmed to have landed before its count is read |

## Vacated numbers

| # | Where it went | Why |
|---|---|---|
| 0026 | [0042](0042-a-nodes-method-leaves-its-bound-stays.md) | four records of one rule — 0026 opened the seam, 0028 wrote it down, 0029 amended it, 0031 applied it seven more times. Reading any one of them gave a partial rule |
| 0028 | [0042](0042-a-nodes-method-leaves-its-bound-stays.md) | as above |
| 0029 | [0042](0042-a-nodes-method-leaves-its-bound-stays.md) | as above |
| 0031 | [0042](0042-a-nodes-method-leaves-its-bound-stays.md) | as above — and it says of itself *"the seam held for all seven without amendment"*, which is a log line, not a decision |
| 0038 | [0039](0039-the-traversal-is-a-run-level-statement-and-sweep-gets-a-slot.md) | a `plan` node that shipped and was reverted four days later — one decision with a wrong first attempt, not two. 0039 already restated the gap and the node's three defects; the rejected human-approval argument moved with it |
| 0061 | [0065](0065-this-repos-thegraph-build-is-retired.md) | two layers on one rule — a copy of build data is rooted and asserted, the build document included. 0061 rooted every artifact in the document; 0063 asked what the document itself was rooted in and answered that 0061's own two measurements were instances of its gap. Both subjects (`build_doc_check.py`, `slot_authority.py`, the slot audit) were deleted with the build, so reading either returned a wrong answer about this repository. **The rule they share is not vacated** — it is stated in `grill-the-graph` and 0065 restates what it covered |
| 0063 | [0065](0065-this-repos-thegraph-build-is-retired.md) | as above |
| 0046 | [0047](0047-a-state-slot-declares-how-it-combines.md) | a third property on invariant ② that shipped and was reverted the same day — the fourth call of one audit whose other three stand, so one decision with a wrong fourth attempt, not two. 0047 restates the gap it aimed at and the four defects that reverted it |

## Moved to `kihyun-work-skills`

These numbers belong to records that left with the NIT skills
([0078](0078-work-skills-move-to-their-own-repo.md)). They keep their numbers there
and are never reused here: 0004, 0006, 0007, 0008, 0009, 0010, 0011, 0012, 0013,
0014, 0015, 0017, 0021, 0023, 0043, 0044 — and the vacated 0016, 0018, 0020,
0022, 0024, 0025 that were folded into 0043 and 0044.
