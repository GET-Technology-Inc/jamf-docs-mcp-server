/**
 * Types for the pure parts of run.mjs, so they can be unit-tested.
 *
 * test/tsconfig.json does not set allowJs and the scripts here are plain .mjs
 * by convention, so this declaration is what lets test/**\/*.ts import the
 * parsing and scoring functions without widening that setting for the whole
 * folder. Same arrangement as check-pr-title.d.mts.
 *
 * Only the pure functions are declared. The spawning and file-writing parts of
 * run.mjs are not meant to be called from a test.
 */

export declare const AGENT_SYSTEM_PROMPT: string;

export interface Gold {
  url: string;
  pattern: string;
  note?: string;
}

export interface EvalCase {
  id: string;
  question: string;
  split: 'dev' | 'heldout';
  tags?: string[];
  expectTools?: string[];
  gold: Gold[];
}

export interface ToolCall {
  name: string;
  input: Record<string, unknown>;
}

export interface ToolError {
  name: string;
  kind: 'invalid_params' | 'tool_error';
  message: string;
}

export interface Usage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheCreationTokens: number;
}

export interface RunTrace {
  model: string | null;
  serverTools: string[];
  toolCalls: ToolCall[];
  toolErrors: ToolError[];
  toolResultChars: number;
  toolResultText: string;
  finalText: string;
  turns: number;
  usage: Usage;
  costUsd: number | null;
  subtype: string | null;
  stopReason: string | null;
  terminalReason: string | null;
  permissionDenials: number;
  isError: boolean;
  malformedLines: number;
}

export interface CaseScore {
  retrieved: boolean;
  cited: boolean;
  retrievedPatterns: string[];
  citedPatterns: string[];
  expectedToolUsed: boolean | null;
}

export interface Summary {
  n: number;
  scored: number;
  failed: number;
  retrievedRate: number;
  citedRate: number;
  expectedToolRate: number;
  meanToolCalls: number;
  meanToolResultChars: number;
  meanTurns: number;
  meanInputTokens: number;
  meanOutputTokens: number;
  meanCacheReadTokens: number;
  meanCacheCreationTokens: number;
  toolErrors: number;
  invalidParamErrors: number;
  costUsd: number;
}

/** One trial of one case, as written to eval/results/<label>.json. */
export interface CaseRecord extends CaseScore {
  caseId: string;
  split: string;
  tags: string[];
  trial: number;
  ok: boolean;
  failure: string | null;
  durationMs: number;
  model: string | null;
  turns: number;
  toolCalls: ToolCall[];
  toolErrors: ToolError[];
  toolResultChars: number;
  usage: Usage;
  costUsd: number | null;
  stopReason: string | null;
  terminalReason: string | null;
  permissionDenials: number;
  malformedLines: number;
}

/** The tool surface one run measured, as `tools/list` published it. */
export interface ToolSurface {
  fingerprint: string;
  totalChars: number;
  toolCount: number;
  descriptionChars: number;
  inputSchemaChars: number;
  outputSchemaChars: number;
  tools: { name: string; jsonChars: number }[];
}

export interface ResultsFile {
  label: string;
  summary: Record<string, Summary>;
  records: CaseRecord[];
  /** Absent in files written before the harness recorded it. */
  harness?: { sha: string | null; dirty: boolean | null };
  /** Absent in files written before the harness recorded it. */
  toolSurface?: ToolSurface;
}

export declare function compileGoldPattern(pattern: string): RegExp;

export declare function goldMatches(text: string, pattern: string): boolean;

export declare function toolBaseName(name: string): string;

export declare function parseStreamJson(output: string): RunTrace;

export declare function scoreCase(evalCase: EvalCase, trace: RunTrace): CaseScore;

export declare function summarize(records: CaseRecord[]): Summary;

export declare function summarizeBySplit(records: CaseRecord[]): Record<string, Summary>;

export declare function formatTable(header: string[], rows: string[][]): string;

export declare function formatSummary(summaries: Record<string, Summary>): string;

export declare function fingerprintToolsList(result: unknown): string;

export declare function describeToolSurface(serverCommand: string): Promise<ToolSurface>;

export declare function describeHarness(): { sha: string | null; dirty: boolean | null };

export declare function compareToolSurfaces(
  baseline: ResultsFile,
  candidate: ResultsFile,
): string;

export declare function compareResults(
  baseline: ResultsFile,
  candidate: ResultsFile,
): { provenance: string; metrics: string; flips: string };

export declare function buildAgentArgs(input: {
  question: string;
  serverCommand: string;
  model?: string | undefined;
  budgetUsd: number;
}): string[];

export declare function selectCases(
  cases: EvalCase[],
  options: { split: string; ids: string[] },
): EvalCase[];
