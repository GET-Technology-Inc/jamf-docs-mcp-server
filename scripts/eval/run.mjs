/**
 * Ask an agent the questions in eval/cases.json with only this server's tools,
 * and measure what it did.
 *
 * Why this exists: every change to a tool description, a parameter, or an
 * output schema is a change to how a model behaves, and nothing in the test
 * suite can see that. Unit tests pin what the server returns when it is called
 * correctly. They cannot tell whether a 7,162-character search description
 * earns its place, whether an agent reaches for jamf_docs_glossary_lookup when
 * the question is a definition, or whether trimming prose makes the agent fetch
 * three articles where it used to fetch one. That is what this measures.
 *
 * The agent is the `claude` CLI in print mode, which is the cheapest real agent
 * available on a developer machine: it speaks MCP, it reports tool calls and
 * token usage as JSON, and it needs no API key of its own. The tools it is
 * given are exactly this server's, and nothing else (`--tools ""` removes the
 * built-in tools, `--strict-mcp-config` ignores whatever MCP servers the
 * developer has configured). Each run gets an empty working directory so no
 * project file steers it.
 *
 * What a number here is, and is not:
 *
 *   - `retrieved` means a gold page reached the agent in a tool result. It
 *     measures the search and TOC surface.
 *   - `cited` means a gold page appears in the final answer. The system prompt
 *     below asks for URLs, so `cited` is close to `retrieved` by construction;
 *     the gap between them is the agent retrieving the right page and then
 *     answering from the wrong one.
 *   - The token counts come from the CLI's own usage report. Most input tokens
 *     are cache reads, and the tool definitions are in every one of them, which
 *     is the point: `toolsListChars` from tools-size.mjs is the fixed part.
 *   - One trial per case is noisy. A single flipped case on a 20-case split
 *     moves a rate by 5 points, so do not read a 5-point move as an effect.
 *     Raise `--trials` before believing a small difference.
 *
 * This is not wired into CI: it costs real money and depends on a model that
 * changes under you. It is a lever you pull deliberately, with the baseline and
 * the candidate measured in the same sitting.
 *
 * Usage:
 *   node scripts/eval/run.mjs --label baseline --split dev
 *   node scripts/eval/run.mjs --label trimmed --server "node ../trimmed/dist/index.js"
 *   node scripts/eval/run.mjs compare eval/results/baseline.json eval/results/trimmed.json
 */

import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, resolveServerCommand } from './server-command.mjs';
import { measureTools, readToolsList } from './tools-size.mjs';

/** The name the MCP server is registered under, and so the tool-name prefix. */
const SERVER_KEY = 'jamfdocs';

/**
 * The agent's instructions, fixed so that a run measures the tool surface
 * rather than the operator's preferences.
 *
 * It asks for URLs because `cited` is otherwise a measurement of answer
 * formatting. It names no tool: which tool to reach for is what is being
 * measured.
 */
export const AGENT_SYSTEM_PROMPT = [
  'You are helping a Jamf administrator answer a question from Jamf official documentation.',
  'Use the tools available to you to find the answer.',
  'Answer in English, however the question is written.',
  'Finish with the full https URL of every documentation page you relied on.',
].join(' ');

const DEFAULTS = {
  server: 'node dist/index.js',
  cases: 'eval/cases.json',
  split: 'dev',
  trials: 1,
  concurrency: 3,
  budgetUsd: 1,
  timeoutMs: 420_000,
};

// ---------------------------------------------------------------------------
// Gold matching
// ---------------------------------------------------------------------------

