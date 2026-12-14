/**
 * Pages cut to a token budget as they are walked, shared by the table of
 * contents (`paginateTocEntries` in toc-helpers.ts) and the search
 * (`paginateSearchResults` in search-service.ts).
 *
 * Both used to take a page of a fixed number of items and cut it to
 * `maxTokens` afterwards, so an item the cut dropped was on no page. #351
 * replaced that for the TOC on 2026-09-26 and the search followed on
 * 2026-09-28. The walk, the search for the smallest budget that fits and the
 * note for pages past the last one `page` accepts were written once for each;
 * they live here so the two cannot drift apart.
 */

import { PAGINATION_CONFIG, TOKEN_CONFIG } from '../constants.js';

/**
 * Where each page starts, given what each item costs.
 *
 * A page takes its first item whatever it costs, then each following one
 * while it fits the budget and the page holds fewer than `pageSize`. So a page
 * ends at the first item that does not fit, and that item starts the next
 * page. The pages depend on `maxTokens`, `pageSize` and the costs alone, so
 * the same request gives the same pages every time.
 */
export function pageStarts(costs: readonly number[], maxTokens: number, pageSize: number): number[] {
  const starts: number[] = [];
  let next = 0;
  while (next < costs.length) {
    starts.push(next);
    let used = costs[next] ?? 0;
    let held = 1;
    next++;
    while (next < costs.length && held < pageSize && used + (costs[next] ?? 0) <= maxTokens) {
      used += costs[next] ?? 0;
      held++;
      next++;
    }
  }
  return starts;
}

/**
 * The smallest `maxTokens`, from `from` up, at which these costs fit in the
 * pages `page` accepts at this page size, or nothing if not even
 * `TOKEN_CONFIG.MAX_TOKENS_LIMIT` does. A larger budget never gives more
 * pages, so it can be found by halving.
 */
export function smallestBudgetFitting(costs: readonly number[], pageSize: number, from: number): number | undefined {
  const { MAX_PAGE } = PAGINATION_CONFIG;
  let high: number = TOKEN_CONFIG.MAX_TOKENS_LIMIT;
  if (from > high || pageStarts(costs, high, pageSize).length > MAX_PAGE) {
    return undefined;
  }
  let low = from;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (pageStarts(costs, mid, pageSize).length <= MAX_PAGE) {
      high = mid;
    } else {
      low = mid + 1;
    }
  }
  return high;
}

/**
 * A budget to advise, for a cost of at most the largest `maxTokens`:
 * "`maxTokens: 134` or more", or at the largest itself, "`maxTokens: 50000`
 * (the largest it can be)", since no budget the schema accepts is more.
 *
 * The glossary has said so since #382 (2026-09-28). The search's and the
 * TOC's lines under a cut result or entry, and the note for pages past the
 * last one `page` accepts, still said "`maxTokens: 50000` or more" for a
 * figure of exactly the largest until 2026-12-15; they share this now.
 */
export function advisedBudget(needs: number): string {
  return needs < TOKEN_CONFIG.MAX_TOKENS_LIMIT
    ? `\`maxTokens: ${String(needs)}\` or more`
    : `\`maxTokens: ${String(needs)}\` (the largest it can be)`;
}

/**
 * What gets an item cut to fit `maxTokens` on a page of its own whole, as the
 * sentence after the one saying it was cut: the search's result, the TOC's
 * top-level entry. `estimatedTokens` is what it costs whole and `maxTokens`
 * the budget it was cut to.
 *
 * A budget is advised only when the schema accepts it and it is larger than
 * the one the page had: the largest itself as the largest (see
 * {@link advisedBudget}), and none when the cost given is within the budget
 * the item was cut to, which a `TocProvider` can report. Until 2026-12-15
 * that case advised its cost, a `maxTokens` the call already had, at
 * `maxTokens: 50000` too ("Repeat with `maxTokens: 40000` or more"). Below the
 * largest it now advises a larger `maxTokens` with no figure, as the glossary
 * does for a cost that disagrees with its cut; at the largest, that no budget
 * is larger.
 */
