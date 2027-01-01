---
name: ki-grilling
description: Grill the user relentlessly about a plan, decision, or idea. Use when the user wants to stress-test their thinking, or uses any 'grill' trigger phrases.
---

Interview the user relentlessly until you reach a shared understanding.

Start with a short look at what the topic touches, so you can tell what you don't know: the code, and whatever records past decisions (docs, decision records, issues), as far as each exists. What you have already read for this topic counts. Stop once you can name the questions; answering them comes later.

Then map this as a **design tree**: every decision branches into the decisions that hang off it. Put each question to one test: **could what is found change the options or the recommendation?**

- **Fact**: what is found answers it ("does this repo already have such a feature?"). Look it up, and ask only for one that no source you can reach holds, such as the user's own deadline.
- **Informed**: the user decides, and what is found could move the options or your recommendation ("which library?"). Research it first, then ask it with what was found.
- **Taste**: preference, priority, or how much risk to accept ("which permission mode?"). Nothing found would move it, so ask it without research.

Work the tree in **rounds**. The **frontier** is every decision whose prerequisites are already settled: the questions you can ask _now_ without guessing at answers you haven't heard yet. A frontier question is **ready** when nothing is left to look up for it: taste at once, the others as soon as the research they hang on is back, a shared lookup included. Research that found nothing counts as back; say so in the question. Whatever the research found, the question also says what was _not checked_, where that could matter to the answer, and names each option dropped before the research, so the user can bring it back. So the first round is usually taste, while sub-agents research the informed questions; where nothing is ready, wait for the research. Ask a few ready questions a round, four at most, the ones the most other decisions hang off first, each numbered with your recommended answer; the rest of the frontier waits for a later round. Then wait for the user's answers before the next round.

Put a round through the question tool where the harness has one. Where it has none, format it like so:

```
❓ **Q1** - **<question title>**: <question body, might be multiple paragraphs, including multiple choices>

➡️ <your recommended answer, and what it rests on>

---

❓ **Q2** - **<question title>**: <question body, might be multiple paragraphs, including multiple choices>

➡️ <your recommended answer, and what it rests on>
```

Before you put a round, sort each of its questions by what would show the user the difference between its options:

- **The options open different further questions**: the page shows where each one leads.
- **How one screen looks**, in two questions or more: the page shows a **mock-up** of that screen, which changes with every option pressed. It fits where the screen's purpose is settled and each option holds together with every answer to the others. Once a screen has a mock-up, every later question about its look goes on it, a single one too.
- **A choice between quite different designs**, or a screen whose purpose is still open: call the Skill tool with "design-it", which agrees the purpose and has separate variants built.
- **Anything else**, options that differ only in what gets built among them: words are enough.

Where a question of the round is one of the first two, read [PAGE.md](PAGE.md) and make the round's page first. Put a round with neither straight away.

A mock-up takes minutes to write. Hold its questions back for a later round as you do an informed question, and have a sub-agent write it while the user answers others (PAGE.md, *A mock-up*). Where only questions about the screen are left, wait for it.

Word each question so "yes" accepts your recommended answer.

Say with each recommendation what it rests on: code, a document, a measurement (name which), or taste. One that leans on a fact you have not looked for marks an informed question: hold it back and research it.

Each round the user answers reshapes the tree: settled decisions push the frontier outward and unblock questions that depended on them. Recompute the frontier, start the research its new questions need, and ask the next round. A question whose answer depends on another question still open in this round belongs to a _later_ round, not this one.

Finding _facts_ is your job: don't ask the user for anything you could look up yourself. When a fact or informed question on the frontier needs one, dispatch a sub-agent with a fresh context window, one for each question, several at the same time. A fact or measurement that several open questions hang on is a question of its own: one sub-agent looks it up, once, and the other briefs say it is being looked up elsewhere. A brief asks for nothing the decision does not need, and carries:

- **The decision**: the question, its two or three strongest options, your recommendation as it stands, and the one or two findings most likely to change it. For a fact, the question and what hangs on the answer.
- **Where to look**, the cheap look first: the code and the rest of the environment (filesystem, tools, etc.), and the official documentation where the question is about something outside it. Prior art and the wider web come after, only while the recommendation is still open. Build something to measure it only where the result would decide between the options. Any other measurement, and how to build what is picked, is left to the run.
- **When to stop**: once the recommendation is settled: each finding the brief names is found or ruled out, or no source in reach would show it. For a fact, once it is found.
- **What to bring back**: what was found, each with its source, and what was not looked at or measured, as _not checked_.

Where a finding contradicts an answer the user already gave, put that question again with the finding. The _decisions_ are the user's: put each to them and wait. How to carry a decision out is not one of them where the work itself can settle it, by trying, measuring or reading the code: leave it to the run, and say so. A measurement the research left to the run goes with it, named as _not checked_.

The session is done when the frontier is empty: every branch of the design tree visited, every fact a decision needs looked up, nothing left silently assumed. Where the session made a page, make the finished one now (PAGE.md, *At the end*). Do not act on it until the user confirms you have reached a shared understanding.
