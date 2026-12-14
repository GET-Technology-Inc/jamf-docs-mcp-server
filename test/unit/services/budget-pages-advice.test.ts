/**
 * The budgets budget-pages.ts advises: never "`maxTokens: 50000` or more",
 * since 50000 is the largest the schema accepts, and never one the call
 * already had.
 *
 * Until 2026-12-15 the search's and the TOC's notes advised "or more" for a
 * figure of exactly the largest; the glossary stopped in #382.
 */

import { describe, it, expect } from 'vitest';
import {
  advisedBudget,
  wholeItemAdvice,
  pagesPastTheLastNote,
} from '../../../src/core/services/budget-pages.js';
import { TOKEN_CONFIG } from '../../../src/core/constants.js';

const LIMIT = TOKEN_CONFIG.MAX_TOKENS_LIMIT;

describe('advisedBudget', () => {
  it('advises "or more" below the largest maxTokens, and the largest as the largest', () => {
    expect(LIMIT).toBe(50000);
    expect(advisedBudget(134)).toBe('`maxTokens: 134` or more');
    expect(advisedBudget(49999)).toBe('`maxTokens: 49999` or more');
    expect(advisedBudget(50000)).toBe('`maxTokens: 50000` (the largest it can be)');
  });
});

describe('wholeItemAdvice', () => {
  const elsewhere = 'pages are cut to `maxTokens`, so it may then be on a different page.';

  it('advises the cost when it is a larger budget the schema accepts', () => {
    expect(wholeItemAdvice(178, 100)).toBe(`Repeat with \`maxTokens: 178\` or more to see it whole; ${elsewhere}`);
    expect(wholeItemAdvice(50000, 1000)).toBe(
      `Repeat with \`maxTokens: 50000\` (the largest it can be) to see it whole; ${elsewhere}`,
    );
  });

  it('says a cost past the largest is past it', () => {
    expect(wholeItemAdvice(50001, LIMIT)).toBe('It needs 50001 tokens, more than `maxTokens` allows (50000).');
  });

  it('advises no budget the call already had', () => {
    expect(wholeItemAdvice(800, 1000)).toBe(
      `Its cost is given as 800 tokens, although it did not fit. Repeat with a larger \`maxTokens\` to see it whole; ${elsewhere}`,
    );
    expect(wholeItemAdvice(40000, LIMIT)).toBe(
      'Its cost is given as 40000 tokens, although it did not fit. `maxTokens` is already the largest it can be (50000).',
    );
  });
});

describe('pagesPastTheLastNote, when only the largest maxTokens reaches every page', () => {
  it('names the largest as the largest, at a fixed page size', () => {
    // 200 items of 25000: two to a page at 50000 (100 pages), one at 49999 (200).
    const costs = Array.from({ length: 200 }, () => 25000);
    const note = pagesPastTheLastNote(
      costs,
      { maxTokens: 100, pageSize: 10, totalPages: 200 },
      { name: 'this table of contents', plural: false, items: 'entries' },
    );
    expect(note).toContain('Repeat with `maxTokens: 50000` (the largest it can be) to page through all of it.');
    expect(note).not.toContain('or more');
  });

  it('names the largest as the largest beside the widest limit', () => {
    // 5000 items of 1000: 50 to a page at 50000 (100 pages), 49 at 49999 (103);
    // at limit 10, 500 pages at any budget.
    const costs = Array.from({ length: 5000 }, () => 1000);
    const note = pagesPastTheLastNote(
      costs,
      { maxTokens: 5000, pageSize: 10, totalPages: 500, widestPageSize: 50 },
      { name: 'these 5000 results', plural: true, items: 'results' },
    );
    expect(note).toContain(
      'Repeat with `limit: 50` and `maxTokens: 50000` (the largest it can be) to page through all of them.',
    );
    expect(note).not.toContain('or more');
  });
});