export function wholeItemAdvice(estimatedTokens: number, maxTokens: number): string {
  const limit = TOKEN_CONFIG.MAX_TOKENS_LIMIT;
  const elsewhere = 'pages are cut to `maxTokens`, so it may then be on a different page.';
  if (estimatedTokens > limit) {
    return `It needs ${String(estimatedTokens)} tokens, more than \`maxTokens\` allows (${String(limit)}).`;
  }
  if (estimatedTokens <= maxTokens) {
    const given = `Its cost is given as ${String(estimatedTokens)} tokens, although it did not fit.`;
    return maxTokens < limit
      ? `${given} Repeat with a larger \`maxTokens\` to see it whole; ${elsewhere}`
      : `${given} \`maxTokens\` is already the largest it can be (${String(limit)}).`;
  }
  return `Repeat with ${advisedBudget(estimatedTokens)} to see it whole; ${elsewhere}`;
}

/** How a note names what is paged. */
export interface PagedWhole {
  /** The whole, as the subject of "needs N pages": "this table of contents", "these 150 results". */
  name: string;
  /** Whether `name` is plural, for the verb and the pronoun that agree with it. */
  plural: boolean;
  /** What a page holds: "entries", "results". */
  items: string;
}

/** A budget and page size, and how many pages they cut the items into. */
export interface BudgetCut {
  maxTokens: number;
  pageSize: number;
  totalPages: number;
  /**
   * The largest `limit` a caller may ask for, when the page size is the
   * caller's to choose (the search's). Absent when it is fixed (the TOC's).
   */
  widestPageSize?: number;
}

/**
 * The note for a budget and page size whose pages run past the last one
 * `page` accepts, or nothing.
 *
 * `page` stops at `PAGINATION_CONFIG.MAX_PAGE`, and a page holds as many whole
 * items as fit `maxTokens`, at most the page size, so the items on the pages
 * after it are reachable only with a larger budget or page size. The note
 * names the smallest budget that reaches them at this page size, and failing
 * that, when the caller can choose the page size, what does at the widest.
 */
export function pagesPastTheLastNote(costs: readonly number[], cut: BudgetCut, whole: PagedWhole): string | undefined {
  const { MAX_PAGE } = PAGINATION_CONFIG;
  const { MAX_TOKENS_LIMIT } = TOKEN_CONFIG;
  const { maxTokens, pageSize, totalPages, widestPageSize } = cut;
  if (totalPages <= MAX_PAGE) {
    return undefined;
  }
  // When the page size is the caller's too, the budget alone is not what
  // stops it, so the note names both.
  const choosesSize = widestPageSize !== undefined;
  const at = choosesSize
    ? `\`maxTokens: ${String(maxTokens)}\` and \`limit: ${String(pageSize)}\``
    : `\`maxTokens: ${String(maxTokens)}\``;
  const over = `At ${at} ${whole.name} ${whole.plural ? 'need' : 'needs'} ${String(totalPages)} pages, ` +
    `but \`page\` stops at ${String(MAX_PAGE)}, so the ${whole.items} after page ${String(MAX_PAGE)} ` +
    `cannot be reached ${choosesSize ? 'this way' : 'at this budget'}.`;
  const them = whole.plural ? 'them' : 'it';

  const budget = smallestBudgetFitting(costs, pageSize, maxTokens + 1);
  if (budget !== undefined) {
    return `${over} Repeat with ${advisedBudget(budget)} to page through all of ${them}.`;
  }
  const wide = choosesSize && pageSize < widestPageSize
    ? smallestBudgetFitting(costs, widestPageSize, maxTokens)
    : undefined;
  if (wide !== undefined) {
    const more = wide > maxTokens ? ` and ${advisedBudget(wide)}` : '';
    return `${over} Repeat with \`limit: ${String(widestPageSize)}\`${more} to page through all of ${them}.`;
  }
  const largest = choosesSize
    ? `\`limit: ${String(widestPageSize)}\` and \`maxTokens: ${String(MAX_TOKENS_LIMIT)}\` fit`
    : `\`maxTokens: ${String(MAX_TOKENS_LIMIT)}\` fits`;
  return `${over} Not even ${largest} ${them} in ${String(MAX_PAGE)} pages.`;
}
