# A repository's guidance files

Read when a skill looks up a rule a repository wrote down for its agents (its
identity and seams, its stand-ins, its comment rule, its layout or review
rules) or writes one there. Which product loads which file is `ki-setup`'s
*Who reads what*, and what counts as a Claude file importing `AGENTS.md` is its
definition; this file says only where a skill finds a rule and where it writes
one.

The **guidance files** are the root `AGENTS.md` and the root Claude file,
`CLAUDE.md` or `.claude/CLAUDE.md`. `CLAUDE.local.md` is one person's local
file: read where a skill names it, never written, and it decides where a rule
goes below, since *Who reads what* has it stop Claude Code reading `AGENTS.md`
itself.

## Reading a rule

Read `AGENTS.md` first, then what the Claude file holds beyond an import of
`AGENTS.md`; where there is no `AGENTS.md`, the Claude file is where the rules
are. A line `@<path>` in the Claude file, outside code spans and fences, is a
Claude Code import, and a literal read of `CLAUDE.md` finds `@AGENTS.md` and
not the rule: resolve the path from the Claude file's folder and read that
file. Only a file inside the repository is read. An import that resolves
outside it (an absolute path, `~/`, a `../` past the root) is named in what
the skill reports, unread, since Claude Code asks before it loads such a file
and the skill would read it without asking. An `@` line in `AGENTS.md` is an
import only to a Claude Code session that reads `AGENTS.md` itself, and text to
Codex and Antigravity, so a rule found only behind one is a conflict to report.

A rule found in neither is missing, and the skill says so in the words it
already has for that case. The same rule stated differently in two files is a
conflict to report, with both lines, and is never settled by picking one.

## Writing a rule

A rule a skill writes or rewrites goes by the shape the guidance files are in,
and every product reading it is the point:

- **`AGENTS.md` exists, and the Claude file imports it or there is no Claude
  file:** the rule goes to `AGENTS.md`. A copy of the same rule already in the
  Claude file is removed in the same approval, so no stale copy stays where
  only Claude Code reads it. Where a `CLAUDE.local.md` exists that does not
  import `AGENTS.md`, and no Claude file does, the skill also names `ki-setup`'s
  conflict: Claude Code in that clone does not read `AGENTS.md`, and a line
  `@AGENTS.md` in that `CLAUDE.local.md`, which its owner adds, settles it there.
- **`AGENTS.md` exists beside a Claude file that does not import it:** this is
  `ki-setup`'s conflict, and Claude Code would not read a rule written to
  `AGENTS.md`. The rule goes to the Claude file, and the skill names the
  conflict and `ki-setup`.
- **The Claude file is the only guidance file:** the rule goes there, and the
  skill names `ki-setup`, which moves the shared rules to `AGENTS.md`.
- **Neither exists:** creating one is part of what the person approves. With no
  `CLAUDE.local.md`, the rule goes to a new `AGENTS.md`. With one, ask which to
  create, as `ki-setup`'s first shape does, and don't pick: `AGENTS.md` alone,
  or `AGENTS.md` plus a `CLAUDE.md` holding only `@AGENTS.md`. The rule goes in
  `AGENTS.md` either way.

Settling a conflict and moving rules between the files are not the writing
skill's job.
