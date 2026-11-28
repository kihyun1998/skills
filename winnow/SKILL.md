---
name: winnow
disable-model-invocation: true
requires: [ki-writing-for-agents]
description: "Cut an always-loaded agent document (CLAUDE.md, AGENTS.md, a skill body) down to what every run needs. /winnow."
---

# winnow — keep the grain, let the chaff blow off

**It runs on a document an agent loads every time**: a repository's `CLAUDE.md`
or `AGENTS.md`, a `SKILL.md` body, a doc a pointer pulls in on most runs. Every
line there is paid for on every session. Source comments follow the comment rule in the guidance files ([`read-it`'s guidance.md](../read-it/guidance.md));
decision records are out of scope, since they are where history is kept.

Load `ki-writing-for-agents` first. It holds the levers — pointers, disclosure,
pruning, positive phrasing. This skill is the procedure that applies them to a
document that already exists.

## 1. Measure

Record lines and bytes, whole and per section, before anything moves. Every
line is counted once: the part before the first `## ` (frontmatter, title,
introduction) is a section of its own, a `## ` inside a code fence is not a
heading, a fence closes only on a line of the same character at least as long
as the one that opened it (so a ```` ``` ```` block shown inside a ```` ```` ````
fence stays inside it), and the sections add up to the whole count. This holds
all of that:

```sh
wc -lc <doc>
awk 'BEGIN{h="(before the first ## )"} match($0, /^ *(```+|~~~+)/){m=substr($0, RSTART, RLENGTH); sub(/^ */, "", m); if (!f) {f=1; c=substr(m, 1, 1); k=length(m)} else if (substr(m, 1, 1) == c && length(m) >= k && $0 ~ /^ *[`~]+ *$/) f=0} !f && /^## /{printf "%5d %s\n", n, h; h=$0; n=0} {n++} END{printf "%5d %s\n", n, h}' <doc>
```

Where the doc's last line has no newline, `wc -l` counts one line fewer than
the sections add up to.

Fix where the original will be read from in step 5. Where the doc is tracked
and has no uncommitted change now, that is version control
(`git show HEAD:<path>`, the path relative to the repository's root). Otherwise,
a doc not committed yet, one with changes, or one outside a repository such as
`~/.claude/CLAUDE.md`, is copied at the start of step 4, before the first edit
(*Write*, below).

Find where detail could go: list the repository's existing agent-reference
directory (`docs/agents/` or its equivalent) and grep the repo for references to
the document and its section names. A destination that already exists beats a
new file.

## 2. Sort, paragraph by paragraph

Split each section into paragraphs, and a paragraph at the clause when it
carries two verdicts. Each part gets one bin.

| Bin | What it is | Where it goes |
|---|---|---|
| `RULE` | what every run must do, with its reason in one line | stays |
| `DETAIL` | an instruction only some runs need — a command's flags, a list, a procedure for one kind of task | a detail doc behind a pointer |
| `NUMBER` | a value a decision turns on — the reading that set a threshold, the measurement that rejected an option | beside its rule, stripped of its date |
| `ROSTER` | a list or count the environment already answers | replaced by the command that derives it |
| `HISTORY` | a date, a correction of this document, an incident story, how something came to be | version control; the commit message if the story matters |

In a repository's `CLAUDE.md` or `AGENTS.md`, a part that only restates the
user-level instructions file (`~/.claude/CLAUDE.md`, or `AGENTS.md` in
`$CODEX_HOME`, by default `~/.codex`) is said elsewhere already: its destination
is that file. A part that adds something for this repository is sorted as usual.
A skill body keeps its copies.

Ask in order; the first yes decides.

1. **Does one command answer it** — `ls`, `--help`, a config file? → `ROSTER`,
   written as that command.
2. **Does every run need it?** → `RULE`. Keep the reason as one line; the story
   that taught the reason is a separate part.
3. **Does some run need it?** → `DETAIL`.
4. **Would someone changing a threshold or reversing a decision need this
   value?** → `NUMBER`.
5. **Otherwise** → `HISTORY`.

**History is asked last**, because a wrong move costs a lookup and a wrong drop
costs a measurement nobody reconstructs.

**Extract before you drop.** An incident story usually carries a rule. Write the
rule out as its own part, then bin the story.

| Paragraph | Parts |
|---|---|
| *"main did not type-check for 69 hours across 68 commits, because a red in someone else's file read as not-mine"* | `RULE`: a type error is a fact about the tree whoever touched the file · `HISTORY`: the 69 hours |
| *"the same commit read 3.19 headless and 2.71 headed against a 3.0 floor"* | `NUMBER`: it is why no contrast floor is gated, and whoever re-adds one needs it |
| *"measured when the rule landed: 538 with `w/crlf` alone, 540 including `mixed`"* | `RULE`: count `mixed` too · `HISTORY`: the counts |
| *"this paragraph said `src-tauri/target/` until 2026-09-02"* | `HISTORY` |
| a written list of a script's group names | `ROSTER`: the script's `--only=?` |

Tense decides nothing. *"Do not reach for `cargo-sweep --time` here"* is a
`RULE`.

## 3. Show the table and stop

Report, in this order:

1. **Size** — lines and bytes, whole and per section.
2. **Per section** — bin counts.
3. **Every `HISTORY` part, quoted in one line.** This is what the maintainer
   signs off on; a count alone hides it.
4. **Every `DETAIL` destination** — an existing file, or a proposed new one
   named for the task branch that needs it — and every part whose destination is
   the user-level instructions file, quoted in one line.
5. **The pointer wording** for each destination.

Then **ask for approval** with the tool that renders a question
(`AskUserQuestion` where the harness has one): approve the cut as shown, approve
with changes, or stop. A table that ends the turn without that question leaves
the maintainer to start the next step unprompted. Nothing is written before the
answer; on approval, go straight on to step 4 in the same run, with any changes
applied to the bins first.

## 4. Write

Where step 1 found that the original cannot be read from version control, copy
the doc first, into the session's scratchpad or else the OS temp folder; the
copy is deleted at the end of step 5.

- **The document** keeps `RULE`, `NUMBER` and `ROSTER` commands, and one pointer
  per destination. A pointer names its trigger: *"Run X when you touched Y"*,
  *"Before committing, read Z"*. A pointer without a trigger is a file nobody
  opens.
- **Detail docs** get their `DETAIL` with its reasons and numbers, and no
  `HISTORY` either.
- **Phrase rules as the target behaviour.** Keep a prohibition only as a
  guardrail, paired with what to do instead.
- **A table beats prose** for command-to-trigger and bin-to-destination
  mappings.
- **History that explains the change** goes into its commit message.

## 5. Prove nothing was lost

Read the original from where step 1 fixed it, version control or the copy, not
from memory.
List every `RULE`, `DETAIL` and `NUMBER` part as one line. Find each in the new
document or its destination and mark it `found: <file>`. A part with no home is
a defect in the cut: restore it before going on.

## 6. Repoint

Grep the repository for the old section names and fix every reference that
would now send a reader to a missing section — docs, messages in scripts and
tests. A vague mention in untouched source ("per CLAUDE.md") still resolves and
stays. Run the repository's document checks bare: link checkers, markdown lints,
anything that reads the files you moved.

## Done

The pass is done when the report shows the size before and after, every part
from step 5 is found, references resolve, and the checks are green. Commit by
the repository's own rules.

## Boundaries

- **The comment rule** in the guidance files says which comments may stay and where
  the rest goes; this sorts an agent document into itself and its detail docs.
- **`sweep`** asks whether a change made a surface wrong; this asks whether a
  paragraph earns its place in a document every run loads.
- **`ki-writing-for-agents`** says how a document for agents should read; this
  applies it to one that already exists.
