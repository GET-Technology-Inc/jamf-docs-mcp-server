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
          arguments: { url: gold.url, summaryOnly: true, maxTokens: 500, responseFormat: 'json' },
        });
        const text = result.content.map(block => block.text ?? '').join('');
        if (result.isError === true) {
          problems.push(`${evalCase.id}: ${gold.url} -> ${text.slice(0, 200)}`);
        } else {
          console.log(`ok  ${evalCase.id}  ${gold.url}`);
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
