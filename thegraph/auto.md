# An auto run

Read where the person typed `auto` with the command (`/thegraph auto <issue>`,
`/thegraph-herdr auto <issue>`), before `read-it` is called, and by a worker whose
brief holds an `Auto run:` line.

**Everything is agreed at the start, and nothing is asked until the end.** The
confirm stop takes every answer the run will need, or, where the issue waits on a
choice, the call that holds the choice does (*A choice first*). From the go-ahead there to
*The end*, below, nobody is there to answer: every line in `thegraph`,
`thegraph-herdr` and the skills they call that asks, stops for, waits on or puts something to the person
is settled as *When something would be asked* says. Everything else in those skills
holds as written. A message the person sends in between is still theirs, and is
followed.

`auto` in this file is the run's word. A worker's permission mode is also called
`auto` in one of its values, and is always written here as the permission mode.

## The start

**Look before the call that takes the agreement at what an ordinary run meets after
it**, so it is asked while the person is there: the tree (`git status --porcelain`), the branch
against its upstream (`thegraph-herdr`'s `worker.mjs fetch`; in `/thegraph`, `git
fetch` and a count of the commits behind), and an earlier sheet or another live run,
as in any run.

**`read-it` returns one more line**, for each issue (its *Whether it can run in
auto*):

- **`auto: no` for a single issue**, or for every child of a cluster: say why, and go
  on as an ordinary run to its end, its `auto` line not written and the rest of this
  file not used.
- **`auto: no` for some children**: they are left out of this run, and so is each
  child one of them blocks. The confirm stop names each with its reason, and the
  others run in auto.
- **`auto: no until answered`**: its question goes into the confirm stop, and the
  answer settles whether it is a yes.
- **`auto: no until chosen`**, which only a single issue gets: *A choice first*, below.

**The agreement holds more**, beside the four values of `thegraph`'s confirm stop, in
the same one question. Its options are *as shown* and *run it without auto*; a typed
answer changes only what it names. **Where the run turns out an ordinary one after this
question was put**, ask at once, while the person is there, what an ordinary confirm stop
still lacks: its own agreement and, in `thegraph-herdr` with `non-skip`, the workers'
permission mode.

| Value | What is proposed |
|---|---|
| which issues run | each `auto: yes`, in order, and each one left out with why |
| push and close | each finished issue, whether or not another was left out; an anchor only where none of its children is open. An issue whose acceptance asks for a person's check is named: its commit goes out and it stays open |
| the repository's stand-ins | each on the `stand-ins` line this work may need: its exact command, what it would measure, and whether it opens a window. Asked in each auto run, never carried over from an earlier one; no value where the line holds none |
| a stuck worker's next attempt (`thegraph-herdr`) | one new worker on the same model at effort `high`, and none where the stuck one already ran at `high`. More, such as another model, or less runs only where the person types it |
| the folder-trust dialog (`thegraph-herdr`, in a worktree of its own) | the conductor may answer it with yes, for that worktree only |

- **The workers' permission mode is not asked** (`thegraph-herdr`). It is `skip` on
  Claude Code and `yolo` on Codex, as in any run; with `non-skip` it is the permission
  mode `auto` on Claude Code and `approve-for-me` on Codex, the one left that waits for
  nobody. One the person names holds, except `manual` and `on-request`, which wait for a
  person: say so, and use the one `non-skip` gives. The line that names the mode is
  `thegraph-herdr`'s.
- **This session's own permission mode** is the person's to set: say that one which
  asks will hold the run at its first prompt.

Write `auto: yes` on the run sheet under `stand-ins`, and the added values under
`## Answers`: `agreement, a stuck worker's next attempt` and `agreement, stand-ins`.
**A value the person declined reads `ask`, which here means left for the end**: a push
not agreed is not made.

### A choice first

An issue that is `auto: no until chosen` can run in auto once the person has chosen.
**The choice and the agreement go in one call, and its answer is the go-ahead.**

1. **Which call it is.** On the open-decision route the confirm stop takes the reading
   and any missing information, and says that the choice comes next, after `lens` has read the options, and
   that the rest can run in auto from there; the call after `lens` holds the choice. On
   any other route it is the confirm stop itself.
2. **Before the call, judge each option as if it were chosen**: what the change would
   then do and leave alone (its ②), its route, and whether the rest could run in auto or
   which reason would still stand.
3. **The call shows that for each option**, and for a prose or code route what a confirm
   stop shows before its question: the table of the reviews' runners and models, and
   which reviews will run on which signal. On the code route ② names the seams. Its
   questions are
   - the choice, each option with its consequences;
   - the agreement, for the options whose rest can run in auto. Beside *as shown*, its
     *run it without auto* says what that is here: on the open-decision route the run
     ends with the choice made, and on any other it goes on as an ordinary run;
   - the test suite and the lanes, where an option leads to the code route and the
     project has them;
   - the worker's model (`thegraph-herdr`), named for each option where they differ,
     with the line on the permission mode beside it.

   Where the reading's own question makes five, a second call follows at once.
4. **On the answer, `read-it` judges the issue again.**

| The answer | What the run does |
|---|---|
| a listed option, now `auto: yes`, and the agreement given | the rest runs in auto, from *What the sheet then holds*, below |
| an option that leaves another reason standing, or *run it without auto* | say which it was. The run stays ordinary: it ends there on the open-decision route, and on any other first asks what its confirm stop still lacks (*The start*) |
| a choice typed in the person's own words | write its ② and judge it. Where it is `auto: yes` and needs nothing the call did not show, say its ② in a line and go on as in the first row. Where it needs more, such as another route's test suite or a server, ask for that alone, now, while the person is there |
| no choice | the run ends there, the choice still open |

**What the sheet then holds**: the choice under `## Answers`, `auto: yes`, the `route` of
the chosen option, the agreement's values, and the steps of that route added after the
ones done. The choice and its ② go into the issue's text for `check-it`, under
`## Changed by the person during the run`, and `plan` records what was agreed. The run
sheet, its run folder and the files named after it stay until this run's end, not until
the choice.

## When something would be asked

**Take the first row that fits.**

| What came up | What the run does |
|---|---|
| a value of the agreement covers it | what the value says |
| it needs what the agreement does not hold: a server, machine or stand-in it does not name, the test suite or a lane not agreed, another run's commits in a push, another session's files, a line in a guidance file or the refactoring standard, a check to build, a tracker write no value covers | not done, and left for the end. The issue goes on where it can finish without it, and is left out where it cannot |
| it changes the agreed scope or direction, or is hard to undo: deleting what cannot be restored, a deploy, a public name, a new screen nobody agreed | not done, even where the evidence favours it. The issue is left out |
| something holds the run up: a prompt, a file, a conflict, a changed issue | *What holds the run up*, below |
| the work failed: `stuck`, an exit, repairs that stopped ([`check-it`](../check-it/SKILL.md)'s *When repairs stop*) | *Left out*, below |
| anything else: a worker's `question`, a finding that needs a decision, two ways to read a detail, a seam, a look | *Settle it*, below |

### Settle it

1. Name what would have to be known to decide it.
2. Find that out: run it, measure it, read the code, the documents and the source.
3. **Where that settles it, decide.**
4. **Where it stays unknown, or is purely taste, finish with the option easiest to
   change**, and leave the question for the end. A look is rendered first, and the
   image's path is part of what is left.

**Record each one on the run's page as it is settled**, with `items`, each option
with what follows from it, and the evidence: in the group `session` at 3, `open` at 4, with the
option the work now holds named first. Whoever settles it records it: a worker for
its issue, the session the person talks to for the rest.

**A finding `check-it` left unfixed** that needs a decision is settled the same way.
Decided, its fix is a commit of its own where that is small. Where it is not small, it
becomes a sub-issue of the issue worked and joins this run only where that
issue's agreed acceptance cannot hold without it, on the model agreed for that issue;
otherwise it goes into the one issue with the decision and its evidence. A finding with no decision in
it follows the agreement as in any run.

**An agreed stand-in runs with no further yes**, by the command agreed, wherever
`check-it` or `ask-it` would offer it: to prove the issue's own change or an unproven
finding, before the issue's commit; and for an item carried from elsewhere, before it is
filed. What it shows is evidence like any other, and a change it shows not to work goes
back to `make-it`.

### What holds the run up

| | |
|---|---|
| a refused claim | never `--take`. The file is left alone; an issue that needs it goes to the end of the order, once, and is left out where the claim is refused again |
| files in the tree that no step of this run wrote | left as they are and named in the next brief as not this run's, and that commit names its paths instead of `--all`. `worker.mjs verify` then says the tree is not clean: where it names only those files, that line is taken as met, and any other line it prints stands |
| the issue changed on the tracker (`launch` exit 4) | a change that alters neither ① nor ② is saved again and the worker starts; one that alters either leaves the issue out. An issue that cannot be read is tried once more, then left out |
| a rebase conflict with a run alongside | where both commits' changes can be kept whole, *resolve it here and check again*; otherwise *stop this issue*, both as `thegraph` describes them |
| a merge git refuses over another run's uncommitted files | tried again after each issue and before the push; commits still not merged then are not pushed |
| `tree changed:` on a review | that review runs again, once; changed again, its findings stand and the result says so |
| a prompt on a worker's screen | the folder-trust dialog of the run's own worktree is answered as agreed. Every other one is answered with the option that refuses the call, after reading the screen again, and the worker is told to do it another way: a delete as [`clean-it`'s rules](../clean-it/RULES.md) write it (*How a delete is written*). Never approve one, in `skip` mode too: Claude Code's check on dangerous deletes still asks there |
| a worker `launch` reports as `unknown` | read its screen: a turn under way is left alone, and a dialog is the row above. Where neither shows after five minutes, end it and start it once more, then treat it as `stuck` |

## Left out

**Two things leave an issue out: a change it needs that *When something would be
asked* rules out, and work that failed with no attempt left.**

In `thegraph-herdr` a worker whose work failed, repairs that stopped included, gets the
next attempt the agreement holds, in place of the `stuck` row's options: end it, do 1
and 2 below, and start the new worker, its brief carrying what the first tried, what
each fix was based on, why it fell short and the stash's name. Where the agreement holds
no further attempt, the issue is left out. In `/thegraph`, which has no other worker to give it
to, repairs that stopped leave the issue out at once.

1. Put back each original under the run folder's `mutated/`, as `make-it` says.
2. Set the issue's uncommitted files aside, so the next one starts on a clean tree.
   Its files are those `check-it.mjs range --run-folder <run folder> --paths` prints,
   less the ones no step of this run wrote; where it says the diff is empty, there is
   nothing to set aside. With each path quoted, and the same paths in both:
   `git reset -q -- <path> ...`, since a stash stops on a move or a delete that is
   staged, then `git stash push -u -m "tg-<run id> <issue>" -- <path> ...`. See with `git
   status --porcelain` that none of them is left, then release them where this run
   claims its files. The stash stays until the person decides.
3. Write `stopped: <reason>` on its `## Children` line, and the same, as `stopped: waits
   on <issue>`, on each child the tracker says it blocks.
4. Record it with `items` in the group `open`: what was tried, what each fix was based
   on, what failed, the stash's name, and the person's options.
5. Go on with the next child that is not left out. Its tracker issue stays open.

## The end

**An issue is finished** where its acceptance is shown to hold, `check-it` passed, its
commit is on the branch being pushed and no human check of it is open. One that only
lacks the human check the agreement named goes out with the others and stays open.

`ask-it` runs in this order:

1. What the agreement lets it fix and file.
2. **Push and close what finished, without asking.** An issue left out does not hold the
   others. Push up to the newest commit that has, from the remote's end, only commits
   of this run that may go out, and close only the finished issues whose commits went out. What is
   after that point stays local and is left for the person: another run's commit, or one
   of an issue that is not finished, a human check that arose during the run included. A push the remote refuses is not
   forced or retried over new commits; it is left too.
3. **Make the page**: each decision the run made in `session`, each thing left in `open`,
   each issue left out among them, and in `results` a sentence for each issue.
4. **Now ask**, with the page's path: what is in `open`, as `ask-it` puts items, and
   the files kept of a failed review run. The run's files stay until this is answered.

**An answer that changes a decision is new work on its issue**: a new worker in
`thegraph-herdr`, on the model agreed for that issue, and `make-it` then `check-it` in
`/thegraph`. So is a *go on* for an issue left out, which starts from its stash. Its commit says
`Refs` where the issue is already closed, and goes out under the same push value.
From here the person is there, so what comes up is asked as in an ordinary run.
Then the page is made again, and the run ends as any run does.
