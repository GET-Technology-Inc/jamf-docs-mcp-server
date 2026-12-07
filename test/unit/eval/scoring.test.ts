/**
 * Tests for how the tool-selection harness turns a run into a score, and for
 * the integrity of eval/cases.json itself.
 *
 * Two classes of silent failure are what these pin down.
 *
 * A gold pattern that is too loose scores a hit on any page whose slug it
 * prefixes, so a change that makes retrieval worse can read as no change at
 * all. A pattern that is too tight stops matching the moment Jamf ships a new
 * version, because the bundle id carries the version
 * (`jamf-pro-documentation-11.34.0` today, `-current` as an alias), and then
 * every run scores zero and the next tool-description change gets the blame.
 *
 * And the controls in `buildAgentArgs` are load-bearing in a way nothing else
 * checks: without `--strict-mcp-config` the agent silently gains whatever MCP
 * servers the developer has configured, and without `--tools ""` it gains
 * WebFetch and can read learn.jamf.com without this server at all. Either way
 * the run still produces a number, and the number means something else.
 */

import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  buildAgentArgs,
  compareResults,
  fingerprintToolsList,
  goldMatches,
  scoreCase,
  selectCases,
  summarize,
  type CaseRecord,
  type EvalCase,
  type ResultsFile,
  type RunTrace,
  type ToolSurface,
} from '../../../scripts/eval/run.mjs';

const ROOT = path.join(import.meta.dirname, '..', '..', '..');

const trace = (over: Partial<RunTrace>): RunTrace => ({
  model: 'claude-opus-5-5',
  serverTools: [],
  toolCalls: [],
  toolErrors: [],
  toolResultChars: 0,
  toolResultText: '',
  finalText: '',
  turns: 1,
  usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheCreationTokens: 0 },
  costUsd: 0,
  subtype: 'success',
  stopReason: 'end_turn',
  terminalReason: 'completed',
  permissionDenials: 0,
  isError: false,
  malformedLines: 0,
  ...over,
});

const record = (over: Partial<CaseRecord>): CaseRecord => ({
  caseId: 'a-case',
  split: 'dev',
  tags: [],
  trial: 1,
  ok: true,
  failure: null,
  durationMs: 1000,
  model: 'claude-opus-5-5',
  turns: 2,
  toolCalls: [],
  toolErrors: [],
  toolResultChars: 0,
  usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheCreationTokens: 0 },
  costUsd: 0,
  stopReason: 'end_turn',
  terminalReason: 'completed',
  permissionDenials: 0,
  malformedLines: 0,
  retrieved: false,
  cited: false,
  retrievedPatterns: [],
  citedPatterns: [],
  expectedToolUsed: null,
  ...over,
});