/** Characters a `*` may not cross, so a wildcard stays inside one segment. */
const WILDCARD_STOP = /[\s"'<>)\]/]/;

/** Characters that may not follow a match, because the page address goes on. */
const SLUG_CHAR = /[a-z0-9_/-]/;

/** What may sit between the end of a match and the end of the page address. */
const PAGE_SUFFIXES = ['', '/', '.htm', '.htm/', '.html', '.html/'];

/**
 * Whether a match that reaches `at` ends where the page address ends.
 *
 * A `.html` suffix and a trailing slash are the same page, so both are allowed
 * to follow it; more slug characters or another path segment are not. Without
 * that, `.../smart_groups` scores a hit on `.../smart_groups_and_more`, and
 * `.../byod` scores a hit on every one of its child pages, which is how a
 * pattern silently grades the whole subtree it heads. A `.` may follow, so a
 * URL that ends a sentence still matches.
 */
function endsPageAddress(text, at) {
  return PAGE_SUFFIXES.some(suffix => {
    if (!text.startsWith(suffix, at)) return false;
    const next = text[at + suffix.length];
    return next === undefined || !SLUG_CHAR.test(next);
  });
}

/**
 * Whether the literals from `index` on appear in order from `at`, each after a
 * wildcard run. Every start for a literal is tried, so a later occurrence can
 * satisfy the end-of-address check when the first one does not.
 */
function matchesRest(text, literals, index, at) {
  if (index === literals.length) return endsPageAddress(text, at);
  const literal = literals[index];
  for (let start = at; ; start += 1) {
    if (
      text.startsWith(literal, start) &&
      matchesRest(text, literals, index + 1, start + literal.length)
    ) {
      return true;
    }
    if (start >= text.length || WILDCARD_STOP.test(text[start])) return false;
  }
}

/**
 * Whether a gold pattern appears in a piece of text.
 *
 * A pattern is a piece of a documentation URL, lowercase, where `*` stands for
 * any run of URL characters within one path segment. That is there for bundle
 * versions: a pattern of `jamf-pro-documentation-` then `*` then
 * `/smart_groups` matches the page whether the agent cites the `-current`
 * alias or the `-11.34.0` edition, and still will after Jamf ships 11.35.
 *
 * `*` is the only metacharacter, and the pattern is matched literally rather
 * than compiled into a regular expression: the dot in `concepts.jamf.com` is a
 * dot. A regular expression would have to escape every pattern on the way in,
 * and one missed escape there turns that dot into "any character", which
 * scores a hit for a host nobody published.
 */
export function goldMatches(text, pattern) {
  const haystack = text.toLowerCase();
  const literals = pattern.toLowerCase().split('*');
  const head = literals[0];
  // Every occurrence of the first literal is a candidate start. The loop bound
  // is what carries a pattern that begins with `*`, where that literal is
  // empty and `indexOf` hands back the position it was given.
  for (let start = 0; start <= haystack.length; start += 1) {
    start = haystack.indexOf(head, start);
    if (start === -1) return false;
    if (matchesRest(haystack, literals, 1, start + head.length)) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Reading one run off the CLI's stream-json output
// ---------------------------------------------------------------------------

/** `mcp__jamfdocs__jamf_docs_search` -> `jamf_docs_search`. */
export function toolBaseName(name) {
  const match = /^mcp__[^_]+(?:_[^_]+)*__(.+)$/.exec(name);
  return match === null ? name : match[1];
}

/** The text of a tool result, which the CLI sends as a string or as blocks. */
function toolResultText(content) {
  if (typeof content === 'string') {
    return content;
  }
  if (Array.isArray(content)) {
    return content.map(block => (typeof block.text === 'string' ? block.text : '')).join('');
  }
  return '';
}

/**
 * A tool result the CLI flagged as an error is one of two different failures,
 * and tool-description work cares which.
 *
 * `invalid_params` means the call never reached the server: the arguments did
 * not satisfy the input schema. That is the description's fault, or the
 * schema's. Anything else is the server answering with an error, which is a
 * server or upstream problem.
 */
function classifyToolError(text) {
  return /^input validation error/i.test(text) || /^invalid input/i.test(text)
    ? 'invalid_params'
    : 'tool_error';
}

/**
 * Read a run's stream-json output into the one shape everything else scores.
 *
 * Unparseable lines are counted rather than thrown on: a crashed run should
 * report what it managed to do, and `malformedLines > 0` is visible in the
 * results file.
 */
export function parseStreamJson(output) {
  const trace = {
    model: null,
    serverTools: [],
    toolCalls: [],
    toolErrors: [],
    toolResultChars: 0,
    toolResultText: '',
    finalText: '',
    turns: 0,
    usage: {
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheCreationTokens: 0,
    },
    costUsd: null,
    subtype: null,
    stopReason: null,
    terminalReason: null,
    permissionDenials: 0,
    isError: false,
    malformedLines: 0,
  };
  const assistantText = [];
  const resultTexts = [];
  const names = new Map();

  for (const line of output.split('\n')) {
    if (line.trim().length === 0) {
      continue;
    }
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      trace.malformedLines += 1;
      continue;
    }

    if (message.type === 'system' && message.subtype === 'init') {
      trace.model = message.model ?? null;
      trace.serverTools = Array.isArray(message.tools) ? message.tools : [];
    } else if (message.type === 'assistant') {
      for (const block of message.message?.content ?? []) {
        if (block.type === 'tool_use') {
          names.set(block.id, block.name);
          trace.toolCalls.push({ name: toolBaseName(block.name), input: block.input ?? {} });
        } else if (block.type === 'text' && typeof block.text === 'string') {
          assistantText.push(block.text);
        }
      }
    } else if (message.type === 'user') {
      for (const block of message.message?.content ?? []) {
        if (block.type !== 'tool_result') {
          continue;
        }
        const text = toolResultText(block.content);
        trace.toolResultChars += text.length;
        resultTexts.push(text);
        if (block.is_error === true) {
          trace.toolErrors.push({
            name: toolBaseName(names.get(block.tool_use_id) ?? 'unknown'),
            kind: classifyToolError(text),
            message: text.slice(0, 300),
          });
        }
      }
    } else if (message.type === 'result') {
      trace.turns = message.num_turns ?? 0;
      trace.costUsd = message.total_cost_usd ?? null;
      trace.subtype = message.subtype ?? null;
      trace.stopReason = message.stop_reason ?? null;
      trace.terminalReason = message.terminal_reason ?? null;
      trace.isError = message.is_error === true;
      trace.permissionDenials = (message.permission_denials ?? []).length;
      trace.usage = {
        inputTokens: message.usage?.input_tokens ?? 0,
        outputTokens: message.usage?.output_tokens ?? 0,
        cacheReadTokens: message.usage?.cache_read_input_tokens ?? 0,
        cacheCreationTokens: message.usage?.cache_creation_input_tokens ?? 0,
      };
      if (typeof message.result === 'string') {
        trace.finalText = message.result;
      }
    }
  }

  trace.toolResultText = resultTexts.join('\n');
  if (trace.finalText.length === 0) {
    trace.finalText = assistantText.join('\n');
  }
  return trace;
}

// ---------------------------------------------------------------------------
// Scoring
// ---------------------------------------------------------------------------

/**
 * Score one trace against one case.
 *
 * `retrieved` and `cited` are any-of over the case's gold pages: several pages
 * can answer a question and the agent only has to find one.
 */
export function scoreCase(evalCase, trace) {
  const retrievedPatterns = [];
  const citedPatterns = [];
  for (const gold of evalCase.gold) {
    if (goldMatches(trace.toolResultText, gold.pattern)) {
      retrievedPatterns.push(gold.pattern);
    }
    if (goldMatches(trace.finalText, gold.pattern)) {
      citedPatterns.push(gold.pattern);
    }
  }
  const called = new Set(trace.toolCalls.map(call => call.name));
  const expected = evalCase.expectTools ?? [];
  return {
    retrieved: retrievedPatterns.length > 0,
    cited: citedPatterns.length > 0,
    retrievedPatterns,
    citedPatterns,
    expectedToolUsed: expected.length === 0 ? null : expected.some(name => called.has(name)),
  };
}

const mean = values => (values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length);
const rate = (hits, total) => (total === 0 ? 0 : hits / total);

/** Aggregate per-trial records into the numbers the summary table prints. */
export function summarize(records) {
  const scored = records.filter(record => record.ok);
  const withExpectation = scored.filter(record => record.expectedToolUsed !== null);
  return {
    n: records.length,
    scored: scored.length,
    failed: records.length - scored.length,
    retrievedRate: rate(scored.filter(record => record.retrieved).length, scored.length),
    citedRate: rate(scored.filter(record => record.cited).length, scored.length),
    expectedToolRate: rate(
      withExpectation.filter(record => record.expectedToolUsed === true).length,
      withExpectation.length,
    ),
    meanToolCalls: mean(scored.map(record => record.toolCalls.length)),
    meanToolResultChars: mean(scored.map(record => record.toolResultChars)),
    meanTurns: mean(scored.map(record => record.turns)),
    meanInputTokens: mean(scored.map(record => record.usage.inputTokens)),
    meanOutputTokens: mean(scored.map(record => record.usage.outputTokens)),
    meanCacheReadTokens: mean(scored.map(record => record.usage.cacheReadTokens)),
    meanCacheCreationTokens: mean(scored.map(record => record.usage.cacheCreationTokens)),
    toolErrors: scored.reduce((sum, record) => sum + record.toolErrors.length, 0),
    invalidParamErrors: scored.reduce(
      (sum, record) => sum + record.toolErrors.filter(error => error.kind === 'invalid_params').length,
      0,
    ),
    costUsd: scored.reduce((sum, record) => sum + (record.costUsd ?? 0), 0),
  };
}

/** Group records by split, each with its own summary, plus an `all` row. */
export function summarizeBySplit(records) {
  const splits = {};
  for (const record of records) {
    (splits[record.split] ??= []).push(record);
  }
  const bySplit = Object.fromEntries(
    Object.entries(splits).map(([split, group]) => [split, summarize(group)]),
  );
  return { all: summarize(records), ...bySplit };
}

const METRICS = [
  ['retrievedRate', 'retrieved', 'rate'],
  ['citedRate', 'cited', 'rate'],
  ['expectedToolRate', 'expected tool', 'rate'],
  ['meanToolCalls', 'tool calls', 'number'],
  ['meanToolResultChars', 'tool result chars', 'number'],
  ['meanTurns', 'turns', 'number'],
  ['meanInputTokens', 'input tokens', 'number'],
  ['meanOutputTokens', 'output tokens', 'number'],
  ['meanCacheReadTokens', 'cache read tokens', 'number'],
  ['meanCacheCreationTokens', 'cache creation tokens', 'number'],
  ['toolErrors', 'tool errors', 'count'],
  ['invalidParamErrors', 'invalid params', 'count'],
  ['costUsd', 'cost usd (total)', 'money'],
];

function formatMetric(value, kind) {
  if (kind === 'rate') {
    return `${(value * 100).toFixed(1)}%`;
  }
  if (kind === 'money') {
    return `$${value.toFixed(4)}`;
  }
  if (kind === 'count') {
    return String(value);
  }
  return value >= 100 ? value.toFixed(0) : value.toFixed(2);
}

/** Render rows of `[label, ...cells]` as a fixed-width table. */
export function formatTable(header, rows) {
  const all = [header, ...rows];
  const widths = header.map((_, column) =>
    Math.max(...all.map(row => String(row[column] ?? '').length)),
  );
  const line = row =>
    row
      .map((cell, column) =>
        column === 0
          ? String(cell ?? '').padEnd(widths[column])
          : String(cell ?? '').padStart(widths[column]),
      )
      .join('  ');
  return [line(header), widths.map(width => '-'.repeat(width)).join('  '), ...rows.map(line)].join('\n');
}

/** The summary table for one results file. */
export function formatSummary(summaries) {
  const columns = Object.keys(summaries);
  const rows = [
    ['cases', ...columns.map(column => String(summaries[column].n))],
    ['failed runs', ...columns.map(column => String(summaries[column].failed))],
    ...METRICS.map(([key, label, kind]) => [
      label,
      ...columns.map(column => formatMetric(summaries[column][key], kind)),
    ]),
  ];
  return formatTable(['metric', ...columns], rows);
}

// ---------------------------------------------------------------------------
// What a results file measured
// ---------------------------------------------------------------------------

/**
 * A short digest of a `tools/list` response.
 *
 * This is the identity of the thing under test. Two results files that differ
 * only in `--label` are otherwise indistinguishable from two runs of the same
 * build, and `compare` prints a delta table either way, so a sweep can end in
 * a number that is pure run-to-run noise presented as an effect.
 */
export function fingerprintToolsList(result) {
  return createHash('sha256').update(JSON.stringify(result)).digest('hex').slice(0, 12);
}

/**
 * Start the server under test, and record what tool surface it publishes.
 *
 * Run before the trials, so a stale or broken `dist` costs a second rather
 * than a whole sweep's worth of agent time.
 */
export async function describeToolSurface(serverCommand) {
  const result = await readToolsList(serverCommand);
  const measured = measureTools(result);
  return {
    fingerprint: fingerprintToolsList(result),
    totalChars: measured.totalChars,
    toolCount: measured.toolCount,
    descriptionChars: measured.descriptionChars,
    inputSchemaChars: measured.inputSchemaChars,
    outputSchemaChars: measured.outputSchemaChars,
    // Per tool, only the size: enough to see which description moved between
    // two files without re-running eval:size against a build that is gone.
    tools: measured.tools.map(tool => ({ name: tool.name, jsonChars: tool.jsonChars })),
  };
}

/** The harness commit a results file was produced by, when git can say. */
export function describeHarness() {
  const git = args => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
  try {
    return { sha: git(['rev-parse', 'HEAD']), dirty: git(['status', '--porcelain']).length > 0 };
  } catch {
    return { sha: null, dirty: null };
  }
}

/**
 * Whether two results files measured different tool surfaces.
 *
 * The question `compare` exists to answer is "did this tool-surface change
 * move the numbers", and the one way it can be answered wrongly is by
 * comparing a build against itself. So this goes above the delta table, and
 * says plainly when the two arms are the same build or when the files cannot
 * say.
 */
export function compareToolSurfaces(baseline, candidate) {
  const before = baseline.toolSurface;
  const after = candidate.toolSurface;
  if (before === undefined || after === undefined) {
    return 'WARNING: a results file here carries no tool-surface fingerprint, so nothing '
      + 'says these two runs measured different builds. Re-run both arms to find out.';
  }
  if (before.fingerprint === after.fingerprint) {
    return `WARNING: both runs measured the same tool surface (${before.fingerprint}, `
      + `${before.totalChars} chars). Every delta below is run-to-run noise.`;
  }
  return `tool surface ${before.fingerprint} (${before.totalChars} chars) -> `
    + `${after.fingerprint} (${after.totalChars} chars)`;
}

/**
 * Diff two results files.
 *
 * The per-case list is the part worth reading: a rate that did not move can
 * still hide two cases trading places, and a case that flipped from cited to
 * not is a concrete thing to go and look at.
 */
export function compareResults(baseline, candidate) {
  const metricRows = METRICS.map(([key, label, kind]) => {
    const before = baseline.summary.all[key];
    const after = candidate.summary.all[key];
    const delta = after - before;
    const sign = delta > 0 ? '+' : '';
    return [
      label,
      formatMetric(before, kind),
      formatMetric(after, kind),
      delta === 0 ? '0' : `${sign}${formatMetric(delta, kind === 'rate' ? 'rate' : kind)}`,
    ];
  });

  const byCase = records => {
    const index = new Map();
    for (const record of records) {
      const seen = index.get(record.caseId);
      if (seen === undefined) {
        index.set(record.caseId, [record]);
      } else {
        seen.push(record);
      }
    }
    return index;
  };
  const before = byCase(baseline.records);
  const after = byCase(candidate.records);
  const flips = [];
  for (const caseId of new Set([...before.keys(), ...after.keys()])) {
    const describe = records =>
      records === undefined
        ? 'absent'
        : `${records.filter(record => record.retrieved).length}/${records.length} retrieved, ` +
          `${records.filter(record => record.cited).length}/${records.length} cited`;
    const left = describe(before.get(caseId));
    const right = describe(after.get(caseId));
    if (left !== right) {
      flips.push([caseId, left, right]);
    }
  }
  flips.sort((a, b) => a[0].localeCompare(b[0]));

  return {
    provenance: compareToolSurfaces(baseline, candidate),
    metrics: formatTable(['metric', baseline.label, candidate.label, 'delta'], metricRows),
    flips:
      flips.length === 0
        ? 'No case changed.'
        : formatTable(['case', baseline.label, candidate.label], flips),
  };
}

// ---------------------------------------------------------------------------
// Running the agent
// ---------------------------------------------------------------------------

/**
 * The argv for one `claude` run.
 *
 * Pure, and unit-tested, because the flags are the experiment's controls. Drop
 * `--strict-mcp-config` and the agent silently gains whatever MCP servers the
 * developer has configured; drop `--tools ""` and it gains WebFetch and reads
 * learn.jamf.com without this server at all. Either way the numbers stop
 * measuring the tool surface and nothing in the output says so.
 */
export function buildAgentArgs({ question, serverCommand, model, budgetUsd }) {
  const mcpConfig = { mcpServers: { [SERVER_KEY]: resolveServerCommand(serverCommand) } };
  const args = [
    '-p',
    question,
    '--mcp-config',
    JSON.stringify(mcpConfig),
    '--strict-mcp-config',
    '--allowedTools',
    `mcp__${SERVER_KEY}__*`,
    '--tools',
    '',
    '--system-prompt',
    AGENT_SYSTEM_PROMPT,
    '--output-format',
    'stream-json',
    '--verbose',
    '--permission-prompts',
    'none',
    '--disable-slash-commands',
    '--no-session-persistence',
    '--max-budget-usd',
    String(budgetUsd),
  ];
  if (model !== undefined && model !== '') {
    args.push('--model', model);
  }
  return args;
}

/** Run the agent once and return its raw stdout, or a failure. */
function runAgent(args, timeoutMs) {
  return new Promise(resolve => {
    // An empty directory, so no CLAUDE.md or settings file in this repo or any
    // parent of it steers the agent.
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'jamf-docs-agent-'));
    const child = spawn('claude', args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    let killed = false;
    const timer = setTimeout(() => {
      killed = true;
      child.kill('SIGKILL');
    }, timeoutMs);
    const finish = failure => {
      clearTimeout(timer);
      fs.rmSync(cwd, { recursive: true, force: true });
      resolve({ stdout, stderr, failure });
    };
    child.on('error', error => { finish(`spawn failed: ${error.message}`); });
    child.on('close', code => {
      if (killed) {
        // Say it was killed rather than "exited null", which is what the exit
        // code of a signalled process reads as.
        finish(`timed out after ${timeoutMs} ms`);
      } else {
        finish(code === 0 ? null : `claude exited ${code}`);
      }
    });
  });
}

/**
 * Why a run did not produce a usable record.
 *
 * Kept specific on purpose: a record whose `failure` says only "success" is
 * worse than no record, because a run excluded from the rates with no reason
 * attached looks like noise.
 */
function describeFailure(failure, trace, stderr) {
  if (failure !== null) {
    const tail = stderr.trim().slice(-300);
    return tail.length === 0 ? failure : `${failure}: ${tail}`;
  }
  if (trace.isError) {
    return `claude reported ${trace.subtype ?? 'an error'}`;
  }
  return 'the stream carried no final answer';
}

/** Run one case once and turn it into a record. */
async function runTrial(evalCase, trial, options) {
  const args = buildAgentArgs({
    question: evalCase.question,
    serverCommand: options.server,
    model: options.model,
    budgetUsd: options.budgetUsd,
  });
  const startedAt = Date.now();
  const { stdout, stderr, failure } = await runAgent(args, options.timeoutMs);
  const durationMs = Date.now() - startedAt;

  if (options.saveRaw !== undefined) {
    fs.mkdirSync(options.saveRaw, { recursive: true });
    fs.writeFileSync(path.join(options.saveRaw, `${evalCase.id}.${trial}.jsonl`), stdout);
  }

  const trace = parseStreamJson(stdout);
  const score = scoreCase(evalCase, trace);
  const ok = failure === null && !trace.isError && trace.finalText.length > 0;
  return {
    caseId: evalCase.id,
    split: evalCase.split,
    tags: evalCase.tags ?? [],
    trial,
    ok,
    failure: ok ? null : describeFailure(failure, trace, stderr),
    durationMs,
    model: trace.model,
    turns: trace.turns,
    toolCalls: trace.toolCalls,
    toolErrors: trace.toolErrors,
    toolResultChars: trace.toolResultChars,
    usage: trace.usage,
    costUsd: trace.costUsd,
    stopReason: trace.stopReason,
    terminalReason: trace.terminalReason,
    permissionDenials: trace.permissionDenials,
    malformedLines: trace.malformedLines,
    ...score,
  };
}

async function mapWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  const runners = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
    while (true) {
      const index = next;
      next += 1;
      if (index >= items.length) {
        return;
      }
      results[index] = await worker(items[index], index);
    }
  });
  await Promise.all(runners);
  return results;
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

