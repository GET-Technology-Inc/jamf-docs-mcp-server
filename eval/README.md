# Tool-selection evals

Measures what an agent does with this server's tools: which tool it reaches
for, whether the page that answers the question reaches it, whether the answer
cites that page, and what the whole exchange cost in tool calls, characters of
tool output and tokens.

The unit tests pin what the server returns when it is called correctly. They
cannot see the other half of the contract: every tool description and schema is
sent to the model before the user's question is read, and whether that prose
earns its place is a question about model behaviour. `tools/list` is 48,668
characters today, 13,842 of them `jamf_docs_search` alone. Trimming it, or
adding a parameter, is a change nothing in CI can judge. This is the lever that
judges it.

Nothing here runs in CI. It spends real money and depends on a model that
changes under you, so a baseline and a candidate are only comparable when they
are measured in the same sitting on the same machine.

## Requirements

- A built server: `npm run build`.
- The `claude` CLI on `PATH`, signed in (`claude auth`). Verified against
  2.1.337. The harness uses it as the agent; no `ANTHROPIC_API_KEY` is needed.

## Commands

```bash
npm run eval:size                      # tools/list character budget, per tool
npm run eval:cases                     # every gold page still resolves
npm run eval:run -- --label baseline   # run the dev split, write eval/results/baseline.json
npm run eval:compare -- eval/results/baseline.json eval/results/trimmed.json
```

`eval:size` and `eval:cases` are deterministic and free of model cost.
`eval:cases` makes one upstream request per gold page.

Useful flags on `eval:run`:

| Flag | Default | What it does |
| --- | --- | --- |
| `--label <name>` | timestamp | names the results file |
| `--split dev\|heldout\|all` | `dev` | which cases to run |
| `--case <id>` | | run one case; overrides `--split`, repeatable |
| `--server "<command>"` | `node dist/index.js` | the build under test. Point it at another worktree's `dist/index.js` to compare two tool surfaces |
| `--trials <n>` | `1` | repeats per case |
| `--concurrency <n>` | `3` | parallel agents |
| `--model <name>` | CLI default | passed straight to `claude --model` |
| `--budget-usd <n>` | `1` | per-run spend cap |
| `--timeout-ms <n>` | `420000` | per-run kill |
| `--save-raw <dir>` | | keep each run's raw stream-json |
| `--dry-run` | | print the commands and stop |

## What a results file says it measured

Before the first agent starts, `eval:run` asks the server under test for its
tools and stamps the results file with what came back: `toolSurface`, holding a
`fingerprint` (a digest of the whole `tools/list` response), the total
character count, and the size of each tool; plus `harness`, the commit that
scored the runs, and `serverCommand`, the resolved command that served the
tools.

That stamp is the only thing that distinguishes a baseline from a candidate.
Two files that differ only in `--label` are otherwise two runs of the same
build, and a delta table reads the same either way, so `eval:compare` prints
the comparison of the two surfaces above the metrics and says `WARNING` when
they are the same build or when a file cannot say.

Measuring the surface first also means a stale `dist` costs a second instead of
a sweep.

## Cost

Measured 2026-12-07 on the dev split (20 cases, one trial each, the CLI's
default model, which was Opus): **$3.03 in total**, median $0.14 a case, from
$0.035 for a glossary question that makes one tool call to $0.29 for one that
makes the agent read five articles. 11.7 minutes of agent time, so about four
minutes of wall clock at concurrency 3. All 30 cases three times over is
therefore on the order of $15.

`--budget-usd` caps each run. A run that hits the cap still produces a record,
with `stopReason` and `terminalReason` saying so, rather than silently
reporting fewer tool calls.

## The cases

`cases.json` holds 30 questions a Jamf administrator would type, 20 `dev` and
10 `heldout`. Iterate against `dev`; leave `heldout` unread until a change is
ready to be judged, or it stops being held out.

Each case carries the pages that answer it. `npm run eval:cases` fetches every
one through the server's own `jamf_docs_get_article` and asserts three things:
the page still resolves, the pattern still matches the URL it was written from,
and the page has a body of at least 80 characters of prose. The first two
separate "the agent got worse" from "Jamf renamed a page". The third is there
because a page that resolves to its own title and nothing else is still scored
retrieved and cited, so the case reports a number that means nothing; one such
page shipped in the first draft of `cases.json`. Whether the body actually
answers the question is a judgment made when the case is written, and no
script checks it.