describe('gold patterns', () => {
  const pattern = 'jamf-pro-documentation-*/smart_groups';

  it('matches the version Jamf publishes today and the -current alias', () => {
    expect(
      goldMatches('https://learn.jamf.com/r/en-US/jamf-pro-documentation-current/Smart_Groups', pattern),
    ).toBe(true);
    expect(
      goldMatches('https://learn.jamf.com/r/en-US/jamf-pro-documentation-11.34.0/Smart_Groups', pattern),
    ).toBe(true);
  });

  it('does not match a longer slug that merely starts the same way', () => {
    expect(
      goldMatches(
        'https://learn.jamf.com/r/en-US/jamf-pro-documentation-current/Smart_Groups_and_Static_Groups',
        pattern,
      ),
    ).toBe(false);
  });

  it('does not match a child page of the gold page', () => {
    // A pattern that heads a subtree would otherwise grade the whole subtree:
    // one TOC call that lists the children scores the parent as retrieved.
    expect(
      goldMatches(
        'https://concepts.jamf.com/en/guides/device-trust-identity-and-deployment/byod/user-only-enrollments/',
        'concepts.jamf.com/en/guides/device-trust-identity-and-deployment/byod',
      ),
    ).toBe(false);
    expect(
      goldMatches(
        'https://learn.jamf.com/r/en-US/jamf-pro-documentation-current/Smart_Groups/Creating_a_Smart_Group',
        pattern,
      ),
    ).toBe(false);
  });

  it('matches the same page spelled with a .html suffix or a trailing slash', () => {
    expect(
      goldMatches('https://learn.jamf.com/r/en-US/jamf-pro-documentation-current/Smart_Groups.html', pattern),
    ).toBe(true);
    expect(
      goldMatches(
        'https://concepts.jamf.com/en/guides/device-trust-identity-and-deployment/byod/',
        'concepts.jamf.com/en/guides/device-trust-identity-and-deployment/byod',
      ),
    ).toBe(true);
  });

  it('matches a URL that ends a sentence, or carries a fragment', () => {
    // Agents write both, and both name the page the case is about.
    expect(
      goldMatches(
        'The page is https://learn.jamf.com/r/en-US/jamf-pro-documentation-current/Smart_Groups.',
        pattern,
      ),
    ).toBe(true);
    expect(
      goldMatches(
        'https://learn.jamf.com/r/en-US/jamf-pro-documentation-current/Smart_Groups#membership',
        pattern,
      ),
    ).toBe(true);
  });

  it('does not let the version wildcard swallow a path separator', () => {
    // Without this the wildcard reaches across segments and a pattern matches
    // any page in the bundle.
    expect(
      goldMatches(
        'https://learn.jamf.com/r/en-US/jamf-pro-documentation-current/Creating_a_Smart_Group/smart_groups',
        pattern,
      ),
    ).toBe(false);
  });

  it('does not match a different publication with the same page name', () => {
    expect(
      goldMatches(
        'https://learn.jamf.com/r/en-US/jamf-pro-install-guide-windows-current/Smart_Groups',
        pattern,
      ),
    ).toBe(false);
  });

  it('ignores case, because agents retype URLs', () => {
    expect(goldMatches('JAMF-PRO-DOCUMENTATION-CURRENT/SMART_GROUPS', pattern)).toBe(true);
  });

  it('reads a dot in a host as a dot, not as any character', () => {
    // The pattern is a literal. A pattern compiled into a regular expression
    // without escaping reads `concepts.jamf.com` as `concepts?jamf?com` and
    // scores a page nobody published as retrieved.
    expect(
      goldMatches(
        'https://concepts-jamf.com/en/guides/device-trust-identity-and-deployment/byod',
        'concepts.jamf.com/en/guides/device-trust-identity-and-deployment/byod',
      ),
    ).toBe(false);
  });

  it('matches a support knowledge base article by its numeric id', () => {
    expect(
      goldMatches(
        'see https://support.jamf.com/en/articles/11584648-grant-secure-token-to-enable-filevault for the steps',
        'support.jamf.com/en/articles/11584648-grant-secure-token-to-enable-filevault',
      ),
    ).toBe(true);
  });
});

describe('scoreCase', () => {
  const evalCase: EvalCase = {
    id: 'smart-groups',
    question: 'how do smart groups update?',
    split: 'dev',
    expectTools: ['jamf_docs_search'],
    gold: [
      {
        url: 'https://learn.jamf.com/r/en-US/jamf-pro-documentation-current/Smart_Groups',
        pattern: 'jamf-pro-documentation-*/smart_groups',
      },
      {
        url: 'https://learn.jamf.com/r/en-US/jamf-pro-documentation-current/Creating_a_Smart_Group',
        pattern: 'jamf-pro-documentation-*/creating_a_smart_group',
      },
    ],
  };

  it('separates retrieving a page from citing it', () => {
    // This gap is the reason both are measured: the agent found the right page
    // and then answered from something else.
    const score = scoreCase(
      evalCase,
      trace({
        toolResultText: 'https://learn.jamf.com/r/en-US/jamf-pro-documentation-current/Smart_Groups',
        finalText: 'Smart groups update on inventory. See the Jamf Pro documentation.',
        toolCalls: [{ name: 'jamf_docs_search', input: {} }],
      }),
    );
    expect(score.retrieved).toBe(true);
    expect(score.cited).toBe(false);
    expect(score.retrievedPatterns).toEqual(['jamf-pro-documentation-*/smart_groups']);
  });

  it('counts any one of several pages that answer the question', () => {
    const score = scoreCase(
      evalCase,
      trace({
        toolResultText: 'https://learn.jamf.com/r/en-US/jamf-pro-documentation-11.34.0/Creating_a_Smart_Group',
        finalText: 'https://learn.jamf.com/r/en-US/jamf-pro-documentation-11.34.0/Creating_a_Smart_Group',
      }),
    );
    expect(score.retrieved).toBe(true);
    expect(score.cited).toBe(true);
  });

  it('scores the expected tool off the call list, with the server prefix already stripped', () => {
    expect(scoreCase(evalCase, trace({ toolCalls: [{ name: 'jamf_docs_search', input: {} }] })).expectedToolUsed).toBe(true);
    expect(scoreCase(evalCase, trace({ toolCalls: [{ name: 'jamf_docs_get_toc', input: {} }] })).expectedToolUsed).toBe(false);
  });

  it('reports null, not false, when a case expects no particular tool', () => {
    // Null keeps a case with no expectation out of the rate instead of
    // dragging it down.
    const noExpectation: EvalCase = {
      id: evalCase.id,
      question: evalCase.question,
      split: evalCase.split,
      gold: evalCase.gold,
    };
    expect(scoreCase(noExpectation, trace({})).expectedToolUsed).toBeNull();
  });
});

