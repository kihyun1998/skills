# ADR-0110 — A grilling session shows what follows from each option, on a page for reading

**Status:** accepted, extended 2027-01-01 for kihyun1998/skills#253 (a mock-up for
questions about a screen). Implements kihyun1998/skills#252. Follows
[ADR-0107](0107-a-run-leaves-one-page-of-what-was-decided.md) in having the model
write data and a script fill a fixed page.

The live rule is in [`ki-grilling`](../../ki-skills/ki-grilling/SKILL.md) and its
[PAGE.md](../../ki-skills/ki-grilling/PAGE.md).

## What is decided

- **A question gets the page where its options open different further questions, or
  where they are seen on a mock-up of a screen.** Which of the two, or neither, is
  held for each question, so one round can mix them. Any other is asked as before. One whose options differ only in what gets built is
  missed, and that is accepted.
- **The page is for reading, and the answer comes through the question tool.**
- **Only a session that made a page leaves a finished one.** A decision asked
  without the page is on it with its question and answer alone.
- **The script, the template and the data's form live in `ki-skills/ki-grilling/`**,
  so the skill works without `thegraph`. `sync-ki` has a kind for it, `added here`.
- **The page stays on the machine**, beside the runs' pages, until the person has it
  deleted, and is never published.

For questions about a screen:

- **One mock-up takes every answer.** Two or more questions on how one screen looks
  change the same mock-up. Once a screen has one, a later question about it goes on
  the same one, alone in its round too.
- **The model writes the mock-up's HTML and CSS**, the one exception to its writing
  only data. It stands in a sandboxed frame inside the fixed page: no script runs in
  it, and a link, a picture to load or a script is refused.
- **A sub-agent writes it while other questions are asked.** Where only questions
  about the screen are left, the round waits.
- **A screen that does not exist yet is asked about this way too**, where its purpose
  is settled and every option holds together with every answer to the others.
  Otherwise, and for a choice between quite different designs, it goes to `design-it`.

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
- A picture for each combination does not scale: three questions of three options
  make 27.
- Two made-up screens, each made once both ways (Opus 5.6, medium): as HTML in 81 s
  and 195 s, described with a made-up set of fixed parts in 25 s and 109 s. All 30
  combinations of the HTML ones drew a different picture with no text off the frame;
  the parts could not draw a row that opens its own details.
- One made-up session with three questions on a new screen and one on something else
  (Opus 5.6, medium, 2027-01-01): the sub-agent was back 158 s after it was sent, the
  check run twice and passed both times. The other question was put 5 s after it was
  sent, so only the screen's questions waited. The machine was under heavy load, with a
  load average of about 125 to 180 over that time. Another session, on a choice between
  two quite different designs, went to `design-it` and made no mock-up.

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
- **A mock-up is checked in an installed Chrome before the page is written**, in every
  combination, at both widths and after each press by itself: text cut, shortened,
  overlapping or covered before any press, anything off the frame, a choice that cannot
  be seen. An option that looks like another is refused at the wide width alone, since
  two layouts may well meet on a phone. Not checked: text in CSS `content`, two presses
  in a row, and text covered after a press or in a part that scrolls.
  Where there is no Chrome the page is made and the command says it was not checked.
- **The frame is 728 or 354 px wide and scaled to fit**, so what the person sees is a
  width that was checked.
- **A choice puts the mock-up back as written, then opens what is marked for that
  question**, since a mock-up that was pressed hid the next choice. A question with no
  mark is refused.
- **The mock-up's own HTML can only change colour with the page through its variables**:
  `prefers-color-scheme` does not follow the button, so it is refused. Layout is checked
  in light alone, since nothing allowed there makes dark lay out otherwise.

## What would reopen it

- Rounds that take noticeably longer: how much longer was not measured.
- The pages going unread, or the condition missing questions the person wanted shown.
- A way for a local page to answer the session.
- Mock-ups that take too long in a real session, where a set of fixed parts was the
  faster way.
