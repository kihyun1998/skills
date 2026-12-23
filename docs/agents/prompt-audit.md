# Auditing the skills and the harness against the current model

Two audits in Claude Code's bundled `claude-api` skill check this catalog for
text and code written for older models:

- **prompt-audit** reads prompt text: `SKILL.md` files and their reference
  files, `AGENTS.md`, reviewer briefs.
- **harness-audit** reads the code around the model: `thegraph-herdr/scripts`,
  `check-it/scripts`, the hooks, the model and effort each launch passes.

## Running them

```
/doctor prompt-audit <scope>
/claude-api prompt-audit <scope>
/claude-api harness-audit <scope>
```

`/doctor prompt-audit` loaded the same `claude-api` prompt-audit in Claude
Code 2.1.339. `<scope>` is the folders or files to audit, written in the
request (`thegraph thegraph-herdr check-it ask-it read-it make-it`); with none,
the whole working directory is the scope. The target model is the one the
request names, else the session's model: name it where the files are read by
another model.

**Neither audit edits by default.** Each returns a report (`file:line`,
pattern, confidence, action) and a proposed diff, and applies it only where
the request asks for the changes to be applied ("clean it up"). They run no
project code and no model, so a finding marked `measure` needs real runs to
settle.

## Before applying a hunk

Files outside the scope are neither read nor searched. A hunk that changes a
rule leaves every other place that restates the rule as it was: search the
whole repository for the changed phrase before committing. On 2026-12-09 the
decision model's "yes where it cannot tell" was also written in `README.md`,
`GLOSSARY.md` and ADR-0102, none of them in scope.

A hunk that reverses a recorded decision is the person's call: the audit's
guide proposes it anyway, and the ADR that recorded the decision is amended
with it.

## Runs so far

- **2026-12-09, prompt-audit**, scope the six thegraph folders, target Opus
  5.5. Four findings applied in `1c5eef1`; four flagged and left: the person's
  list in `thegraph`'s *What holds everywhere* is scoped by category,
  `thegraph-herdr` starts a worker for every issue, *Report only what you
  verified* re-checks what a tool's output already shows, and a Windows-only
  example path in `thegraph`.
- **2026-12-09, harness-audit**, scope `thegraph-herdr/scripts` and
  `check-it/scripts`, target Opus 5.5. No hunk. Left to measure: how often each review's
  findings are fixed, on changes Opus 5.5 wrote (that day's run: security and
  `comment-it` found nothing fixed, `lens` and the bug reviewer did); the review and worker
  effort levels, which no sweep set; the 30-minute review limit, set from
  Codex runs. Not measurable yet: no worker's or conductor's tokens are
  recorded, so cost per finished issue cannot be computed. The Stop hook's
  `turn ended` on every worker turn is #216.
- **2026-12-22, prompt-audit**, scope the six thegraph folders and `lens`
  (`read-it/evals`' cases not read), target Opus 5.6. Seven findings applied,
  all text the repository had outgrown: `ask-it` could fix unasked what the
  person left unfixed at `check-it`'s question; `lens` described an earlier way
  it was started; "floor review" outlived the floor; `requires:` lacked
  `make-it` in `check-it` and `encode-it` in `ask-it`; `thegraph` called itself
  short and held facts true of this repository only, the example path left on
  2026-12-09 among them; two rules carried the incident behind them. The 120
  issue numbers left in 15 of the files, from before the rule against them, were
  taken out the same day. Left: the evals pinned to Opus 5.5 by ADR-0087; and the other three left on 2026-12-09.
- **2026-12-22, harness-audit**, scope `thegraph-herdr/scripts`,
  `check-it/scripts` and the reviewer briefs they send, target Opus 5.6.
  Nothing Opus 5.6 rejects was found. Three findings applied, each a text that
  did not match what the code does or this repository's rules: no reviewer was
  told that its run is stopped after 30 minutes (runs that hit the limit are in
  #222); the refusal messages held this repository's issue numbers, which a
  reviewer in another repository reads as that one's; and the brief said a
  review without its end line is run again, true only where it falls back from
  another product. Left to measure: the review and worker effort levels, which
  no sweep set, and the 30-minute limit itself. Still not recorded: a worker's
  tokens. Not known: whether a refusal by a safety classifier shows as the
  reason a Claude review failed.
- **2026-12-23, prompt-audit**, scope `docs/environment/CLAUDE.md`, target Opus
  5.6. No dated wording found, and none of the blanket style rules the audit
  names for Opus 5.6. One conflict, put to the maintainer and changed: the line
  on checking what the maintainer asserts said to ask first, against the lines
  that say to research before asking and to check what you can; a quick check
  now runs unasked. Left: "decide on my behalf" names a category and no action,
  which the audit says can make a model stop on routine steps; no such stop has
  been traced to it.
