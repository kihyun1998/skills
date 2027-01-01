# The page: commands and data

Read when a question's options open different further questions, when a question is to be seen on a mock-up of a screen, or when a session that made a page ends. The page shows the user what follows from each option while you ask, in words or on a mock-up of the screen, and at the end what was decided and how the decisions connect. It is for reading: the answer still comes through the question tool.

`scripts/grilling-page.mjs`, beside this file, puts your data into a fixed page, so you write data and no HTML; a mock-up alone is HTML, in a file of its own. Keep **one data file for the session**, JSON, in the folder the harness gives you for temporary files, and edit it each round.

```sh
node <ki-grilling>/scripts/grilling-page.mjs ask [--page <path>] <file>
node <ki-grilling>/scripts/grilling-page.mjs done --page <path> <file>
node <ki-grilling>/scripts/grilling-page.mjs check <file>
```

`check` looks at the mock-ups of the round and makes no page. The other two print `page: <path>`. The first `ask` makes the session's page; every later command gets that path as `--page` and writes the same page again. A command that refuses says what to correct and writes nothing.

Each opens the mock-ups it shows in an installed Chrome, in every combination of the round's options, and refuses one where something is cut, covered, overlaps or runs off the frame. Where it prints `mock-up not checked: …` instead, the page is made: tell the user with the round that the mock-up was not checked. `GRILLING_PAGE_CHROME` names a Chrome that is not in its usual place.

## Each round that gets the page

1. Work out what follows from each option of the question: what it settles, and which further questions it opens.
2. Bring the data up to date: the answers so far, this round's questions, and the questions their options open.
3. Run `ask`, then put the round as always, the page's path in the text of the first question the page shows options for, since the question window can hide what you wrote before it. Leave opening the page to the user.

Where the page cannot be written, put the round without it.

## A mock-up

1. Write a data file for the mock-up alone, beside the session's: the screen in `screens`, and its questions, all in `round`, with their options and `why`. Its own file, since you go on editing the session's.

   ```json
   {
     "topic": "주문 화면", "title": "주문 화면의 모양을 정합니다", "round": ["menu", "list"],
     "screens": [{"key": "orders", "title": "주문 화면", "mockup": "orders.html"}],
     "questions": [
       {"key": "menu", "screen": "orders", "title": "메뉴는 어디에 둘까요?", "why": "메뉴가 세 개뿐입니다.", "options": [{"label": "왼쪽"}, {"label": "위"}]},
       {"key": "list", "screen": "orders", "title": "주문은 어떤 모양으로 보여 줄까요?", "why": "여러 주문을 견주어 봅니다.", "options": [{"label": "줄 목록"}, {"label": "카드"}]}
     ]
   }
   ```

2. Dispatch a sub-agent with a fresh context window to write it. Give it the path of [MOCKUP.md](MOCKUP.md), which is its brief, the data file, the path in `mockup`, and what the screen is for; where the screen exists, the files that draw it.
3. Put other rounds meanwhile. Once the sub-agent is back, copy the screen and its questions into the session's data, and put them in a round as above.

A screen has **one mock-up for the whole session**: for a later question about it, have the same file changed, the answered questions kept in it. What the mock-up cannot show of a screen (a native control, motion) goes into the question's words.

## At the end

In a session that made a page, bring the data up to date with every answer, those of rounds without a page included, write `title` as what was decided, run `done`, and give the path when you ask for the last confirmation, so the user confirms against it. Where they correct something, change the data and run `done` again before you go on. Delete the data files and the mock-ups once they have confirmed. The page stays on the user's machine until they have it deleted.

**It is never published**: it can hold a private project's details, so neither the file nor its path goes into an issue, a commit or an upload. What a ticket needs from it is written there in words.

## The data

Its text is what the user reads: their language, one plain sentence each. The page's own labels are Korean.

```json
{
  "topic": "주문 내보내기",
  "title": "주문을 어떻게 내보낼지 정합니다",
  "round": ["way", "name"],
  "questions": [
    {"key": "store", "title": "주문은 어디에 쌓이나요?", "answer": "가게 데이터베이스 하나"},
    {"key": "way", "title": "주문을 어떻게 내보낼까요?", "short": "내보내는 방법", "why": "가게마다 쓰는 프로그램이 다릅니다.",
     "options": [
       {"label": "파일로 받기", "then": ["주문 화면에 받기 버튼이 생깁니다"], "opens": ["columns"]},
       {"label": "메일로 보내기", "then": ["날마다 아침에 보냅니다"], "opens": ["sender"]}
     ]},
    {"key": "name", "title": "버튼 이름은 무엇으로 할까요?"},
    {"key": "columns", "title": "어떤 칸을 넣을까요?"},
    {"key": "sender", "title": "어느 주소로 보낼까요?"}
  ]
}
```

| Field | Holds |
|---|---|
| `screens` | each screen that has a mock-up; `mockup` is its path from the data file's folder |
| `topic`, `title` | the subject in a few words, the root of the finished tree; the page's heading, one sentence |
| `round` | the keys of every question asked now, those without options too, so the count is right |
| `questions` | every question of the session in the order asked, then the ones known to be coming. The order counts: a decision hangs off an earlier one, never a later |
| `title`, `short` | the question; `short` where the title is too long for the tree |
| `screen` | the key of the screen a question is about, where its options are seen on the mock-up. The question's `key` is then an attribute's name: small letters, digits and hyphens |
| `options` | once the question was asked they keep their order, since answers name them by number. Given only to a question whose options open different questions or are seen on a mock-up; any other in the round has its title alone |
| `recommended` | the number of the recommended option, 1 where left out |
| `why` | what the recommendation rests on; needed with `options` |
| `then`, `opens` | what the option settles, a sentence each; the keys of the questions it opens, each in `questions`, by its title alone where no more is known. With `screen`, `then` is left out and `opens` is given only where there is one |
| `answer` | the option's number from 1, or the answer in the user's own words |
| `earlier` | for a question put again, each answer it had: `{"answer": 2, "why": "…"}`, `why` being what made you ask again. In the round, `answer` is left out |
| `from` | the earlier question whose answer led to this one, where that answer's own `opens` does not say so: nothing foretold this question, or the answer is in the user's own words, which open nothing by themselves. `null` where it follows from no question though an option foretold it |
| `moot` | why a question needs no answer after all: one an answer opened and you never asked, or one whose answer no longer holds |

**The data holds what was worked out before the question was asked.** A decision asked without the page has its question and its answer: consequences written in afterwards would be invented.

`done` draws the tree from the questions that have an answer. What only an earlier answer opened is struck out by itself. A mock-up is shown as decided, and beside it the page says which answers are not in it. It refuses a question with neither `answer` nor `moot`, except one that only an option not chosen would have opened.
