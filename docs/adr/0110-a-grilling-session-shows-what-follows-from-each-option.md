# ADR-0110 — A grilling session shows what follows from each option, on a page for reading

**Status:** accepted. Implements kihyun1998/skills#252. Follows
[ADR-0107](0107-a-run-leaves-one-page-of-what-was-decided.md) in having the model
write data and a script fill a fixed page.

The live rule is in [`ki-grilling`](../../ki-skills/ki-grilling/SKILL.md) and its
[PAGE.md](../../ki-skills/ki-grilling/PAGE.md).

## What is decided

- **A question gets the page where its options open different further questions.**
  Any other is asked as before. One whose options differ only in what gets built is
  missed, and that is accepted.
- **The page is for reading, and the answer comes through the question tool.**
- **Only a session that made a page leaves a finished one.** A decision asked
  without the page is on it with its question and answer alone.
- **The script, the template and the data's form live in `ki-skills/ki-grilling/`**,
  so the skill works without `thegraph`. `sync-ki` has a kind for it, `added here`.
- **The page stays on the machine**, beside the runs' pages, until the person has it
  deleted, and is never published.

## What it was decided on

The maintainer's, on a prototype they could press through and a `lens` review of the
options (2027-01-01):

- A browser file cannot send an answer to the session, and neither a local server nor
  pasting a copied answer was wanted.
- Consequences have to be worked out before asking, so a page for every question would
  slow every round. Of about 70 questions in three real sessions, counted by hand,
  about 10 met the condition.
- Keeping the script in `thegraph/scripts/` needed no change to `sync-ki`, but tied
  `ki-grilling` to `thegraph`.
- Consequences filled in after the answer would be invented.

Derived at build, and open to a better derivation:

- **The finished tree is drawn from the answers, not from what was predicted**, and a
  decision only an earlier answer opened is struck out.
- **`done` refuses a question left with no answer and no reason**, so the page cannot
  show a part as the whole.
- **An answer in the person's own words opens nothing by itself**, so `done` stops on a
  decision only that question's options had opened until the data says whether it still
  follows. Guessing struck out decisions that held.
- **The recommended option is named by number, not by being first**, so a changed
  recommendation does not move the option an earlier answer names.
- **The lines that fill and save a page, and the look they share, are written again
  here** and not shared with `run-page.mjs` and its template, which are tied to a run.

## What would reopen it

- Rounds that take noticeably longer: how much longer was not measured.
- The pages going unread, or the condition missing questions the person wanted shown.
- A way for a local page to answer the session.
