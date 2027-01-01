# The run's page: commands and data

Read when a run records something for its page, or makes it. When each command
runs is [SKILL.md](SKILL.md)'s *The run's page*, and in a `thegraph-herdr` run
its own *The run's page*.

A run keeps a **record**, `<run sheet without .md>.record.jsonl`, which only the
script writes, each line with the time it was written. Every command is

```sh
node <thegraph>/scripts/run-page.mjs <command> --run-folder <run folder> …
```

run in the repository, `<thegraph>` being this folder and `<run folder>` the one
`check-it` is given. A command that refuses says what to correct, records
nothing and exits 1. A run that began without a record answers `no record: …`
to every command and exits 0: go on, and end that run with its text report.

| Command | Records |
|---|---|
| `begin [--from <earlier run folder>]` | the run's start; on a record already there, that the run was picked up again, the time in between left out of its length |
| `plan <file>` | the issue, its sub-issues and what was agreed; later, a sub-issue found during the run |
| `step <write\|check\|fix> --issue <issue> [--label <text>]` | that this step begins, which ends the one before it |
| `step end` | that the step under way ended with no commit and no step after it |
| `items --issue <issue> [--report <findings report>] <file>` | findings and decisions, or what changed in one already given |
| `ask [--issue <issue> <file>]` | that the run waits for the person from now, and the questions put |
| `answer [--issue <issue>] [<key>=<answer> …]` | that the wait ended, and each answer: an option's number, or the person's own words, quoted |
| `commit [--issue <issue>] <hash>` | a commit made with `git` itself |
| `page [<file>]` | makes the page and prints its path |

`check-it.mjs` records each review and each commit it makes by itself. A commit
ends the last step of its issue.

An issue is written as it is in `plan`, and quoted in a shell, where a bare `#`
begins a comment: `--issue '#13'`. Where `--issue` may be left out, it is the
issue of the last step begun. Each `<file>` is JSON, written in the run folder with the session's file tool.
**Its text is what the person reads on the page: Korean, one plain sentence
each, the evidence itself and not a path**, since the run's files are deleted
and the page is not. Identifiers, file names and quoted output stay as they are.

## `plan`

```json
{
  "issue": {"id": "#12", "title": "주문 내보내기"},
  "children": [{"id": "#13", "title": "CSV로 내보내기"}],
  "agreed": [["범위", "#13"], ["끝나면", "push하고 이슈 닫기"]]
}
```

`issue` is the anchor in a cluster, and `children` is left out for a single
issue. The first `plan` gives these two, and the one after the confirm stop
`agreed`: every value of the run's agreement, with the scope, the
models and the tests. A sub-issue found during the run is added with the item
that led to it: `{"children": [{"id": "#15", "title": "…", "from": "#13/2"}]}`.

## `items`

A list of items, each given once, or one item by itself:

```json
[
  {"n": 1, "group": "fixed", "title": "빈 주문에서 멈춤", "from": ["reviewer 1", "lens 2"],
   "evidence": [["확인", "주문이 없으면 오류로 끝났습니다"], ["고침", "빈 파일을 만듭니다"]]},
  {"key": "encoding", "group": "session", "title": "글자 인코딩을 무엇으로 할까?", "short": "글자 인코딩",
   "evidence": [["실행", "표 프로그램 두 개로 열어 보았습니다"]],
   "options": [["UTF-8", "두 프로그램에서 모두 열립니다"], ["EUC-KR", "한 프로그램에서 깨집니다"]]}
]
```

| Field | Holds |
|---|---|
| `n` or `key` | a finding's number in the findings report; for anything else a short name, such as `encoding` |
| `group` | see below |
| `title`, `short` | the finding or the question; `short` where the title is too long for the tree |
| `from` | for a finding, each review and its number there: `reviewer 2`, `refactoring 1`, `lens 3`; where a review ran again on the issue, `reviewer 2.1` is the first finding of its second run |
| `evidence` | one pair or more: what it is, and what it showed |
| `options` | each option and what follows from it, the chosen one first, or named by its number as `chosen` |
| `commit`, `filed` | what came of it: a hash, an issue. Given wherever it is known: left out, a `fixed` or `session` item shows the issue's first commit made after it was recorded, and any other none |

| `group` | For |
|---|---|
| `open` | left for the person; a finding with no `options` gets three: 1 fix it, 2 file it, 3 leave it |
| `person` | decided by the person; `answer` puts an item here |
| `session` | a call the run made itself after looking into it, with two options or more |
| `fixed` | fixed without asking, or about to be |
| `filed` | gone into an issue, named as `filed` |
| `dropped` | needs no fix |

**With `--report`, the list is that report's findings, every one and once**,
beside any decisions. A defect two reviews found is one finding with both in its
`from`, and counts once. The script counts against the report: its
`Findings: <n>` line and its numbered lines (`check-it`'s *One report* holds the
form), and the count the last run of each review gave, so a finding of that run
which no number names is refused too. A report it cannot count is corrected to
that form, never worked around.

**Without it, an item already given takes only what changed**:
`{"n": 3, "group": "filed", "filed": "#20"}`. One the person decided keeps its
group and takes only `commit` or `filed`.

## `ask` and `answer`

The file `ask` takes is `items` data: a new question whole, with its `key` and
`options`, which is `open` unless it says otherwise; one already recorded by its
number or key alone, `{"n": 2}`. With no file, `ask` records only that the wait
begins.

`answer` names each by its number or key, and the option by its place from 1:
`answer --issue '#13' 2=1 encoding='both, by a flag'`. With nothing named, it
records only that the wait ended.

## `page`

```json
{"done": "주문을 CSV로 내보냅니다", "results": {"#13": "표 프로그램 두 개로 열어 확인했습니다"}, "closed": ["#13"]}
```

`done` is what the run has done so far, in one sentence, and is needed the first
time.
`results` has a sentence for each issue: what was checked, and what was not.
`closed` names the issues closed. What is left out stays as it was last given.
The commits' sizes, the hashes they have now and whether they are pushed are
read from `git`.
