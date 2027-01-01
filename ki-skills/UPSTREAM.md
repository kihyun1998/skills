# Upstream

Sixteen of the seventeen skill folders here started as verbatim copies of folders under
`skills/` in https://github.com/mattpocock/skills at commit
`abeeaf95660ba9e8b7c753eb38f441ca707a8823` (2026-11-19 13:34 +0000), copied on 2026-11-23 (kihyun1998/skills#133); `ki-wayfinder/` and
`ki-improve-codebase-architecture/` from the same commit on 2026-11-24 (kihyun1998/skills#137).
`LICENSE` is that commit's `LICENSE` (MIT, Matt Pocock).
`ki-teach/` was copied from commit `3e16bfa` below on 2026-12-07
(kihyun1998/skills#134): `teach` was the one upstream skill named in this
maintainer's repositories with no `ki-` copy, and `ki-setup` turns the names it
finds into `ki-` names.

On 2026-12-07 all sixteen were brought up to upstream commit
`3e16bfae7f8810fc16e49adce5e7fe0773c79762` (2026-12-06 19:35 +0000), except the one
file kept back below. On 2026-12-22 all seventeen were brought up to
`6634aff3416b6cd9cc6ac825ab68349096ff35eb` (2026-12-19 08:54 +0000), the commit the
rest of this file compares against, with the same exception.

| Here | Upstream |
|---|---|
| `ki-tdd/` | `skills/engineering/tdd/` |
| `ki-pr/` | `skills/engineering/pr/` |
| `ki-to-spec/` | `skills/engineering/to-spec/` |
| `ki-grilling/` | `skills/productivity/grilling/` |
| `ki-domain-modeling/` | `skills/engineering/domain-modeling/` |
| `ki-prototype/` | `skills/engineering/prototype/` |
| `ki-research/` | `skills/engineering/research/` |
| `ki-writing-for-agents/` | `skills/productivity/writing-for-agents/` |
| `ki-code-review/` | `skills/engineering/code-review/` |
| `ki-triage/` | `skills/engineering/triage/` |
| `ki-grill-with-docs/` | `skills/engineering/grill-with-docs/` |
| `ki-to-tickets/` | `skills/engineering/to-tickets/` |
| `ki-codebase-design/` | `skills/engineering/codebase-design/` |
| `ki-setup/` | `skills/engineering/setup-matt-pocock-skills/` |
| `ki-wayfinder/` | `skills/engineering/wayfinder/` |
| `ki-improve-codebase-architecture/` | `skills/engineering/improve-codebase-architecture/` |
| `ki-teach/` | `skills/productivity/teach/` |

They are this repository's own copies, and the skills this catalog calls; the upstream
skills are no longer installed, and mattpocock/skills is kept as a reference only
([ADR-0105](../docs/adr/0105-the-catalog-calls-the-ki-copies-and-upstream-is-reference-only.md),
which amends [ADR-0104](../docs/adr/0104-ki-skills-are-own-copies-beside-the-upstream-skills.md)).
Once a file here is changed for any other reason, say what changed and why below,
so the copy can still be compared with upstream.

To see what upstream changed since:

```sh
git clone --filter=blob:none --no-checkout https://github.com/mattpocock/skills.git matt
git -C matt log --oneline 6634aff..origin/main -- skills/engineering/tdd skills/engineering/pr skills/engineering/to-spec skills/productivity/grilling skills/engineering/domain-modeling skills/engineering/prototype skills/engineering/research skills/productivity/writing-for-agents skills/engineering/code-review skills/engineering/triage skills/engineering/grill-with-docs skills/engineering/to-tickets skills/engineering/codebase-design skills/engineering/setup-matt-pocock-skills skills/engineering/wayfinder skills/engineering/improve-codebase-architecture skills/productivity/teach
```

## Changes from upstream

Every file not listed is byte-identical to `6634aff`. A listed file with nothing
after its path differs where a copied skill names itself or another of the seventeen,
and only there, so the set calls
itself and not the upstream skills: the `name:` line, and each such name as a
slash command, in backticks, or as the name given to the Skill tool, is the
`ki-` name (`setup-matt-pocock-skills` is `ki-setup`). Prose, titles and
`agents/openai.yaml` display names are as upstream.

A bullet that ends in a kind differs otherwise, and a paragraph after the list
names its file with the reason. The kinds: `— beyond names`, changed by hand;
``— kept at `<commit>```, an upstream change not taken, the file held at that
commit apart from names (a file upstream deleted and kept here is kept at the
last commit it existed at); `— not taken`, a file upstream added and this copy
leaves out; `— added here`, a file of this repository's own that upstream does not
have. A skill upstream deleted and kept whole has its table row end in
`` at `<commit>` ``. A path named only in the prose marks nothing, and a file
identical to upstream is not listed.

- `ki-tdd/SKILL.md`
- `ki-pr/CREDITS.md`
- `ki-pr/SKILL.md`
- `ki-to-spec/SKILL.md` — beyond names
- `ki-grilling/SKILL.md` — beyond names
- `ki-grilling/PAGE.md` — added here
- `ki-grilling/MOCKUP.md` — added here
- `ki-grilling/scripts/grilling-page.mjs` — added here
- `ki-grilling/scripts/grilling-page.chrome.mjs` — added here
- `ki-grilling/scripts/grilling-page.mockup.mjs` — added here
- `ki-grilling/scripts/grilling-page.mockup.test.mjs` — added here
- `ki-grilling/scripts/grilling-page.html` — added here
- `ki-grilling/scripts/grilling-page.test.mjs` — added here
- `ki-grilling/scripts/grilling-page.browser.test.mjs` — added here
- `ki-grilling/scripts/grilling-page.example.mjs` — added here
- `ki-domain-modeling/SKILL.md`
- `ki-domain-modeling/ADR-FORMAT.md` — kept at `abeeaf9`
- `ki-prototype/SKILL.md`
- `ki-research/SKILL.md`
- `ki-writing-for-agents/SKILL-MECHANICS.md`
- `ki-writing-for-agents/SKILL.md`
- `ki-code-review/SKILL.md`
- `ki-triage/SKILL.md` — beyond names
- `ki-grill-with-docs/SKILL.md`
- `ki-to-tickets/SKILL.md` — beyond names
- `ki-codebase-design/SKILL.md`
- `ki-setup/SKILL.md` — beyond names
- `ki-setup/domain.md`
- `ki-setup/issue-tracker-github.md`
- `ki-setup/issue-tracker-gitlab.md`
- `ki-setup/issue-tracker-local.md`
- `ki-wayfinder/SKILL.md` — beyond names
- `ki-improve-codebase-architecture/SKILL.md`
- `ki-improve-codebase-architecture/HTML-REPORT.md`
- `ki-teach/SKILL.md`

Changed beyond names (kihyun1998/skills#160): `ki-setup/SKILL.md` makes the
root `AGENTS.md` the canonical guidance file, which Codex and Antigravity read and
Claude Code reads through an `@AGENTS.md` import, where upstream edits whichever
of `CLAUDE.md` and `AGENTS.md` exists and never creates the other. Exploration
reads every guidance file at the root and below it; step 4 moves a lone
`CLAUDE.md`'s common rules to `AGENTS.md` and leaves `@AGENTS.md` plus the
Claude-only rules, checks that each rule is kept exactly once, never writes
through a symlink, reports every
other combination's conflicts without merging, and leaves out the template text
that names a skill not installed; step 3's draft and step 5's report say what
step 4 did. Why: a repository with only `CLAUDE.md` stayed unread by Codex and
Antigravity (#154, decision 12).

Where `AGENTS.md` sits beside a Claude file that does not import it, step 4 puts
the block in that Claude file, as `read-it`'s `guidance.md` writes a rule there
(kihyun1998/skills#160's finding 11, kept at its run's ask-it).

A `CLAUDE.local.md` that imports `AGENTS.md` is not reported as a conflict, and
the report names that line as what settles one (kihyun1998/skills#184).

Where a lone Claude file would move, step 2 first asks (Section D) whether
another agent that reads `AGENTS.md` works in the repository; on a no nothing
moves and the block goes in that Claude file. Why: the move serves only those
agents, and running it unasked moved a Claude-only repository's rules; Claude
Code's own docs give the `@AGENTS.md` import as the way to share one file with
other coding tools.

Changed beyond names (kihyun1998/skills#134): `ki-setup/SKILL.md` brings a
repository's earlier setup output, upstream's or its own, to the current form in
place (its *An earlier setup* section): the earlier answers are read from the files
instead of asked, each docs file is rewritten from the current template, what no
template text accounts for is carried over as hand-written with only the listed
known edits applied, an earlier `## Agent skills` block keeps its form and gets the
known edits and only the sub-blocks it lacks, and step 5 shows the diff and commits
nothing. Its first known edit turns upstream skill names into `ki-`
names from a table holding this file's table as name pairs, so a row added here
adds its pair there: an installed `ki-setup` is a link to its own folder and
cannot read this file. Why: repositories set up by upstream name skills that are
no longer installed, and `ki-setup`'s improvements are to reach new and existing
repositories from one place (decided in #134's grilling, 2026-11-24).

Changed beyond names (kihyun1998/skills#241): `ki-grilling/SKILL.md` asks at most
four questions a round, through the question tool where there is one, where upstream
asks the whole frontier at once, and leaves how to carry a decision out to the run
where the work can settle it. Why: the maintainer's own instructions ask for few
questions at a time through that tool, and ADR-0064 keeps this repository's stops
small for the same reason.

`ki-grilling/SKILL.md` also takes a short look before the tree is drawn, and sorts
each question by whether what is found could change its options or recommendation
(kihyun1998/skills#248): a fact is looked up, an informed question is researched
before it is asked, and one of taste is asked at once. Each recommendation says what
it rests on, and a question is put again where a finding contradicts its answer.
Research goes outside the environment where the question is about something there.
Upstream sends a sub-agent for a fact a question needs, looks in the environment only, and has no test for which questions need one,
no look first and no stated ground. Why: a question went out with a recommendation
that rested on nothing, and what it should have said was looked up only after the
maintainer asked back; researching every question would delay the first round for those
nothing found could move.

`ki-grilling/SKILL.md` also says how far that research goes (kihyun1998/skills#255):
one sub-agent takes one question, and what several open questions hang on is looked up
by one sub-agent, once. A brief carries the two or three strongest options and the one or
two findings most likely to change the recommendation, and asks for nothing the decision
does not need. The sub-agent takes the cheap look first, builds something to measure only
where the result would decide between the options, and stops once the recommendation is
settled. The question names each option dropped before the research and, where it matters,
what was not checked; a measurement left to the run is named there as not checked.
Upstream tells the sub-agent to find the fact and no more. Why: a sub-agent sent with four
subjects and no place to stop took 18 minutes, which the maintainer waits for; with one
question each and a place to stop, four still took 8 to 13 minutes on a machine under heavy
load, the longest checking about ten findings over eight options and more, and two measuring
the same thing. There is no time limit, since it would also cut off research a question
cannot do without; the cost is that some problems are found while building, and that a good
option outside the two or three may be missed.

`ki-grilling/SKILL.md` also makes a page for a question whose options open different
further questions, and a finished one at the end of a session that made one
(kihyun1998/skills#252). `ki-grilling/PAGE.md` holds its commands and the form of its
data, `ki-grilling/scripts/grilling-page.mjs` puts the data into
`ki-grilling/scripts/grilling-page.html`, and
`ki-grilling/scripts/grilling-page.test.mjs`,
`ki-grilling/scripts/grilling-page.browser.test.mjs` and
`ki-grilling/scripts/grilling-page.example.mjs` test it. Upstream asks in text alone.
Why: an option said in one line what it means, and nothing showed what followed from
it or kept what was decided
([ADR-0110](../docs/adr/0110-a-grilling-session-shows-what-follows-from-each-option.md)).

`ki-grilling/SKILL.md` also puts questions on how one screen looks on that page, as one
mock-up that changes with each option, and sends a choice between quite different
designs to `design-it` (kihyun1998/skills#253). `ki-grilling/MOCKUP.md` is the brief of
the sub-agent that writes it, `ki-grilling/scripts/grilling-page.mockup.mjs` refuses one
that does not hold, in a Chrome `ki-grilling/scripts/grilling-page.chrome.mjs` starts, and
`ki-grilling/scripts/grilling-page.mockup.test.mjs` tests that. Why: where a question is
about a screen, words do not show the difference between its options.

`ki-wayfinder/SKILL.md` points to `PAGE.md` for that page, which stays off the issue, where upstream links every
asset a ticket made (kihyun1998/skills#252). Why: it is a local file that can hold a
private project's details.

`ki-wayfinder/SKILL.md` leaves a question that needs knowledge from outside the
working directory to a `research` ticket while it charts the map
(kihyun1998/skills#248), and has one that comes up while a grilling ticket is being
resolved researched in that conversation. Why: `ki-grilling` now researches outside the
working directory too, which the map gives to a `research` ticket; a new ticket in the
middle of a conversation would block the one being resolved.

`ki-to-spec/SKILL.md` has a *Done when* section, and asks for one user story for each
behaviour that differs, where upstream asks for a long, extremely extensive list. Why:
a spec can now be the ticket itself (below), so what shows it done has to be in it.

`ki-to-tickets/SKILL.md` starts from
one ticket for the whole spec and splits only for a reason it shows the user,
where upstream breaks the work into narrow tracer-bullet slices from the start.
Prefactoring is a step of the ticket that needs it, the quiz asks whether each reason
holds, and a spec that is already an issue and stays whole is not published again.
Why: one spec came out as too many small tickets, each paying for its own run and
checks (the maintainer, 2026-12-23), and current models take the full problem where
they can check their own work.

`ki-triage/SKILL.md` drops upstream's rule that every comment or issue triage posts starts with the line `> *This was generated by AI during triage.*`. Why: the maintainer wants no AI attribution line in the tracker (2026-12-01).

`ki-domain-modeling/ADR-FORMAT.md` stays as it was at `abeeaf9`: it keeps the
optional Status frontmatter and lacks upstream's "When a decision changes" section,
which has a new ADR replace an old one and the old one deleted (mattpocock/skills#1507).
Why: this repository's `docs/agents/domain.md` cites this file for when a decision
gets a record, and keeps a superseded record with a banner pointing forward and
merges records rather than deleting them, so taking the change would give its agents
two opposite rules (decided by the maintainer, 2026-12-07).

Left as upstream, on purpose:

- `research`, `prototype` and `grilling` in `ki-setup/issue-tracker-*.md` and
  `ki-wayfinder/SKILL.md`, and `wayfinder:` in labels such as `wayfinder:map`: ticket
  labels, not skill names.
- `prototype` in `ki-prototype/UI.md`, a word for a route's path, and `pr` in
  `ki-setup/issue-tracker-gitlab.md`, the `gh pr` subcommand: not skill names.
- `/triage` in `ki-triage/AGENT-BRIEF.md`: an example of a good brief about an
  imagined command, not a call to the skill.
- No `requires:` key, though `ki-tdd`, `ki-triage`, `ki-grill-with-docs` and others
  invoke one another: upstream has none, and no change from upstream adds one.
