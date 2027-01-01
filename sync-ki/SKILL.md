---
name: sync-ki
disable-model-invocation: true
description: "Bring the ki- copies in ki-skills/ up to the latest mattpocock/skills: take what applies, ask only about a conflict, record what is not taken. /sync-ki, from the root of this repository."
---

# sync-ki — bring the `ki-` copies up to upstream

`ki-skills/UPSTREAM.md` is the one record: the table of copies, one **base
commit** (the commit in its `git -C matt log --oneline <base>..origin/main`
line), and the list of differences from it. A run moves the base to the commit
synced to and records every upstream change not taken, so the base is also the
last commit reviewed and nothing is reviewed twice.

`scripts/sync-ki.mjs` (beside this file) does the mechanical part and prints
what it found; you judge, ask, finish by hand and update the record. Run every
command from the repository root. **Commit nothing**: the person commits.

## 1. Clone

`node <this skill>/scripts/sync-ki.mjs clone` makes a run folder
`made-<yyyymmdd-hhmm>-<8 hex>` in the OS temp folder, as
[`clean-it`'s rules](../clean-it/RULES.md) say, writes the clone's line in its
`made.md`, and prints the clone, a blobless clone of upstream at
`<run folder>/sync-ki/upstream`. Pass it as `--upstream <clone>` below, and
remove it in step 7 whatever happens in between.

## 2. Check before

`sync-ki.mjs check --upstream <clone>` compares every copy with the base: each
file is `same`, `names` (differs only where a name is turned to its `ki-`
name), `beyond`, `kept` (equal to its commit apart from names), `not taken`
(missing here), `added here` (this repository's own, not upstream), or
`unrecorded`, by the kinds UPSTREAM.md's "Changes from upstream" defines. A
marked file no paragraph after the list names, a listed file neither upstream
nor here, a listed file identical to upstream, and one marked `added here` that
upstream has too are `unrecorded`.

On `STOP` (exit 1), sync nothing: tell the person each unrecorded difference,
since recording or undoing it is theirs, remove the clone and end. Each
`beyond` file, read against UPSTREAM.md's account of its change, says what a
conflict on it would be. Names listed as left as upstream that the record's
"Left as upstream, on purpose" list does not cover go in the closing report.

Done when the check passes.

## 3. Plan and decide

`sync-ki.mjs plan --upstream <clone>` (`--to <ref>` for a commit before
upstream's head) lists each upstream first-parent commit after the base that
touches a copy, with its changeset (the PR's reason, from `.changeset/`), and
each file it changes with the diff after names are turned. One decision per
commit per file: **take**, **skip**, or **take in part**.

- **Rule conflict**: the change says the opposite of a rule in this
  repository's `AGENTS.md`, `docs/agents/` or `docs/adr/`. Read each
  change against them; one that contradicts a rule is put to the person.
- **`CONFLICT`**: upstream changed lines changed here. Read the hunks. Where
  upstream's edit and the one here do different things to the same paragraph,
  both are kept, merged by hand in step 5, without asking. Where upstream's
  edit rewrites or removes what UPSTREAM.md records as changed here, it is put
  to the person. A change to a file marked `kept at` is always a `CONFLICT`
  and put to the person; a change to one marked `not taken` is `reported
  only`, and nothing is decided for it. A file upstream adds under the name of
  one marked `added here` is a `CONFLICT` and put to the person: rename ours, or
  take theirs in its place.
- **Names turned in the lines a change adds** are listed under it. Each one
  that is a skill name stays turned; one that is a ticket label, an example or
  a plain word, as in "Left as upstream, on purpose", is turned back in step 5.
- **Upstream moved a copied skill**: the script follows it and updates the
  table; nothing to decide. **Upstream deleted one**: the copy stays, `apply`
  writes its table row as kept whole, and whether to retire it is put to the
  person.
- Every other change is taken; a change of behaviour is taken and reported
  with its changeset's reason.

Put each conflict to the person through the question tool, one question per
commit and file, in the person's language: what upstream changed and why (the
changeset), what it collides with here, and the options with their
consequences (take it, as the diff shows; skip it, recorded in UPSTREAM.md as a
difference; take part of it, which part). Done when every commit and file has a
decision.

## 4. Apply

`sync-ki.mjs apply --upstream <clone>` with the same `--to`, and
`--skip <commit>:<ki-path>` for each change skipped, as
`--skip 8755a4c:ki-domain-modeling/ADR-FORMAT.md`, and `--retire <ki-name>` for
each copy upstream deleted that the person chose to retire: it deletes that
folder, its table row and its bullets, and lists every line in the catalog's
skills and `scripts/` that names it, for the person to fix. It writes every change that
merges cleanly, keeps each file's line endings, writes no change it reports as
`CONFLICT` (the other changes to that file are written), and moves the base in
UPSTREAM.md's log line (and the table, on a move). An upstream path that
climbs out of its copy, or a move to a path that is not plain, stops it before
anything is written: put it to the person.

## 5. Finish by hand

- Each `CONFLICT`: write the merge decided in step 3 into the copy as `apply`
  left it, names turned.
- Each change taken in part: write the part taken.
- Each name to turn back: turn it back.

Then run `node scripts/check-skill-text.mjs`, whether or not anything was
finished by hand: CI runs it on the push, and a change taken can bring in an
issue number or a home folder. Write each one it names as its message says, and
record that in step 6 as a change made by hand. Done when it passes.

## 6. Record and check after

In `ki-skills/UPSTREAM.md`:

- the sentence naming the commit the file compares against: the new base's full
  hash and date (`git -C <clone> log -1 --format='%H %ad' --date=iso <base>`),
  and the date of this sync;
- each change skipped or taken in part: its file in the list, its bullet ending
  in the kind UPSTREAM.md's "Changes from upstream" defines (`beyond names` for
  a change taken in part or made by hand, `kept at` the commit before it for a
  change skipped, `not taken` for a file upstream added and skipped), and a
  paragraph after the list naming the file in backticks with what the copy
  keeps instead, the upstream PR, `Why:` with the reason, who decided and when,
  beside the existing ones;
- each copy upstream deleted and kept: the paragraph saying so and why (`apply`
  has already written its table row as kept whole); a retired copy needs
  nothing here, and the commit message records the retirement.

Then `sync-ki.mjs check --upstream <clone>` against the new base. Each file
it names `unrecorded` is fixed in the copy or in the record (a file whose names
are now turned joins the list; one now identical leaves it). Done when the
check passes.

## 7. Remove and report

`sync-ki.mjs remove <clone>` deletes the clone, writes its size in `made.md`,
and deletes the run folder with its ledger. Report,
in the person's language: the range synced; per commit, what was taken with
its changeset's reason, what was skipped and why, and each answer the person
gave; the files changed; names left as upstream the record does not cover; and
that nothing is committed.
