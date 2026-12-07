/**
 * Measure what `tools/list` costs a client, tool by tool.
 *
 * Every tool description, input schema and output schema this server
 * publishes is sent to the model on every single request, before the user's
 * question is read. That makes the size of `tools/list` a fixed tax on every
 * conversation, and the one number that tool-surface work (trimming prose,
 * merging a parameter, dropping an output schema) has to move.
 *
 * The number here is measured off the wire, not off the source: the script
 * starts the built server over stdio, calls `tools/list` as a client does, and
 * counts characters of the JSON that comes back. Counting the TypeScript
 * source instead would miss what Zod expands a schema into, which is where
 * most of the bytes are.
 *
 * `totalChars` is `JSON.stringify(result).length` for the whole
 * `tools/list` response — the envelope included, since the client pays for
 * that too. Per tool, `jsonChars` is the same measure over that one tool, and
 * the description/schema fields below it say where those bytes went.
 *
 * Output is JSON on stdout and nothing else, so a run can be diffed against
 * another. Deterministic and free: no model, no network.
 *
 * Usage:
 *   node scripts/eval/tools-size.mjs [--server "<command>"] [--pretty]
 */

import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { resolveServerCommand } from './server-command.mjs';

/** The server under measurement when `--server` is not given. */
const DEFAULT_SERVER = 'node dist/index.js';

/** Characters of JSON for a value that may be absent. */
function jsonChars(value) {
  return value === undefined ? 0 : JSON.stringify(value).length;
}

/**
 * Turn a `tools/list` response into the per-tool character budget.
 *
 * Pure, so the shape of the report is testable without starting a server.
 */
export function measureTools(result) {
  const tools = result.tools.map(tool => ({
    name: tool.name,
    jsonChars: JSON.stringify(tool).length,
    nameChars: tool.name.length,
    titleChars: (tool.title ?? '').length,
    descriptionChars: (tool.description ?? '').length,
    inputSchemaChars: jsonChars(tool.inputSchema),
    outputSchemaChars: jsonChars(tool.outputSchema),
    annotationsChars: jsonChars(tool.annotations),
  }));
  tools.sort((a, b) => b.jsonChars - a.jsonChars);
  return {
    totalChars: JSON.stringify(result).length,
    toolCount: tools.length,
    descriptionChars: tools.reduce((sum, tool) => sum + tool.descriptionChars, 0),
    inputSchemaChars: tools.reduce((sum, tool) => sum + tool.inputSchemaChars, 0),
    outputSchemaChars: tools.reduce((sum, tool) => sum + tool.outputSchemaChars, 0),
    tools,
  };
}

/** Start the server, ask it for its tools, shut it down. */
export async function readToolsList(serverCommand) {
  const { command, args } = resolveServerCommand(serverCommand);
  const transport = new StdioClientTransport({ command, args, stderr: 'ignore' });
  const client = new Client({ name: 'tools-size', version: '1.0.0' });
  try {
    await client.connect(transport);
    return await client.listTools();
  } finally {
    await client.close();
  }
}

function parseArgs(argv) {
  const options = { server: DEFAULT_SERVER, pretty: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--server') {
      index += 1;
      options.server = argv[index] ?? '';
    } else if (arg === '--pretty') {
      options.pretty = true;
    } else {
      throw new Error(`Unknown argument ${arg}`);
    }
  }
  return options;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const report = measureTools(await readToolsList(options.server));
  const output = { server: options.server, ...report };
  console.log(JSON.stringify(output, null, options.pretty ? 2 : 0));
}

// Only run when this file is the entry point, so another module can import the
// pure functions above without starting a server.
if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
