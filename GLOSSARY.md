# kihyun-skills

A personal collection of Claude Code skills. Each skill is one self-contained
unit of agent capability; this repo is their single source of truth.

## Language

**Skill**:
A self-contained unit of agent capability — a folder containing a `SKILL.md`,
symlinked into `~/.claude/skills` to become active.

**Description**:
The frontmatter field the model reads to decide whether to reach for a skill on
its own. Two parts and nothing else: one clause saying what the skill does, and
a **Use-when clause** saying when to reach for it. Why the skill works the way it
does belongs in the body. A user-invoked skill's description is never read for
selection, so it is written for the person browsing slash commands instead.

**Use-when clause**:
The part of a **Description** that says when the skill applies — the sentence
that begins *"Use when"* or *"Use before"*.
_Avoid_: Trigger (a retired term for a countable condition, below)

**Declared dependency**:
What a skill says it invokes, in a `requires:` key in its own `SKILL.md`
frontmatter. The authoritative answer to *"what does this skill call"*, because
the author is the only one who knows. The platform ignores the key — measured
against `claude plugin details`, a skill carrying an invented frontmatter key
loads and lists at the same token cost as one without, while broken frontmatter
loses its description from the listing — so it costs nothing at runtime and is
read only by the gate.
_Avoid_: import, manifest (this is five lines, not packaging)

**Dependency reference**:
Prose naming a skill — *"the `X` skill"*, *"the method is `X`'s"*, *"invokes
`X`"*. It must resolve, to this catalog or to a **Declared external**. Found by a
small set of phrasings rather than by every backticked token, because seven names
in this repo are simultaneously skills and `thegraph` nodes — and because a
phrasing matches a *claim of reference* rather than a word, so `git`, `grep` and
`head` never fire while a name that resolves to nothing still does.

Scanned in every live skill's markdown **and in this repo's own scripts and
hooks** — not in `retired/`, whose frozen prose instructs no one. A script's error message naming a skill is an
**instruction** a reader follows now, not a record of what was once true, so a
dead name there is simply wrong — measured: `check_map.py` told the reader to run
the retired `checkup` skill, and nothing could see it.

**It is not the same question as a Declared dependency, and neither replaces the
other.** A reference asks whether a *name* resolves, which is what catches a name
going stale. A declaration asks what is actually invoked. The gap between them is
the **boundary reference** — *"don't do a rearchitecture (that's
`ki-improve-codebase-architecture`)"* — which names a skill in order to say it is
somebody else's job. It must resolve; it is **not** declared, since nothing calls
it (the `--resolve` check that once enforced this is gone, ADR-0066).
_Avoid_: dependency (unqualified — say which of the two)

**Lineage reference**:
One skill's prose naming where it came from — *"inherited from `X`"*, *"successor
to `X`"*, *"reuses `X`"*. The target is often **retired**, which is correct and
not a defect; what a live document must do is *say* so in the same paragraph, or
the pointer reads as current. Kept apart from a **Dependency reference** because
the two fail differently: one demands the target exist, the other demands it be
labelled dead.
_Avoid_: dependency (the distinction is the point), citation

**Declared external**:
A skill this repo's prose depends on that is not in this catalog, written down in
`docs/agents/skill-dependencies.md` with its **namespace** (`user` — installed
under `~/.claude/skills`; `platform` — bundled with Claude Code, invocable, no
file on disk), the upstream it came from, and an **identity** phrase a rename
does not change. *"Not in this catalog"* is not an error and never was; an
*undeclared* name is.
_Avoid_: dependency manifest (this is one list of three rows, not packaging)

**AFK agent**:
An autonomous agent that picks up an issue labelled `ready-for-agent` and
implements it with no human present.
_Avoid_: bot, worker

**Acceptance Gate**:
A skill that reviews an AFK agent's finished output, issues a verdict with a
recommended next action, and — once the user approves — executes that action
on the issue tracker.
_Avoid_: review agent (collides with the `ki-code-review` skill)

**Verdict**:
The Acceptance Gate's judgement of an AFK agent's output — one of **Pass**
(work accepted), **Rework** (the AFK agent missed something fixable),
**Respec** (the issue itself was underspecified), or **Escalate** (the work
needs a human).

### grill-code

> **Retired vocabulary** ([ADR-0058](docs/adr/0058-grill-code-is-retired.md)).
> The skill moved to `retired/` and is no longer installed. The terms below are
> kept because its three decision records still use them.

**Mode** (grill-code):
A selectable scan type that decides what `grill-code` hunts for. Four **defect**
modes — **security**, **common-component extraction**, **refactoring**,
**performance** — plus one non-defect **learning** mode that explains AI-written
code rather than faulting it. The user picks exactly one per session; the choice
changes both what the scan looks for and how its results are evaluated and scored
— each mode carries its own criteria.
_Avoid_: lens, type, filter

**Finding** (grill-code):
A single candidate issue a scan surfaces, before it is scored.
_Avoid_: issue, problem, hit