describe('summarize', () => {
  it('rates over the runs that produced an answer, and counts the rest as failed', () => {
    const summary = summarize([
      record({ retrieved: true, cited: true, expectedToolUsed: true, toolResultChars: 1000 }),
      record({ retrieved: true, cited: false, expectedToolUsed: true, toolResultChars: 3000 }),
      record({ ok: false, failure: 'claude exited 1' }),
    ]);
    expect(summary.n).toBe(3);
    expect(summary.scored).toBe(2);
    expect(summary.failed).toBe(1);
    expect(summary.retrievedRate).toBe(1);
    expect(summary.citedRate).toBe(0.5);
    expect(summary.meanToolResultChars).toBe(2000);
  });

  it('leaves the expected-tool rate at zero rather than dividing by zero', () => {
    expect(summarize([record({})]).expectedToolRate).toBe(0);
  });

  it('counts schema rejections separately from all tool errors', () => {
    const summary = summarize([
      record({
        toolErrors: [
          { name: 'jamf_docs_search', kind: 'invalid_params', message: 'bad' },
          { name: 'jamf_docs_get_article', kind: 'tool_error', message: 'upstream 500' },
        ],
      }),
    ]);
    expect(summary.toolErrors).toBe(2);
    expect(summary.invalidParamErrors).toBe(1);
  });
});

describe('compareResults', () => {
  it('names the cases that changed, not just the rates', () => {
    const file = (label: string, cited: boolean): ResultsFile => ({
      label,
      summary: { all: summarize([record({ caseId: 'a-case', retrieved: true, cited })]) },
      records: [record({ caseId: 'a-case', retrieved: true, cited })],
    });
    const report = compareResults(file('baseline', true), file('trimmed', false));
    expect(report.flips).toContain('a-case');
    expect(report.metrics).toContain('trimmed');
    expect(report.metrics).toContain('-100.0%');
  });

  it('says so when nothing moved', () => {
    const file: ResultsFile = {
      label: 'x',
      summary: { all: summarize([record({ retrieved: true, cited: true })]) },
      records: [record({ retrieved: true, cited: true })],
    };
    expect(compareResults(file, { ...file, label: 'y' }).flips).toBe('No case changed.');
  });
});

describe('compareToolSurfaces', () => {
  const surface = (fingerprint: string, totalChars: number): ToolSurface => ({
    fingerprint,
    totalChars,
    toolCount: 6,
    descriptionChars: 24_694,
    inputSchemaChars: 12_535,
    outputSchemaChars: 8_735,
    tools: [{ name: 'jamf_docs_search', jsonChars: 13_842 }],
  });
  const file = (label: string, toolSurface?: ToolSurface): ResultsFile => ({
    label,
    summary: { all: summarize([record({ retrieved: true, cited: true })]) },
    records: [record({ retrieved: true, cited: true })],
    ...(toolSurface === undefined ? {} : { toolSurface }),
  });

  it('warns when both arms measured the same build, so a delta is only noise', () => {
    const report = compareResults(
      file('baseline', surface('abc123abc123', 48_668)),
      file('trimmed', surface('abc123abc123', 48_668)),
    );
    expect(report.provenance).toContain('WARNING');
    expect(report.provenance).toContain('same tool surface');
    expect(report.provenance).toContain('abc123abc123');
  });

  it('warns when a file cannot say what it measured', () => {
    const report = compareResults(file('old-baseline'), file('trimmed', surface('def456', 41_000)));
    expect(report.provenance).toContain('WARNING');
    expect(report.provenance).toContain('no tool-surface fingerprint');
  });

  it('reports the size of both surfaces when they differ', () => {
    const report = compareResults(
      file('baseline', surface('abc123abc123', 48_668)),
      file('trimmed', surface('def456def456', 41_000)),
    );
    expect(report.provenance).not.toContain('WARNING');
    expect(report.provenance).toContain('48668');
    expect(report.provenance).toContain('41000');
  });
});

describe('fingerprintToolsList', () => {
  it('changes when a single description character changes', () => {
    const tools = (description: string): { tools: { name: string; description: string }[] } => ({
      tools: [{ name: 'jamf_docs_search', description }],
    });
    expect(fingerprintToolsList(tools('Search the docs.'))).toBe(
      fingerprintToolsList(tools('Search the docs.')),
    );
    expect(fingerprintToolsList(tools('Search the docs.'))).not.toBe(
      fingerprintToolsList(tools('Search the docs!')),
    );
  });
});