The set covers Jamf Pro, Jamf School, Jamf Connect, Jamf Protect, a technical
paper, the glossary, version-pinned pages, and the two sources `jamf_docs_search`
does not reach at all: the support knowledge base and Jamf Concepts, which are
only reachable through `jamf_docs_get_toc` on a publication id.

## Reading the numbers

- **retrieved** - a gold page appeared in a tool result. This measures the
  search and TOC surface.
- **cited** - a gold page appeared in the final answer. The harness's system
  prompt asks for URLs, so `cited` tracks `retrieved` closely by construction;
  the gap between them is the agent finding the right page and then answering
  from a different one.
- **expected tool** - the case named the tools the documented path needs and the
  agent called one of them. Scored, not enforced: a case that expects
  `jamf_docs_glossary_lookup` still passes retrieval if the agent searches
  instead, and the two numbers together say whether the glossary tool's
  description is doing its job.
- **tool calls, tool result chars, turns, tokens** - the efficiency side. On the
  first baseline these are the metrics with real spread (1 to 8 calls, 373 to
  42,316 characters of tool output, mean 3.45 calls and 19,904 characters), so
  they are where a description change or a new `get_article` parameter will show
  up first.
- **invalid params** - calls the CLI rejected against the input schema before
  the server saw them. Every one is a tool-surface defect: the description or
  the schema misled the model.

Both correctness rates sat at 100% on the dev split's first baseline. That is
useful for a trimming experiment, where the question is whether anything breaks,
and useless for showing an improvement. If a change needs to show a gain, add
harder cases first; do not read a 5-point move on 20 cases as an effect, since
one flipped case is 5 points.

## First baseline

2026-12-07, dev split, 20 cases, one trial, CLI default model (Opus),
server at 6.1.1, `tools/list` 48,668 characters.

Read this table as a reference point, not as an arm of a comparison. It was
taken before the provenance stamp above existed, and in any case the model
moves under you, so a candidate is measured against a baseline re-run in the
same sitting.

| metric | value |
| --- | --- |
| retrieved | 100% |
| cited | 100% |
| expected tool | 100% |
| tool calls (mean) | 3.45 |
| tool result chars (mean) | 19,904 |
| turns (mean) | 4.45 |
| output tokens (mean) | 2,113 |
| cache read tokens (mean) | 80,058 |
| tool errors | 1 |
| invalid params | 0 |

Tool choice across the 69 calls: `jamf_docs_search` 29,
`jamf_docs_batch_get_articles` 23, `jamf_docs_get_article` 15,
`jamf_docs_glossary_lookup` 2. The agent reaches for the batch tool more often
than the single-article one, including for a single article.

The one tool error is a finding rather than noise: on
`file-share-distribution-point` the agent constructed
`https://learn.jamf.com/bundle/technical-articles/page/Setting_Up_a_File_Share_Distribution_Point.html`
and the server answered `Unrecognized URL format`. The missing piece is the
locale segment. `jamf_docs_get_article`'s example carries one
(`/en-US/bundle/...`, `src/core/tools/get-article.ts`) and the parser requires
one (`src/core/services/topic-resolver.ts`). Measured through the built server:
add `/en-US` to the URL the agent wrote and the same page comes back, 1,162
characters of it. So the defect is in the parser, not in the description: a
model that writes a bundle URL from memory and leaves the locale out gets
nothing.

## What a run is not measuring

- **One trial is noisy.** Raise `--trials` before believing a small difference.
- **The agent is not isolated from the operator.** `--tools ""`,
  `--strict-mcp-config` and a fixed `--system-prompt` keep the tool surface and
  the instructions under control, and each run gets an empty working directory,
  but the CLI still loads the user's own `~/.claude/CLAUDE.md` and installed
  plugins. On the machine where the baseline was taken that changed the
  answer's language without changing which pages were cited. It is a reason to
  measure both arms in the same sitting, not a reason to trust a number taken
  on one machine against a number taken on another.
- **Live documentation moves.** Run `eval:cases` first.