**Severity / Effort / Priority** (grill-code):
The scoring shape every defect mode shares. **Severity** (Critical / High /
Medium / Low) is how much the finding hurts if left unfixed; **Effort** (S / M /
L) is the cost to fix it; **Priority** is the rank derived from the two. The
non-defect **learning** mode does not use this shape — it scores each **Lesson**
on a single **Value** axis (Core / Notable / Nice-to-know) instead. The
*shape* is identical across the defect modes; the *criteria* for each rung are defined per
mode (security severity ≠ refactoring severity).

### thegraph / grill-the-graph

> **Former step names.** The four steps were `sounding`, `hew`, `plumb` and
> `docket` until they were renamed to [`read-it`](read-it/), [`make-it`](make-it/),
> [`check-it`](check-it/) and [`ask-it`](ask-it/). Nothing about them changed but
> the name — the old ones survive in decision-record bodies written before the
> rename, and this line is the only place that maps them.

> **Retired vocabulary** (ADR-0071). `thegraph` no longer has nodes, edges,
> decider labels or run state: the method is four skills in order plus the signals
> that interrupt it, and each skill holds its own conditions. The terms below are
> kept because a dozen decision records still use them and a reader of those needs
> them defined.
>
> **Node** — one unit of work in the graph, declaring what it read, what it wrote,
> who decided its exit, and whether it could be delegated. A repo's **Build** fixed
> which of them existed, so a project that published nothing had no downstream node
> rather than a step to remember to skip.
> **Edge** — the route from one node to the next, carrying a **guard**; one
> pointing backwards also carried a **bound**.
> **Decider label** — which of **code**, **AI** or **human** resolved a condition.
> The `code` ones were what a build extracted as scripts.
> **State** — what passed between nodes: an append-only local cache flushed to the
> issue at each node's exit. It existed because delegated nodes could not see the
> main thread's context.
> **Provenance** — the mark on an issue-contract entry saying whether a person
> decided it, it was read out of a spec, or its origin was unknown. Retired with
> `tickets`, its only producer (ADR-0069), and dropped from the contract itself in
> the rewrite.
> **Generated artifact** — a subagent or script a build compiled from its graph
> document. Nothing generates any (ADR-0070's commit and the rewrite around it);
> [`salvage`](salvage/) removes the ones older builds left behind.

**Catalog** (thegraph):
The `thegraph/` skill itself — the order its four steps run in, the signals that
interrupt that order, and the habits that hold throughout. **One file.** It calls
skills and holds no method of its own; everything it once carried as node
contracts, a state model and a build contract now lives in the skill that does
the work. Installed by symlinking the directory, so every repository reads the
*same* file rather than a copy. Its counterpart is the **Build**, which is per
repository.
_Avoid_: the skill, thegraph (ambiguous — the skill, the method, or the file)

**Run sheet** (thegraph):
What one run keeps of itself while it lasts: each step checked off as it ends, a
note each step leaves the next (*"only docs changed — prose checks"*), and what is
carried for a person until `ask-it` settles it with them or under the **Run
agreement**, whose values its **Answers** hold. It names the issue
it belongs to, so a later run on the same issue can find one left behind and ask
whether to pick it up — twice over: as **issue**, the issue and its title as a
person reads them, and as **source**, the issue's address in a form a program can
follow (the tracker's number, or the issue file's path). Its **stand-ins** line
carries `read-it`'s **Stand-in** list for the steps after it. Before its run folder is
made, the run reads the repository's other sheets for another live run and asks
on one (the start check). Its **commits** line lists, as they land, the commits the
run makes that no `## Children` line names, which `ask-it` holds the push
against together with those lines, so a run that commits keeps its sheet until
the push. **It lives only as long as the run**, outside any
repository; deleting it at the end loses nothing that has not already reached a
person. Not a record — the records stay where they were: decision records, the
tracker, the commit. Its readers besides the run: `thegraph-panel`, which works
out the run's chip, the children and the issue from it, and draws the pane; and
through the panel `path-band`, which draws that chip (ADR-0099).
_Avoid_: run state (the retired sixteen-slot ledger, ADR-0071), todo, progress
file

**Run record** (thegraph):
What a run writes down as it happens for its **Run page**: each step, review,
finding, commit, question and answer, a line each with the time the script wrote
it. It is beside the **Run sheet**, named after it, and deleted with it
(ADR-0107).
_Avoid_: log (a product's own transcript, which nothing here reads), the record
(`check-it`'s list of the files there before the run)

**Run page** (thegraph):
The one HTML file a run leaves: what was decided, by whom, on what evidence and
what followed from it. A script makes it from the **Run record**, and it outlives
the run (ADR-0107).
_Avoid_: closing report (the text a run ends with), dashboard

**Grilling page** (ki-grilling):
The one HTML file of a grilling session that had a question whose options open
different further questions, or questions on how one screen looks: while asking,
what follows from each option, in words or on a **Mock-up**; at the end, what was
decided and how the decisions connect. It is kept beside the **Run
pages** and never published (ADR-0110).
_Avoid_: run page (a `thegraph` run's), prototype (`ki-prototype`'s)

**Mock-up** (ki-grilling):
One drawing of a screen on the **Grilling page** that takes the answers to every
question about that screen at once and changes with each option chosen. It is seen,
not run, and its parts can be combined; separate designs to choose between are
`design-it`'s variants (ADR-0110).
_Avoid_: prototype, variant (`ki-prototype`'s and `design-it`'s)

**Run agreement** (thegraph):
The person's one answer at the confirm stop that settles four things for the
whole run: push and close, review findings left unfixed, problems outside the
scope, and the servers and other machines it may use. What it covers is done and
reported; what it does not is asked (ADR-0106). An **Auto run**'s holds more
values, and what it does not cover waits for the end.
_Avoid_: auto run (a run that asks nothing between its start and its end), permission
mode (what a worker's CLI may run; not part of it, and everything unless `non-skip` is
typed, ADR-0109)

**Auto run** (thegraph):
A run started with the word `auto`: every answer is taken at the start, what
comes up later is decided on evidence or left for the end, and an issue that cannot go
on is left out while the others finish (ADR-0108). `read-it` says which issues can run
so; one that only waits on a choice runs so once the person has chosen (ADR-0109).
A run without the word is an **ordinary run**.
_Avoid_: auto mode, `auto` alone (also the name of a Claude Code permission mode)

**Stand-in** (thegraph):
What a repository already holds to measure something in place of a person — a
demo world, a capture mode, fakes, recorded fixtures — as it names them in its
**Guidance files** and `docs/agents/*.md`, and nowhere else: not guessed from code,
not remembered. `read-it` returns them as one `stand-ins` line (name, what it
measures, what it cannot reach, its command, whether it opens a window);
`check-it` and `ask-it` match an item that would reach a person unmeasured
against it, and a match runs only on the person's yes (#153), which an **Auto run**
takes at its start; under the
**Run agreement** a leftover finding is filed with the command instead.
_Avoid_: fake (one kind of stand-in), test double (make-it's sense, a seam in a test)

**Guidance files** (read-it):
A repository's root `AGENTS.md` and its Claude file (`CLAUDE.md` or
`.claude/CLAUDE.md`), where it writes its rules down for agents. How a skill
reads a rule from them and writes one to them is `read-it/guidance.md`, and
nowhere else; which product loads which file is `ki-setup`'s (#161).
_Avoid_: CLAUDE.md (one of the files), instructions file (the user-level file
under `~/.claude`)

**Cluster run** (thegraph):
A `/thegraph` run over an **Anchor**'s open sub-issues, decided by the tracker
rather than by an argument: the four steps once per child, in blocking order,
in one session, with one confirm stop at the start and `ask-it` at the end, the
push going through the last one (ADR-0088, ADR-0089) and the **Run agreement** taken at that stop. Its **Run sheet** lists the children without checkboxes.
_Avoid_: batch (the word for what reaches a person at `ask-it`), epic run

**Conductor** (thegraph-herdr):
The session a person invoked `/thegraph-herdr` in and talks to. It runs `read-it`,
the one confirm stop and `ask-it`, writes the **Run sheet**, and hands each issue
to a **Worker**, one at a time (ADR-0098), on whatever model the person runs it
(ADR-0109). Its chip on `path-band`'s line carries
its children, each live worker a button that brings that worker's tab to the front
(ADR-0099).
_Avoid_: orchestrator, parent (the `hc` field that names it, not the role)

**Worker** (thegraph-herdr):
One interactive agent in its own `hc` terminal, named `tg-<run id>-<slug>`, for
one issue of a **Conductor**'s run. It runs `make-it` and `check-it`, commits
locally and reports with `hc send`; every question goes through the conductor
(ADR-0098). `thegraph-panel` recognises a worker's session by that terminal name,
with no prompt, and its chip gets a button back to the conductor (ADR-0099).
_Avoid_: AFK agent (no person is present for one; a worker's person is one tab
away), child (the issue, not the terminal)

**Build** (grill-the-graph):
One repo's answer to what a person already knows and no file in it states —
in practice the outside sources the project is built against, each marked what it
informs, how it is reached and whether it binds. Short enough to read whole.
**It grows by being appended to** when a run needs something nobody wrote down,
and is rebuilt only when the maintainer asks (`/grill-the-graph init`) and
approves the overwrite. There is no stamp. Run again on a repo that has one,
`grill-the-graph` updates what setup installed and keeps the build (ADR-0085).
_Avoid_: bindings (the input format of the retired `theflow`, gone since
ADR-0067), config, compiled graph (there is no graph)

**Contributor mode** (grill-the-graph):
Setting a repository up for `thegraph` when its conventions are not the
maintainer's: the repository that receives the PRs is someone else's, and its own
guidance and merged PRs govern how code and comments are written. Setup commits
nothing there. The other case — the maintainer's own repository — has no name; it
is the default.
_Avoid_: fork mode (a fork is how the change travels, not what decides the mode),
read-only mode

**Issue contract** (thegraph):
What one **issue** is expected to supply before work starts, as against what a
**Build** supplies about the repository. The split is the scope of the answer: the
build answers what is true of this repo until someone changes their mind, the
contract answers what is true of this change until it merges. Six slots, read by
[`read-it`](read-it/) at the start and reported when it stops for confirmation.
**A ticket answering none of them is the ordinary case, not a defect** — the
method ran that way before the list existed. An answer is a starting point rather
than an authority: it saves looking the value up and settles nothing, and a later
step finding the code disagreeing follows the code.
_Avoid_: Build (the repo-scoped one), Brief (what `check-it` hands to `lens`),
spec (the upstream document a contract is transcribed *from*)

**Grade** (lens):
The disposition attached to each finding — `CONFIRMED`, `UNADJUDICATED`, `INERT`,
or `DELIBERATE`. A grade **routes** a finding; it does not discharge it. Owned by
`lens`; [`check-it`](check-it/) decides where each grade goes next, not what
the grades are.
_Avoid_: Verdict (the Acceptance Gate's term)

**Reviewer** (thegraph):
The fresh agent [`check-it`](check-it/) starts on every change, unless the
person removes it at the confirm stop. It reads the whole diff, the issue and
the repository's records, and goes through five items, each applied where the
diff triggers it: correctness, whether the change does what the issue asked,
whether it keeps what the repository wrote down, security where untrusted
input reaches it or it handles authentication, permissions or secrets, and the
comment rule where it adds or changes a comment or suppression. Its brief is
[`check-it/reviewers/reviewer.md`](check-it/reviewers/reviewer.md); it edits
nothing, and the **Proving agent** reproduces its findings
([ADR-0102](docs/adr/0102-check-it-reviews-are-a-catalog-chosen-per-change.md),
amended on 2026-12-15). What the change left out against its siblings is
`lens`'s, and whether it re-makes what exists or is built well for maintaining
is the **Refactoring reviewer**'s, not its.
_Avoid_: review agent (see the Acceptance Gate); spec and rules reviewer, bug
reviewer, security reviewer (the separate reviews it replaced); `/review` and
`/security-review` (the bundled commands `check-it` ran before #105)

**Refactoring reviewer** (thegraph):
The fresh agent [`check-it`](check-it/) starts to ask whether the change re-makes
what the repository has, could be simpler, wastes visible work, is too general or
too narrow, or is hard to maintain. Each finding gives a file, a line and its
cost. Its brief is
[`check-it/reviewers/refactoring.md`](check-it/reviewers/refactoring.md); it
edits nothing, and the **Proving agent** reproduces its findings. Like `lens`, it
runs where a code change carries risk, or where the person adds it at the confirm
stop ([ADR-0102](docs/adr/0102-check-it-reviews-are-a-catalog-chosen-per-change.md),
amended on 2026-12-23).
It reads the **Refactoring standard** and marks a proposal the standard settles
against rather than leaving it out (#150).
_Avoid_: design reviewer (read as a review of a screen); `/simplify` (the
bundled command `check-it` ran before #105, which applied its own fixes)

**Refactoring standard** (thegraph):
A repository's `docs/agents/refactoring.md`: one line per refactoring choice the
person made, with its reason and the issue it came from. `grill-the-graph` makes
it empty, `ask-it` adds only the lines the person keeps from what they dropped or
accepted in its list of findings, and the **Refactoring reviewer** reads it
(#149, #150).

**Proving agent** (thegraph):
The fresh agent [`check-it`](check-it/) starts last of its reviews. It reproduces
each finding of the **Refactoring reviewer**, the **Reviewer** and `lens`, and returns each as
*passed*, *dropped* with why, or *unproven* for a person where no run here can
show it. Its brief is
[`check-it/reviewers/proving.md`](check-it/reviewers/proving.md) ([ADR-0102](docs/adr/0102-check-it-reviews-are-a-catalog-chosen-per-change.md)).
_Avoid_: finding vote (the name before it was decided to reproduce rather than vote)

**Brief** (thegraph):
The three kinds of thing `lens` needs, named in
[`check-it/reviewers/lens.md`](check-it/reviewers/lens.md), which
[`check-it`](check-it/) puts in its prompt — this repo's siblings, the reference
implementations, and **what this project diverges from on purpose**, read from
the decision records where each divergence's own record lives. The file names
the kinds; `lens` finds this change's instances of each itself, since nothing
hands them over per change. None of the three is where `lens` would look, which is why assembling it
belongs to the caller while reading it belongs to the method. A fourth used to sit
here, a tie-breaker for what wins when prior art and this project disagree; it was
one sentence for a whole repository, which is either a truism or wrong case by
case, and it now lives as a habit with the records governing any clash they have
already settled. The **Reviewer** gets a brief of its own: the whole diff, the
issue, the repository's records, and its five items as `check-it` words them.
_Avoid_: Build (the repo-scoped one)

**Design brief** (design-it):
What a new screen is for, confirmed by the person before any variant is drawn:
its job, who reaches it and in what situation, the one thing they must do and
how success would show, the real content at minimum, typical and maximum, the
states that matter, scope, constraints, taste in words, and what stays open.
[`design-it`](design-it/) writes it and `ki-prototype` builds to it.
_Avoid_: Brief (what `check-it` hands to `lens`), spec

**Anchor** (read-it):
The issue holding a cluster's suspected shared root. Its body is a **hypothesis**,
not a finding — falsifying it is the more valuable of the two outcomes. Its roster
is the tracker's subtree, never a list in the body.
_Avoid_: Spine (the retired skill's name, ADR-0090. The anchor is
the *issue*, and what a run knows about the cluster is `read-it`'s cluster read), Root (the claim the
anchor makes, which the anchor is not), **Map** (see below — `ki-wayfinder`
calls a parent issue with child tickets "the map", which is this thing under a
word this repo has already spent)

**MAP** (grill-map):
A repo's linked note graph, answering *"if I touch this, what else moves?"*
(horizontal) and *"what decision is this derived from?"* (vertical). A
**document**, never a tracker artifact. `grill-map` authors one (rewritten to
read the repo; its first version is retired, ADR-0082); `thegraph`'s
[`read-it`](read-it/) **reads** one where the repo keeps one — which is the
only relation between the two, and why a repo that keeps no MAP has no `map`
read rather than a step to skip.
_Avoid_: index (a MAP is a dependency graph, not a list of docs), taxonomy
(territories overlap many-to-many on purpose), **Anchor** (that is an *issue*;
`read-it` draws exactly this line — *"the anchor is the issue
half of the context; a territory map holds the half a ticket structurally cannot
carry"*)

**Out** (ask-it):
One of the four dispositions a search before filing returns — already owned, conflicts with,
shares a root, or nothing. **The conflict out cannot be found by a query**, so an
empty search has ruled out the first, not all four.
_Avoid_: Grade (a lens's term), Verdict (the
Acceptance Gate's)

**Column** (ask-it):
One of the five things every candidate carries before it may be presented:
measured, from, tracker, done already, still the plan. A fallback wording is an
answer; a blank is not. Seven until `envelope` was absorbed into `ask-it`
(ADR-0089).
_Avoid_: Slot (retired `thegraph` vocabulary — a column is a presentation field)

**Trigger** (retired — `promote`):
One of five observable conditions counted across a cluster. **One is bad luck;
two or more is a rule nobody wrote down.** The skill that counted them is
[retired](retired/promote/) (ADR-0070) and the `triggers` state slot went with
it. The bar survived in `sift` for the `SYSTEM` disposition, and `sift` is
retired and deleted too (ADR-0075), so nothing live states it.
_Avoid_: Guard (an edge condition in thegraph), Signal (informal usage
elsewhere — a trigger is countable, a signal is noticed)

**Corpus** (lens):
One body of material a pass reads end to end — this codebase's siblings, or the
named prior art. **Never split between readers**: two readers on halves buy
coverage while calling it independence. A second reader takes the same corpora
with an opposing stance.
_Avoid_: Reference (one *kind* of corpus, and also the name of the step that
fetches it), Source class (the build's term for what `reference` fetches)

**Candidate** (thegraph):
Anything headed for the maintainer's batch — a deferral, a lens's residue, a
follow-up, an unreproduced observation, a correction the person made (a check
candidate when it repeats, a rule to record when it is the first). Never filed unasked, the **Run agreement** being a yes to a
kind of item, and presented or filed with
every **Column** filled. In a cluster run it takes one answer that settles its
filing, scope and timing together (ADR-0089).
_Avoid_: Finding (grill-code's term for a pre-scoring scan hit; here a finding is
what a lens returns and a candidate is what reaches a human), Gap
(unexported-archives' file-based notion).

### make-it's test bar (from `redden`, retired, ADR-0090)

**Bar** (make-it):
One of the three mechanical checks the test-trust gate runs on an assertion —
discriminating power, right reason, mutate-the-predicate, the third only where
the change adds or alters a condition. Each is *run*, never reasoned about.
_Avoid_: this word as a threshold. thegraph's **two-trigger bar** and
**anti-cascade bar** are counts something must exceed; a test Bar is an
experiment you perform. Qualify whenever both are in play. Also avoid **Gate**
for a single Bar — the gate is all three plus the classification.

**Named mutation** (make-it):
The specific change made in order to *fail* an assertion: the fix turned off, the
guard removed, the predicate swapped for a plausible differently-wrong one. Named
before it is run, because "something went red" is not evidence that the right
thing did.
_Avoid_: Mutation testing (the tooling category — `make-it` names one mutation per
assertion by hand and runs it; it does not sweep a mutant space)

**Pattern** (make-it):
One of the five explanations for a mutation that should have reddened an
assertion and did not — shared wrong model, surface ablation, vacuous window,
proxy condition, self-drawn fixture. Each names its own repair.
_Avoid_: Anti-pattern (a thing to stop doing; a test Pattern is a diagnosis of
why a proof is blind), Finding (a lens's term in thegraph), Trap (thegraph's
`check-it`'s term for a project's own tautological check, which nothing lists —
name each one in the decision record it belongs to as you meet it)

### plat

**Peer** (plat):
A named, human-confirmed repository in the same category, read as prior art for
how a tree is laid out. The skill proposes candidates with evidence; the
maintainer confirms the set, because a builder that picks its own peers has
invented the authority it then defers to. Named and kept by name — never stored,
since a copy of somebody else's tree is a derivable fact that rots.
_Avoid_: this word for a **wire peer** — the other side of a protocol, as in a
round-trip proof. Both senses are live in this repo; qualify whenever both are
in play.

**Tree rule** (plat / thegraph):
Which directory holds which files, stated as **concrete paths** and keyed on one
property a script can check against a diff. Ownership — which module a file
belongs to — is one such property; **visibility** (does the barrel export it) and
**element-tree dependence** (does the test drive the public widget) are others of
equal standing, and a repo may keep several axes at once, each yielding its own
check. Written as a layout rule in a guidance file, `GLOSSARY.md` or a decision
record, it is what `make-it` places a new file by and what `check-it` matches the
diff's added and moved files against, which is why a rule stated as a layer name is not one —
it cannot be matched against a diff, and a directory nobody named is a directory
nobody owns.
_Avoid_: Layout (the thing the rule describes, not the rule), Structure (the
routing habit's word for the *kind* of decision this is), "which directory owns
what" as the definition — it is one axis, and the first real run found two rules
it cannot express

**Difference** (plat):
One respect in which this project's tree and the confirmed **Peer**s' differ,
judged by **role rather than name** — a different name for the same role is not
one, and the same name for two roles is the one that bites. Each lands in exactly
one of three: **adopt**, **deliberate divergence**, or **unclassified**. The
role-not-name test binds **our own tree too**, not only the comparison: a split
suspected from filenames is confirmed by opening the files and counting.
_Avoid_: Finding (a lens's term in thegraph), Divergence unqualified (the
deliberate-divergence list is one of the three buckets, not the set)

**Unclassified** (plat):
The bucket for a **Difference** nobody has decided — drift wearing a rule's
clothes. It is the pass's output rather than its residue, and it is left visible
rather than settled by majority, because majority is evidence, and authority is
this project's own measured reason or, where none settles it, the maintainer's
call.
_Avoid_: Open question (implies it is waiting on information; this is waiting on
a decision), Gap

**Herdr-app mod**:
A JavaScript panel the Herdr app loads from `~/.config/herdr-app/mods/`, kept in
`herdr-mods/` and linked by
`scripts/install-herdr-mods.sh` (ADR-0101). It runs inside the Herdr window, not in
a Claude session.
_Avoid_: mod alone where a Claude Code mod (`mods/`) could be meant

**Chip** (session-restore):
The small kept Herdr window `session-restore` shows on the layout it was opened on,
where the person drags it to a corner once. It shows how long ago the save was made as a dot and a label, and unfolds the
Sessions panel above itself when pressed ([herdr-mods/README.md](herdr-mods/README.md)). Not the run's chip on
`path-band`'s line.
_Avoid_: badge, button (it is a window of its own), widget

**Save** (session-restore):
The one file `session-restore` writes, `session-restore.json`: the Claude sessions
live terminals held when Save was last pressed, replacing what it held before. Nothing
writes it by itself, so after a reboot it still holds what was open at the last Save.
_Avoid_: restore list (gone on 2026-11-23, [docs/research/session-restore.md](docs/research/session-restore.md)), history, backup

**Working location** (path-band):
Where the session is working, as `path-band` shows it: the worktree's name
inside a worktree, otherwise the repository's name, and the path relative to it.
Outside any repository it is the path shortened with `~`. It is read from
`$.session.cwd()` when the session starts and on `/clear`, `/resume` and `/branch`,
and not again: a later `cd`, `/cd` or worktree move does not move it (ADR-0081, as
amended on 2026-12-15). While a thegraph run is open, the run's chip follows the branch: the
issue the commits are for, the step at hand and, for a conductor, its children. It
is `thegraph-panel`'s value, read with `$.state.get` (ADR-0099).
_Avoid_: cwd (the absolute path it is read from — not what is shown), session root
(the engine's `$.session.root()`, which a shell `cd` does not move)

### create-formal-verification-skill

**Guard** (create-formal-verification-skill):
A condition in the code a verify skill covers that decides a branch: an early
return, a check before a write, a comparison that lets a case through. Each one
is broken on purpose to see which property catches it, and the result is a row
of the verify skill's guard table (#101); `maintain-formal-verification-skill`
runs again only the guards a change added or changed (#107). The retired
`thegraph` sense, an edge's condition, survives only for reading old records.
_Avoid_: check (the verify check is the whole run, not one condition)

**Verify skill** (create-formal-verification-skill):
The project-local skill `create-formal-verification-skill` leaves in a target
repository: how to tell whether a change touches the verified code, the one
command that reruns the check, the files and functions it covers, its guard
table (each guard in the covered code with the property that catches it, or
`uncovered` with the reason, #101) and the commit it was last confirmed at.
`maintain-formal-verification-skill` brings one back in line with the code.
`check-it` runs its check as part of its project checks (1), unasked, where a
diff touches a file its coverage record names (#102, #105).
Its agent reads each result from the checker's own output itself (#100, #113).
_Avoid_: verification skill (ambiguous with the two skills that write and maintain one)

**Vendored skill**:
A skill folder copied from another catalog, with an `UPSTREAM.md` that records
the source repository, the commit it was copied at, and every change made
since. `create-formal-verification-skill` and `maintain-formal-verification-skill`
are vendored from pstack at `e1cc031` (#78) and keep upstream's folder paths;
`statechart`, vendored with them, is retired (#113). The seventeen folders in
`ki-skills/` are vendored from mattpocock/skills, renamed `ki-<name>` and
brought up to later upstream commits by hand with `sync-ki` (#135), and are what this catalog calls in place of the upstream skills,
which are no longer installed (#133, #137, ADR-0105);
their `UPSTREAM.md` maps each folder to its upstream path, so either kind can be
compared with later upstream commits.
_Avoid_: fork (the folder is a pinned copy with recorded changes, not a
diverging line of development)

### clean-it

**Ledger** (clean-it):
The list of what a run made outside the change, one line per item written when
the item is made: its path, who made it, what it is, and when it is to go. It is
only appended to, being shared by every agent of the run: a deleted item gets a
line of its own, `<path> | deleted, <size>`, and the lines are read together by
path (#138). Where it lives is `clean-it/RULES.md`'s.
An item with no `deleted` line is what is still on the disk; a ledger found after its run is a run that did not end
(ADR-0103).
_Avoid_: run state (the retired sixteen-slot store, ADR-0071), manifest

**Run folder** (clean-it):
The one folder everything a run makes goes under, each step in a folder of its
own inside it; where it is, `clean-it/RULES.md` says. Its path is what deletes it
at the run's end and what tells the run's processes from the person's
(ADR-0103).
_Avoid_: scratch folder (any folder a probe writes to), temp folder

**Owner marker** (clean-it):
A `.made` file holding the ledger line, at the top of a folder a step had to
make directly in the OS temp folder. `clean-it` finds such a folder by it and by
nothing else (ADR-0103).

## Relationships

- An **AFK agent** produces work in response to one **issue**; the
  **Acceptance Gate** judges that work against the same issue.
- Each **Verdict** maps to a triage outcome: Pass → issue closed; Rework →
  `ready-for-agent` re-applied; Respec → `needs-info`; Escalate →
  `ready-for-human`.
- The **Acceptance Gate** is distinct from the **`ki-code-review` skill**: `ki-code-review`
  only produces a two-axis report; the Acceptance Gate adds the verdict, the
  next action, and — on approval — its execution.
- **A Dependency or Lineage reference resolves against three places**: this
  catalog, `retired/`, and the **Declared external** rows in
  `docs/agents/skill-dependencies.md`. Nothing checks this — `check-skills.py`
  did, and [ADR-0066](docs/adr/0066-there-are-no-gates.md) deleted it, taking
  with it the only layer that could see an **upstream** rename by reading
  `~/.claude/skills`. That is what silently killed the Acceptance Gate when
  `review` became `code-review`, and it is unwatched again. Name resolution
  alone is not enough in
  either direction — `review` is *still installed* beside its successor, so the
  name resolves while the dependency is dead, and `artifact-design` is
  platform-bundled with no file on disk, so the name resolves nowhere while the
  dependency works. That is why a Declared external carries a **namespace** and
  an **identity**, not just a name.
- **`thegraph` reads two things at the start of a change** — the **Issue
  contract** for this change, the **Build** for this repository — and both are
  read by [`read-it`](read-it/) rather than by `thegraph` itself.
  `grill-the-graph` writes the second. **The first has no producer of this
  catalog's own**: `tickets` filled it and is retired
  ([ADR-0069](docs/adr/0069-tickets-is-retired.md)), so a contract is written by
  hand or by a slicer such as `ki-to-tickets`, a copy of upstream's, or not at all — and a ticket answering none of it
  was always the ordinary case, never a gap. Neither producer could ever be part
  of the method itself: one spec fans out to N tickets and N runs, and a method
  that authored its own acceptance would be restating its own words (ADR-0045).
- **An answer in the contract is a starting point, never an authority.** It saves
  looking a value up and settles nothing; a later step that finds the code
  disagreeing follows the code. The one exception is a call somebody watched the
  maintainer make, which is theirs to reverse and is carried forward as theirs.
  The provenance marks that encoded this are retired with their only producer
  (ADR-0069), and the asymmetry they existed for survives as the rule: **a settled
  call re-opened is loud; a call wrongly treated as settled is silent.**
- **[`grill-map`](grill-map/)** authors a **MAP**; [`read-it`](read-it/) reads one where
  the repo keeps one. The same setup/execution split as the two below, with one
  difference worth stating: `grill-map` is **standalone** — a MAP is worth having
  on its own, and the read is worth nothing without one.
- **`ki-wayfinder`, this catalog's copy of an upstream skill, calls a parent issue
  holding child tickets "the map".** In this vocabulary that is an **Anchor**, not a **MAP** — one is an
  issue, the other a document, and the collision is with a word `thegraph`
  already spends elsewhere. Read it as an Anchor when it arrives: its children
  are the roster `read-it`'s cluster read queries, and its *"Decisions so far"* index is contract
  material — the one place the two vocabularies actually have to meet. That
  material had a reader in `tickets` until
  [ADR-0069](docs/adr/0069-tickets-is-retired.md); the meeting point is still
  there, with nothing standing at it.
- **`grill-the-graph`** produces a **Build**; **`thegraph`** executes changes
  against it. The builder reads the executor's schema at runtime rather than
  copying it.
- **`thegraph`** succeeds **`theflow`**, retired and no longer installed
  (ADR-0027), along with `grill-the-flow`. The migration path that read their
  output — `docs/agents/theflow.md` as a build input — went too
  ([ADR-0067](docs/adr/0067-the-theflow-migration-path-is-gone.md)): a build now
  derives from the repository. A repo still holding that file is told so, and
  `salvage` clears it when run ([ADR-0096](docs/adr/0096-salvage-clears-a-left-theflow-md.md)).
- **`thegraph` calls skills and holds no method of its own.** Its four steps each
  invoke the siblings that own the work, and run the method inline while saying so
  where one is not installed (ADR-0042):

  | Step | What it calls |
  |---|---|
  | [`read-it`](read-it/) | `firsthand` (`spine` absorbed, ADR-0090) |
  | [`make-it`](make-it/) | `ki-tdd` (`redden` absorbed, ADR-0090); `design-it` for a new screen (ADR-0097); `encode-it` for a check-adding change (#80); `ki-writing-for-agents` for a skill, an agent definition or an instruction file |
  | [`check-it`](check-it/) | `lens`, `sweep` (#75); its own reviewer and refactoring reviewer, each a fresh agent (ADR-0102, #105; the reviewer holds what its spec and rules, bug and security reviewers and `comment-it` held, ADR-0102 amended on 2026-12-15) (`bare` and `boundary` absorbed, ADR-0090; `assay` and `silt` absorbed, ADR-0092; the proving agent, ADR-0095, ADR-0102) |
  | [`ask-it`](ask-it/) | — (`envelope` and `byartifact` were absorbed, ADR-0089) |

  The seam is the same every time: **a method governs work of its kind anywhere;
  what only means something inside one change stays with the step.** What each
  step keeps is what no sibling answers — `read-it` the restatement and the
  route, `make-it` the signals that only appear while writing, `check-it` **whose a red
  or a defect is**, `ask-it` the grouping by disposition.
- **`plat` is nobody's sibling any more.** The peer comparison passes the same
  seam test — *"compare a repo's layout against named peers and decide what to
  adopt"* governs work of its kind anywhere — and it used to fill two slots for
  `grill-the-graph`. Neither slot exists: a build holds the folder-structure
  reference and nothing else about layout, and `make-it` reads the tree, any declared
  rule and that reference together when a file needs a home. **Nothing invokes
  `plat`; a person runs it when the tree itself is the question** (ADR-0040 stands
  as the reason it is a separate skill).
- **A release's obligations are discovered by the proof, not by a later step**
  (ADR-0032). Linking the build into a real consumer already broke the tests that
  pinned the old bug, and that break *is* the list — so `ask-it` composes a
  **Candidate** dated by the release rather than performing a migration after it.
  Writing it while the evidence is in front of you is the point: the obligation is
  dated by the release, the knowledge is not, and after the merge the one person
  who could say whether a workaround was bug-avoidance has stopped looking.
- An extraction can also **surface a build value**, and the same move can later
  take it away. `boundary` (retired, ADR-0090) asked which layer can be correct and cannot know what the
  layers are, so the project's **seams** had to be named as something somebody
  supplies — they were in the build's schema while being absent from the
  invariant/build split, which is how a value stays answerable while reading as
  unowned. An extraction that leaves a question with no named answerer is not
  finished. The seams are now read from the **Guidance files**, the only place a
  repository states its own identity, and a build that asked for them was asking a
  question its answerer could draft.
- **Every step and every sibling is model-invoked while `thegraph` is
  user-invoked**, and that is forced rather than chosen: a user-invoked skill can
  reach a model-invoked one but never another user-invoked one. It also matches
  what each is for — a check that fires when a test is written beats one fired
  when somebody already suspects it.

## Example dialogue

> **Dev:** "The AFK agent finished issue #12 — do I just run the `ki-code-review`
> skill on the branch?"
> **Maintainer:** "`ki-code-review` tells you *what's wrong*, but it stops at a
> report. The **Acceptance Gate** reads that, decides pass or rework, and — if
> you approve — bounces the issue back to the AFK agent with fix notes or
> escalates it to `ready-for-human`."

## Flagged ambiguities

- "review agent" was used to mean both the existing **`ki-code-review` skill** and the
  new **Acceptance Gate** — resolved: these are distinct. `ki-code-review` reports;
  the Acceptance Gate judges and acts.
- "worker" is what an **AFK agent** is told to avoid being called, and it is also the
  **Worker** of a `thegraph-herdr` run — resolved: the word means only the latter.
  A worker has a person one tab away; an AFK agent has none.