/**
 * The cases a run covers.
 *
 * Naming cases with `--case` overrides `--split`, whose default is `dev`.
 * Otherwise `--case` on a held-out id selects nothing and the run reports an
 * empty set rather than the case that was asked for.
 */
export function selectCases(cases, { split, ids }) {
  if (ids.length > 0) {
    return cases.filter(evalCase => ids.includes(evalCase.id));
  }
  return cases.filter(evalCase => split === 'all' || evalCase.split === split);
}

function parseArgs(argv) {
  const options = {
    ...DEFAULTS,
    label: null,
    ids: [],
    out: null,
    model: undefined,
    saveRaw: undefined,
    dryRun: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const value = () => {
      index += 1;
      const next = argv[index];
      if (next === undefined) {
        throw new Error(`${arg} needs a value`);
      }
      return next;
    };
    switch (arg) {
      case '--label': options.label = value(); break;
      case '--server': options.server = value(); break;
      case '--cases': options.cases = value(); break;
      case '--split': options.split = value(); break;
      case '--case': options.ids.push(value()); break;
      case '--trials': options.trials = Number(value()); break;
      case '--concurrency': options.concurrency = Number(value()); break;
      case '--model': options.model = value(); break;
      case '--budget-usd': options.budgetUsd = Number(value()); break;
      case '--timeout-ms': options.timeoutMs = Number(value()); break;
      case '--save-raw': options.saveRaw = path.resolve(ROOT, value()); break;
      case '--out': options.out = value(); break;
      case '--dry-run': options.dryRun = true; break;
      default: throw new Error(`Unknown argument ${arg}`);
    }
  }
  options.label ??= new Date().toISOString().replace(/[:.]/g, '-');
  options.out ??= path.join('eval', 'results', `${options.label}.json`);
  return options;
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(path.resolve(ROOT, file), 'utf8'));
}

