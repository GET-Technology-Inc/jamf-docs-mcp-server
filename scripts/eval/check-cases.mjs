/**
 * Prove that every gold page in eval/cases.json still exists, and that every
 * gold pattern still matches its own URL.
 *
 * A gold page is a claim about live Jamf documentation, and Jamf renames pages.
 * When one moves, `run.mjs` does not report an error: it reports that the agent
 * failed to retrieve it. A tool-description change measured across that moment
 * looks like a regression it did not cause. This script is the cheap,
 * deterministic check that separates the two, and it is the check that was run
 * when the cases were written.
 *
 * It fetches each gold URL through the built server's own jamf_docs_get_article
 * tool rather than with plain HTTP, so a page that exists on learn.jamf.com but
 * that this server cannot parse also counts as a failure. That is the surface
 * the agent has.
 *
 * It also asserts that the page has a body. A gold page that resolves to its
 * own title and nothing else answers no question, and the run scores it
 * retrieved and cited all the same, so the case reports a number that means
 * nothing. One such page shipped in the first draft of cases.json
 * (concepts.jamf.com/.../byod/, 52 tokens, all of it the heading "BYOD").
 *
 * What it cannot check is whether the body answers the question. That is the
 * judgment made when a case is written, and the only guard on it is reading
 * the page.
 *
 * Costs nothing but upstream requests. Run it before trusting any result.
 *
 * Usage:
 *   node scripts/eval/check-cases.mjs [--cases eval/cases.json] [--server "node dist/index.js"]
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { goldMatches } from './run.mjs';
import { ROOT, resolveServerCommand } from './server-command.mjs';

/**
 * Check one gold entry: the pattern has to match the URL it was written from,
 * and the URL has to still resolve to an article.
 *
 * The pattern check is what stops the two fields drifting apart. A pattern
 * edited to fix one case can stop matching its own URL, and then every run
 * scores that case zero while the page is perfectly fine.
 */
export function checkPatternAgainstUrl(gold) {
  return goldMatches(gold.url, gold.pattern);
}

/**
 * How many tokens of the article to ask for when testing it for a body.
 *
 * Only the start is needed, and the reply is truncated rather than refused, so
 * this is the smallest budget the schema takes (100) with room to spare.
 */
const BODY_TOKEN_BUDGET = 400;

/**
 * The fewest characters of prose a gold page may carry.
 *
 * Measured over the 39 gold pages on 2026-12-07: the shortest real one is a
 * glossary entry at 161 characters (`zero_touch_deployment`, a single
 * sentence), and the title-only page this check exists for is at 0. 80 sits
 * between them with a factor of two either way, which is as tight as a
 * threshold can be with a glossary in the set.
 */
const MIN_GOLD_PROSE_CHARS = 80;

/**
 * The prose in an article body: everything that is not a heading, a horizontal
 * rule, or one of the italic source lines the server appends.
 *
 * Headings are dropped because a title-only page is all heading, which is the
 * thing being detected. Bullets and numbered steps are kept, since a page that
 * answers a question with a list of steps is answering it.
 */
export function proseChars(markdown) {
  return markdown
    .split('\n')
    .map(line => line.trim())
    .filter(line => line !== '' && !line.startsWith('#') && !/^-{3,}$/.test(line))
    .filter(line => !(line.startsWith('*') && line.endsWith('*')))
    .join(' ')
    .length;
}

async function main(argv) {
  let casesFile = 'eval/cases.json';
  let serverCommand = 'node dist/index.js';
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === '--cases') {
      index += 1;
      casesFile = argv[index];
    } else if (argv[index] === '--server') {
      index += 1;
      serverCommand = argv[index];
    } else {
      throw new Error(`Unknown argument ${argv[index]}`);
    }
  }

  const { cases } = JSON.parse(fs.readFileSync(path.resolve(ROOT, casesFile), 'utf8'));
  const transport = new StdioClientTransport({
    ...resolveServerCommand(serverCommand),
    stderr: 'ignore',
  });
  const client = new Client({ name: 'check-cases', version: '1.0.0' });
  await client.connect(transport);

  const problems = [];
  const ids = new Set();
  let checked = 0;
  try {
    for (const evalCase of cases) {
      if (ids.has(evalCase.id)) {
        problems.push(`${evalCase.id}: duplicate case id`);
      }
      ids.add(evalCase.id);
      if (evalCase.split !== 'dev' && evalCase.split !== 'heldout') {
        problems.push(`${evalCase.id}: split must be dev or heldout, got ${evalCase.split}`);
      }
      for (const gold of evalCase.gold) {
        checked += 1;
        if (!checkPatternAgainstUrl(gold)) {
          problems.push(`${evalCase.id}: pattern ${gold.pattern} does not match its own url ${gold.url}`);
        }
        const result = await client.callTool({
          name: 'jamf_docs_get_article',
          arguments: { url: gold.url, maxTokens: BODY_TOKEN_BUDGET, responseFormat: 'json' },
        });
        const text = result.content.map(block => block.text ?? '').join('');
        if (result.isError === true) {
          problems.push(`${evalCase.id}: ${gold.url} -> ${text.slice(0, 200)}`);
          continue;
        }
        const prose = proseChars(JSON.parse(text).content ?? '');
        if (prose < MIN_GOLD_PROSE_CHARS) {
          problems.push(
            `${evalCase.id}: ${gold.url} resolves but carries ${prose} characters of prose ` +
            `(under ${MIN_GOLD_PROSE_CHARS}), so it answers nothing`,
          );
        } else {
          console.log(`ok  ${evalCase.id}  ${String(prose).padStart(5)}c  ${gold.url}`);
        }
      }
    }
  } finally {
    await client.close();
  }

  console.log('');
  console.log(`${cases.length} cases, ${checked} gold pages, ${problems.length} problems`);
  for (const problem of problems) {
    console.log(`PROBLEM ${problem}`);
  }
  if (problems.length > 0) {
    process.exitCode = 1;
  }
}

if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main(process.argv.slice(2));
}
