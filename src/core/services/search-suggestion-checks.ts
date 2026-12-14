/**
 * The search suggestions a search that found nothing makes, checked against
 * the search itself: each query suggested is searched, with the filters the
 * search had, and kept only when that finds something.
 *
 * `generateSearchSuggestions` reads only the query, and knows which of the
 * query's words the backend searched (see `findsMore` there). It cannot know
 * what a filter leaves: a synonym that finds pages across the documentation
 * may find none in the product or version searched. Live on 2026-12-15,
 * `sso` with `product: "jamf-teacher"` had no results and was suggested
 * `single sign-on`, `authentication`, `identity` and `login`. With the same
 * product, the first three had no results either, and `login` had 2.
 *
 * A filter Fluid Topics applies is a product or a version: a topic is set
 * aside when it would leave nothing, and a document type is searched again
 * without it (`applyFiltersWithFallback` and `resolveSearchResults` in
 * search-service.ts). A SearchProvider is handed every filter, and may apply
 * any. So a search with none of those is not checked, as what was suggested
 * for it can be searched just as the suggestion says.
 *
 * Each suggestion is a search of its own, of the same cached request a
 * caller who runs it makes (`buildSearchCacheKey`): the one run here answers
 * that one from the cache. A search that found nothing makes at most six
 * suggestions (`generateSearchSuggestions`), all searched at once, as the
 * other sources are searched beside it (search.ts).
 */

import type { SearchDocumentationResult, SearchParams, SearchRanker } from '../types.js';
import type { ServerContext } from '../types/context.js';
import { searchDocumentation } from './search-service.js';
import type { SearchSuggestions } from './search-suggestions.js';

/**
 * A word with `+` before it, at the start of the query or after a space: one
 * a page must have, in Fluid Topics (see `MUST_OR_MUST_NOT` in
 * search-suggestions.ts). A plus inside a word, as in `Self Service+`, is no
 * such mark.
 */
const MUST = /(^|\s)\++(?=[^\s+-])/gu;

/**
 * A word with `-` before it, at the start of the query or after a space, and
 * the mark: one a page must not have. A hyphen inside a word, or on its own,
 * is no such mark (`wi-fi` and `certificate - push` find what `wi fi` and
 * `certificate push` do).
 */
const MUST_NOT = /(^|\s)-+[^\s+-]\S*/gu;

/**
 * `query` with each word marked `+` as a word a page may have, as any other
 * is, and each marked `-` left out, or undefined when it has no such mark, or
 * nothing but words marked `-`.
 */
export function withoutMarks(query: string): string | undefined {
  const unmarked = query.replace(MUST_NOT, '$1').replace(MUST, '$1');
  if (unmarked === query) { return undefined; }
  // Only the spaces a word left out leaves are collapsed: any other, such as
  // an ideographic one, is kept as typed (see queryForFluidTopics).
  const spaced = unmarked.replace(/ {2,}/gu, ' ').trim();
  return spaced === '' ? undefined : spaced;
}

/**
 * The filters the backend applies, of those a search names when it sets one
 * aside (`filterRelaxation.removed`), less those the search that found
 * nothing could not apply either: a product, for Fluid Topics, and for a
 * SearchProvider, a topic and a document type too (see the module's comment).
 *
 * A product the search could not filter by (Jamf classifies nothing under it,
 * and no map of its publication was found) is named as set aside by every
 * search made with it, the one that found nothing too. And a topic or a
 * document type Fluid Topics' results do not have is set aside for any query.
 * Until 2026-12-15 a suggestion was dropped for either: with
 * `product: "jamf-routines"` and no map of its publication, a search that
 * found nothing was suggested nothing, though `login` found pages in the
 * search as made, unlimited by the product; and with `product: "jamf-pro"`
 * and `topic: "printers"`, `sso` was suggested nothing, though the same
 * search without the product, whose topic is set aside just the same, kept
 * all four synonyms.
 */
