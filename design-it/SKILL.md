---
name: design-it
requires: [ki-prototype]
description: "Agree with the person on what a new screen is for, then have `ki-prototype` build variants against that agreement. Use when a new UI design or a UI prototype is asked for, before any variant is drawn."
---

# design-it — agree first, then draw

A designer judges a screen against what it is for, never against whether it
looks good. So the agreement comes before the drawing: a **design brief**
the person has confirmed, then variants built to it, then a hand-over that says
what to judge them on. `ki-prototype` owns how the variants are built; this skill owns the
design brief and the framing around them.

## 1. Read before asking

Gather what the brief can learn without the person: the issue, the page the
screen lives in or beside, the data it can reach, the design system or
component library, and any screen in the product that already does a similar
job. Inside a `thegraph` run, the reading confirmed at its confirm stop is a
source too: what it settled is not asked again.

## 2. Draft the design brief

Fill every field from step 1. Where nothing settles a field, write the likeliest
reading and mark it *assumed*; a field step 1 settled carries its source.

- **Job**: what the screen is for, and what problem it must solve.
- **People and situation**: who reaches it, from where, how often, on what
  device, in what state of mind. A role and a situation, never "users".
- **The one thing and its proof**: what the person on the screen must
  understand or do, and how anyone would know it worked.
- **What is only true here**: what this screen can claim that a template or a
  neighbouring product could not.
- **Real content**: the actual data, text and assets, with minimum, typical
  and maximum amounts.
- **States**: which of first use, empty, loading, error, success, no
  permission, overflow and expert use matter here.
- **Scope**: what is in, what is out, and what must stay untouched.
- **Constraints**: platform, framework, performance, accessibility (screen
  reader, motor, low vision, colour, second language, cognitive load),
  localisation, brand, deadline.
- **Taste signals**: products the person admires and how the screen should
  feel, in words or as a sketch, photo or screenshot, each opened and named with
  what to take from it; CSS values and style pickers are the variants' to show.

```markdown
## Design brief: <screen>
- Job:
- People and situation:
- The one thing:
- Proof of success:
- Only true here:
- Real content (min / typical / max):
- States that matter:
- In scope / out of scope / untouched:
- Constraints:
- Taste signals:
- Open decisions:
```

## 3. Ask what would change it most, then confirm

**This step stops for the person, even when every field has a source.** A field
filled from the confirm stop or the code is still this skill's reading of it, and
the brief is the person's to confirm. Nothing is recorded and no variant is drawn
before their yes.

Show the whole draft, every field with its source or its *assumed* mark. Pick
the two or three questions whose answers would change the screen most and ask
them one at a time, as [`thegraph`](../thegraph/SKILL.md)'s *What holds
everywhere* says a question is put, in the order the answers depend on
each other, each naming why and how many remain
([ADR-0064](../docs/adr/0064-a-human-stop-asks-one-reply-at-a-time.md)). The
draft stays in view while they are asked: it is what lets the person correct an
assumption nobody asked about. The rest of the assumptions stand unless the
person corrects them. Ask more only when an answer exposes a material gap.

Then show the brief again and ask for a yes. An answer that corrects or adds to
it is a correction, not a yes: show the corrected brief and ask again. Variants
wait for the yes, and the brief is confirmed then, with every field the person's
answer, a source, an assumption they let stand, or open by their word.

Record the confirmed brief:

- **On a run sheet**: in a `.design/` folder beside it
  (`<run sheet>.design/brief.md`), plus one `## Carried` line pointing at it,
  e.g. `- Design brief for <issue> in <path>: record on the issue?`. Nothing goes
  on the issue from here; `ask-it` offers it.
- **Called from `make-it` with no run sheet**: the same folder under
  `design-it/` in the OS temp directory, named in the report to the person, with
  the owner marker [`clean-it`'s rules](../clean-it/RULES.md) give a folder made
  there, its line `kept` until the person has chosen.
- **Otherwise**: as a comment on the issue the work belongs to, or with no issue,
  at the top of the prototype's entry file.

## 4. Build to the brief

Run `ki-prototype`'s UI branch with the confirmed design brief as its question.
Where the screen has no web route for its `?variant=` switch (a mod panel, a
Flutter or native screen), the variants go in one HTML file with the same
switcher that opens without installing anything. Every variant holds the job,
renders the real content at typical and maximum amounts, reaches the states the
brief lists, and keeps its constraints. Variants differ in structure, and each is
labelled with the bet it makes against the brief, e.g. "B: the one thing is the
first thing seen, history moves to a drawer".

## 5. Frame the hand-over

Hand the variants over with four lines before the URL:

- who the screen is for and what they are trying to do;
- the fidelity: structure and flow are under judgement, colour, spacing and
  copy are placeholders unless the brief's constraints or taste fix them;
- what to judge: each variant against the brief's one thing, proof, states and
  constraints;
- what to ignore at this stage.

Ask for reactions in terms of the brief ("B hides the one thing below the
fold") rather than liking. When a reaction contradicts the brief, the brief was
wrong: correct it where it was recorded first, then the variants. The verdict is
one variant, a mix ("A's summary with C's undo"), or none; none goes back to
step 3 for what the brief missed. It is recorded in the brief with the brief
lines it won on.

## 6. After the verdict

`ki-prototype`'s own step 6 (fold the winner in, keep the variants on a throwaway
branch, point the issue at it) splits by where this was called from.

- **On a run sheet, or called from `make-it`**: move the variant files into the
  `.design/` folder from step 3. Where the prototype edited a file that already
  existed, save its diff there and restore the file. The working tree then holds
  nothing of the prototype, and `make-it` writes the picked design test-first.
  The `## Carried` line gains the variants: `ask-it` offers keeping them on a
  throwaway branch, with a pointer on the issue.
- **Otherwise**: step 6 runs as `ki-prototype` says, and its commit waits for the
  person's yes.
