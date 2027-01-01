# Writing a mock-up

You were given one screen, the questions about it with their options, and a data file. Write **one** HTML fragment that takes every answer: the user presses an option and sees this screen change. It is seen, not run: show layout, size, colour and wording.

## What the page does with it

The fragment is a `<style>` and its markup, put in a frame of its own, 728 by 560 px beside the questions and 354 by 560 px on a phone.

- **Each choice is an attribute on the `html` element**, the question's key and the option's number: `data-menu="2"`. Your CSS answers to it, `html[data-menu="2"] nav {…}`, and every combination works.
- **Mark what each question changes** with `data-changes="menu"`, several keys separated by spaces. The page outlines that part when the choice changes, so mark the smallest part that holds the change.
- **A press is CSS**: a `<details>`, or a radio input or checkbox with its `<label>`. Give the one a question is about `data-open="detail"`. Choosing an option puts the mock-up back as you wrote it, then opens what carries that question's key, so write it with nothing open that hides another question's part.
- **Colours are the page's variables**: `--bg`, `--ink`, `--dim`, `--line`, `--soft`, `--blue`. They change with its light and dark button; for a colour of the product's own use `light-dark(#…, #…)`.
- No script runs and nothing is loaded. Draw pictures with CSS or an inline SVG, and a link as a `<span>` or a `<button>`.

## What it has to hold

In every combination, at both widths and after every press:

- No text is cut or shortened with an ellipsis, no two texts overlap, nothing covers a text until a press brings it, and nothing leaves the frame. What does not fit in height goes in a part with `overflow-y: auto`; only a part meant to be swiped sideways gets `overflow-x: scroll`.
- The part an option changes is in sight, and in the wide frame each option looks different from the others. On a phone two may look the same.
- A question about a narrow window is seen in the wide frame too: give it a checkbox with `data-open` that draws the screen narrow, and lay the screen out by its own width with container queries.
- Hide a part with `display: none`. Text in CSS `content` is not checked, so write text in the markup.

Use the real screen's names, content and proportions where there is one, and believable made-up content where there is none. An app for a phone is drawn at its own width in the middle of the wide frame, and fills the narrow one.

## Check it

```sh
node <ki-grilling>/scripts/grilling-page.mjs check <data file>
```

It opens every combination in an installed Chrome and names what to correct. Correct and run it again until it says the mock-up holds in every combination. Where it says the mock-up was not checked, report that with its reason. Answer with the mock-up's path, that last line, and anything the screen has that you could not draw.