function heldFilters(rankedBy: SearchRanker | undefined, notApplied: readonly string[]): (name: string) => boolean {
  return name => !notApplied.includes(name) && (rankedBy !== 'fluid-topics' || name === 'product');
}

/**
 * Whether `query`, searched as `params` were, with the same filters, finds
 * something, and keeps every filter `held` says the backend applied: a search
 * whose product was set aside to find something did not find it in that
 * product. A search that could not be completed says nothing either way, and
 * counts as finding something, so that an unreachable backend takes no
 * suggestion away.
 */
async function findsUnderTheSameFilters(
  ctx: ServerContext, params: SearchParams, query: string, held: (name: string) => boolean,
): Promise<boolean> {
  const found = await searchDocumentation(ctx, { ...params, query, page: 1, limit: 1 });
  if (found.searchErrorMessage !== undefined) { return true; }
  return found.pagination.totalItems > 0 && found.filterRelaxation?.removed.some(held) !== true;
}

/**
 * Whether the search had a filter the backend applies (see the module's
 * comment): a product it could filter by, a version other than "current",
 * and for a SearchProvider, a topic or a document type too.
 */
function filteredByTheBackend(
  params: SearchParams, rankedBy: SearchRanker | undefined, notApplied: readonly string[],
): boolean {
  return (params.product !== undefined && !notApplied.includes('product'))
    || (params.version !== undefined && params.version !== 'current')
    || (rankedBy !== 'fluid-topics' && (params.topic !== undefined || params.docType !== undefined));
}

/**
 * `suggestions` for the search `params` that found nothing, `found`, with
 * what it can find:
 *
 * - When the backend applied a filter, only the suggested queries that find
 *   something under it (see `findsUnderTheSameFilters`).
 * - When Fluid Topics searched a query with a word marked `+` or `-`, which a
 *   page must have or must not, and the query without those marks finds
 *   something, that query, as `withoutMarks`. Until 2026-12-15 nothing said
 *   that a marked word was what found nothing: live that day,
 *   `enrollment +xyzzyq` had no results and was suggested `mdm` alone, and
 *   `certificate -certificate` `certificates`, `cert`, `ssl` and `tls`,
 *   while `enrollment xyzzyq` had 49 results, and `certificate` thousands. It is suggested only when it
 *   finds something: `xyzzyq +qwvzx` finds nothing either way.
 */
export async function suggestionsThatFind(
  ctx: ServerContext,
  params: SearchParams,
  suggestions: SearchSuggestions,
  found: Pick<SearchDocumentationResult, 'rankedBy' | 'filterRelaxation'>,
): Promise<SearchSuggestions> {
  const { rankedBy } = found;
  // What the search that found nothing set aside: a product it could not
  // filter by (see heldFilters). Nothing else, as a search that sets a filter
  // aside does so to find something.
  const notApplied = found.filterRelaxation?.removed ?? [];
  const held = heldFilters(rankedBy, notApplied);
  const unmarked = rankedBy === 'fluid-topics' ? withoutMarks(params.query) : undefined;
  const checked = filteredByTheBackend(params, rankedBy, notApplied);
  const finds = async (query: string): Promise<boolean> =>
    !checked || await findsUnderTheSameFilters(ctx, params, query, held);

  const [simplified, alternatives, withoutMarksFinds] = await Promise.all([
    suggestions.simplifiedQuery !== null ? finds(suggestions.simplifiedQuery) : false,
    Promise.all(suggestions.alternativeKeywords.map(finds)),
    unmarked !== undefined ? findsUnderTheSameFilters(ctx, params, unmarked, held) : false,
  ]);

  return {
    ...suggestions,
    simplifiedQuery: simplified ? suggestions.simplifiedQuery : null,
    alternativeKeywords: suggestions.alternativeKeywords.filter((_, i) => alternatives[i] === true),
    ...(withoutMarksFinds && unmarked !== undefined ? { withoutMarks: unmarked } : {}),
  };
}