describe('buildAgentArgs', () => {
  const args = buildAgentArgs({
    question: 'where are smart groups documented?',
    serverCommand: 'node dist/index.js',
    budgetUsd: 1,
  });

  it('keeps the agent to this server and nothing else', () => {
    expect(args).toContain('--strict-mcp-config');
    expect(args).toContain('--allowedTools');
    expect(args[args.indexOf('--allowedTools') + 1]).toBe('mcp__jamfdocs__*');
    // '' is the CLI's way of saying "no built-in tools", so no WebFetch.
    expect(args[args.indexOf('--tools') + 1]).toBe('');
  });

  it('points the server at an absolute path, since each run gets its own empty directory', () => {
    const config = JSON.parse(args[args.indexOf('--mcp-config') + 1]);
    expect(config.mcpServers.jamfdocs.command).toBe('node');
    expect(config.mcpServers.jamfdocs.args[0]).toBe(path.join(ROOT, 'dist', 'index.js'));
  });

  it('asks the CLI for the machine-readable stream and caps the spend', () => {
    expect(args[args.indexOf('--output-format') + 1]).toBe('stream-json');
    expect(args).toContain('--verbose');
    expect(args[args.indexOf('--max-budget-usd') + 1]).toBe('1');
  });

  it('leaves the model to the CLI unless one was asked for', () => {
    expect(args).not.toContain('--model');
    const pinned = buildAgentArgs({
      question: 'q',
      serverCommand: 'node dist/index.js',
      model: 'sonnet',
      budgetUsd: 1,
    });
    expect(pinned[pinned.indexOf('--model') + 1]).toBe('sonnet');
  });

  it('refuses an empty server command instead of spawning something arbitrary', () => {
    expect(() => buildAgentArgs({ question: 'q', serverCommand: '  ', budgetUsd: 1 })).toThrow();
  });
});

describe('selectCases', () => {
  const cases = [
    { id: 'one', split: 'dev' },
    { id: 'two', split: 'heldout' },
  ] as EvalCase[];

  it('defaults to one split', () => {
    expect(selectCases(cases, { split: 'dev', ids: [] }).map(one => one.id)).toEqual(['one']);
  });

  it('lets a named case win over the split, so --case always runs that case', () => {
    expect(selectCases(cases, { split: 'dev', ids: ['two'] }).map(one => one.id)).toEqual(['two']);
  });
});

describe('eval/cases.json', () => {
  const { cases } = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'eval', 'cases.json'), 'utf8'),
  ) as { cases: EvalCase[] };

  it('holds a held-out split big enough to judge a change by', () => {
    expect(cases.filter(one => one.split === 'heldout')).toHaveLength(10);
    expect(cases.filter(one => one.split === 'dev').length).toBeGreaterThanOrEqual(20);
  });

  it('gives every case a unique id, since results files are joined on it', () => {
    expect(new Set(cases.map(one => one.id)).size).toBe(cases.length);
  });

  it('writes every pattern so that it matches the URL it came from', () => {
    // The live check is `npm run eval:cases`; this one needs no network and
    // catches the drift that silently scores a case zero on every run.
    for (const evalCase of cases) {
      for (const gold of evalCase.gold) {
        expect(goldMatches(gold.url, gold.pattern), `${evalCase.id}: ${gold.pattern}`).toBe(true);
      }
    }
  });

  it('spends at most one wildcard per pattern, the one the bundle version needs', () => {
    // A second wildcard gives the matcher a run of text to try every split of,
    // so matching cost grows with each one: three wildcards over a 300-character
    // run takes seconds, against roughly a millisecond for all of these.
    for (const evalCase of cases) {
      for (const gold of evalCase.gold) {
        const wildcards = gold.pattern.split('*').length - 1;
        expect(wildcards, `${evalCase.id}: ${gold.pattern}`).toBeLessThanOrEqual(1);
      }
    }
  });

  it('names no tool in a question, because choosing the tool is what is measured', () => {
    for (const evalCase of cases) {
      expect(evalCase.question, evalCase.id).not.toMatch(/jamf_docs_/);
    }
  });

  it('covers the two sources search does not reach, and the glossary', () => {
    const tags = cases.flatMap(one => one.tags ?? []);
    expect(tags).toContain('support-kb');
    expect(tags).toContain('concepts');
    expect(tags.filter(tag => tag === 'glossary').length).toBeGreaterThanOrEqual(3);
    expect(tags.filter(tag => tag === 'version').length).toBeGreaterThanOrEqual(2);
    expect(tags.filter(tag => tag === 'needs-section').length).toBeGreaterThanOrEqual(3);
  });
});
