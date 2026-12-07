/**
 * Tests for the part of the tool-selection harness that reads a run.
 *
 * `scripts/eval/run.mjs` asks the `claude` CLI a question with only this
 * server's tools available and reads what happened off its stream-json output.
 * Everything the harness reports - which tools were chosen, how many characters
 * of tool output the agent paid for, how many tokens, whether a call was
 * rejected before it reached the server - comes out of that one parse. A parse
 * that quietly misses a field does not fail: it reports a smaller number, which
 * is exactly the kind of wrong a tool-description experiment cannot survive.
 *
 * The fixtures are two real runs, captured through `buildAgentArgs` so the
 * flags match what the harness sends. Machine-identifying fields in the
 * `system`/`init` line (cwd, session and message ids, memory paths, the
 * operator's plugins, agents and skills) were replaced with neutral values of
 * the same shape; nothing the harness reads was touched.
 */

import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseStreamJson, toolBaseName } from '../../../scripts/eval/run.mjs';

const FIXTURES = path.join(import.meta.dirname, '..', '..', 'fixtures', 'eval');

const read = (name: string): string =>
  fs.readFileSync(path.join(FIXTURES, `${name}.jsonl`), 'utf8');

describe('toolBaseName', () => {
  it('strips the MCP server prefix the CLI adds', () => {
    expect(toolBaseName('mcp__jamfdocs__jamf_docs_search')).toBe('jamf_docs_search');
  });

  it('leaves a name that has no prefix alone', () => {
    expect(toolBaseName('jamf_docs_search')).toBe('jamf_docs_search');
  });
});

describe('a recorded run that answered from the glossary', () => {
  const trace = parseStreamJson(read('agent-run-glossary'));

  it('reports the one tool the agent chose, with the arguments it passed', () => {
    expect(trace.toolCalls).toHaveLength(1);
    expect(trace.toolCalls[0].name).toBe('jamf_docs_glossary_lookup');
    expect(trace.toolCalls[0].input).toMatchObject({ term: 'zero-touch deployment' });
  });

  it('sees every tool the server published, which is how a run proves its tool surface', () => {
    expect(trace.serverTools).toContain('mcp__jamfdocs__jamf_docs_search');
    expect(trace.serverTools).toHaveLength(6);
  });

  it('counts the characters of tool output the agent had to read', () => {
    expect(trace.toolResultChars).toBe(374);
    expect(trace.toolResultText).toContain('zero_touch_deployment');
  });

  it('keeps the final answer, where citations are looked for', () => {
    expect(trace.finalText).toContain('jamf-technical-glossary/zero_touch_deployment');
  });

  it('reads usage off the result message rather than summing the turns', () => {
    // The CLI's result message is the authoritative total; per-turn usage
    // double-counts cache reads.
    expect(trace.usage).toEqual({
      inputTokens: 4,
      outputTokens: 510,
      cacheReadTokens: 30729,
      cacheCreationTokens: 2468,
    });
    expect(trace.turns).toBe(2);
    expect(trace.costUsd).toBeCloseTo(0.0361, 3);
  });

  it('reports no failure for a run that completed', () => {
    expect(trace.isError).toBe(false);
    expect(trace.subtype).toBe('success');
    expect(trace.terminalReason).toBe('completed');
    expect(trace.toolErrors).toEqual([]);
    expect(trace.malformedLines).toBe(0);
  });
});

describe('a recorded run whose tool call was rejected', () => {
  const trace = parseStreamJson(read('agent-run-invalid-params'));

  it('records the call that was attempted even though it never ran', () => {
    expect(trace.toolCalls).toEqual([
      { name: 'jamf_docs_search', input: { query: 'x', limit: 500 } },
    ]);
  });

  it('classifies a schema rejection apart from a server error', () => {
    // The distinction is the point: `invalid_params` means the description or
    // the schema misled the model and the server was never reached, which is a
    // tool-surface defect. A `tool_error` is the server or upstream failing.
    expect(trace.toolErrors).toHaveLength(1);
    expect(trace.toolErrors[0].kind).toBe('invalid_params');
    expect(trace.toolErrors[0].name).toBe('jamf_docs_search');
    expect(trace.toolErrors[0].message).toContain('Query must be at least 2 characters');
  });

  it('does not call the whole run a failure: the agent reported the error', () => {
    expect(trace.isError).toBe(false);
    expect(trace.subtype).toBe('success');
  });
});

describe('output that is not clean stream-json', () => {
  it('counts unreadable lines instead of throwing the run away', () => {
    const trace = parseStreamJson('not json\n{"type":"result","num_turns":1,"result":"done"}\n');
    expect(trace.malformedLines).toBe(1);
    expect(trace.finalText).toBe('done');
  });

  it('returns an empty trace for empty output, so a crashed run scores zero', () => {
    const trace = parseStreamJson('');
    expect(trace.toolCalls).toEqual([]);
    expect(trace.finalText).toBe('');
    expect(trace.usage.inputTokens).toBe(0);
  });

  it('falls back to assistant text when the CLI reported no result line', () => {
    const assistant = JSON.stringify({
      type: 'assistant',
      message: { content: [{ type: 'text', text: 'partial answer' }] },
    });
    expect(parseStreamJson(`${assistant}\n`).finalText).toBe('partial answer');
  });

  it('reads a tool result whether its content is a string or a block list', () => {
    const asBlocks = JSON.stringify({
      type: 'user',
      message: {
        content: [
          { type: 'tool_result', tool_use_id: 'a', content: [{ type: 'text', text: 'twelve chars' }] },
        ],
      },
    });
    const asString = JSON.stringify({
      type: 'user',
      message: { content: [{ type: 'tool_result', tool_use_id: 'b', content: 'twelve chars' }] },
    });
    expect(parseStreamJson(`${asBlocks}\n`).toolResultChars).toBe(12);
    expect(parseStreamJson(`${asString}\n`).toolResultChars).toBe(12);
  });
});