async function main(argv) {
  if (argv[0] === 'compare') {
    const [, baselineFile, candidateFile] = argv;
    if (baselineFile === undefined || candidateFile === undefined) {
      throw new Error('compare needs two results files');
    }
    const report = compareResults(readJson(baselineFile), readJson(candidateFile));
    console.log(report.provenance);
    console.log('');
    console.log(report.metrics);
    console.log('');
    console.log(report.flips);
    return;
  }

  const options = parseArgs(argv);
  const selected = selectCases(readJson(options.cases).cases, options);
  if (selected.length === 0) {
    throw new Error(`No cases matched --split ${options.split}`);
  }
  const trials = [];
  for (let trial = 1; trial <= options.trials; trial += 1) {
    for (const evalCase of selected) {
      trials.push({ evalCase, trial });
    }
  }

  if (options.dryRun) {
    for (const { evalCase } of trials) {
      console.log(`${evalCase.id}\tclaude ${buildAgentArgs({
        question: evalCase.question,
        serverCommand: options.server,
        model: options.model,
        budgetUsd: options.budgetUsd,
      }).map(arg => (/\s/.test(arg) ? JSON.stringify(arg) : arg)).join(' ')}`);
    }
    return;
  }

  const toolSurface = await describeToolSurface(options.server);
  console.error(
    `${trials.length} runs (${selected.length} cases x ${options.trials}), ` +
    `concurrency ${options.concurrency}, server: ${options.server}`,
  );
  console.error(
    `tool surface ${toolSurface.fingerprint}: ` +
    `${toolSurface.toolCount} tools, ${toolSurface.totalChars} chars`,
  );
  const startedAt = new Date();
  let done = 0;
  const records = await mapWithConcurrency(trials, options.concurrency, async ({ evalCase, trial }) => {
    const record = await runTrial(evalCase, trial, options);
    done += 1;
    console.error(
      `[${done}/${trials.length}] ${record.ok ? 'ok  ' : 'FAIL'} ${record.caseId} ` +
      `retrieved=${record.retrieved} cited=${record.cited} ` +
      `tools=${record.toolCalls.map(call => call.name).join(',')}` +
      `${record.failure === null ? '' : ` failure=${record.failure}`}`,
    );
    return record;
  });

  const summary = summarizeBySplit(records);
  const results = {
    label: options.label,
    // Wall clock is worth keeping next to the cost: it is what decides whether
    // a sweep is an afternoon or a coffee break, and it moves with
    // --concurrency rather than with the change under test.
    startedAt: startedAt.toISOString(),
    wallClockMs: Date.now() - startedAt.getTime(),
    // What was measured, so that two files can be told apart later: the
    // harness commit that scored the runs, the exact command that served the
    // tools, and the tool surface itself.
    harness: describeHarness(),
    server: options.server,
    serverCommand: resolveServerCommand(options.server),
    toolSurface,
    cases: options.cases,
    split: options.split,
    trials: options.trials,
    concurrency: options.concurrency,
    model: options.model ?? 'cli default',
    systemPrompt: AGENT_SYSTEM_PROMPT,
    summary,
    records,
  };
  const outPath = path.resolve(ROOT, options.out);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(results, null, 2)}\n`);
  console.log(formatSummary(summary));
  console.log('');
  console.log(`wrote ${outPath}`);
}

if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main(process.argv.slice(2));
}
