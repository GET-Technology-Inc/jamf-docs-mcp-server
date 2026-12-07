/**
 * Zod schemas for input validation
 */

import { z } from 'zod';
import { completable } from '@modelcontextprotocol/server';
import {
  ResponseFormat,
  OutputMode,
  CONTENT_LIMITS,
  TOKEN_CONFIG,
  PAGINATION_CONFIG,
  PRODUCT_IDS,
  PRODUCT_ID_LIST,
  TOPIC_IDS,
  COMMON_TOPIC_IDS,
  DOC_TYPE_IDS,
  SUPPORTED_LOCALE_IDS,
  DEFAULT_LOCALE
} from '../constants.js';
import { completeProduct, completeTopic, completeVersion, completeLanguage } from '../completions.js';
import { isAllowedHostname, ALLOWED_HOSTNAME_LIST, ALLOWED_HOSTNAME_MESSAGE } from '../utils/url.js';
import { STATIC_SOURCE_HOSTNAMES } from '../constants/sources.js';
import { CJK_CHARACTER } from '../utils/cjk.js';

// Response format enum
const ResponseFormatSchema = z.nativeEnum(ResponseFormat);

// Output mode enum
const OutputModeSchema = z.nativeEnum(OutputMode);

/**
 * A Jamf documentation version: dotted numerals, or the literal `current`.
 *
 * Constrained because the value is forwarded verbatim into an upstream Fluid
 * Topics filter and, before this, into a hand-assembled cache key whose
 * delimiters it could forge. All 44 version values live on learn.jamf.com match
 * this shape (`11.13.0` … `11.31.1`, `2.45.0`, `current`); nothing upstream
 * accepts a wildcard, so the old `"10.x"` example in the description below was
 * never a working input.
 *
 * Bounded as well: until 2026-09-28 the pattern took a version of any length,
 * and a 100,000-digit one went upstream whole (see
 * `CONTENT_LIMITS.MAX_VERSION_LENGTH`).
 */
const VersionSchema = z.string()
  .max(
    CONTENT_LIMITS.MAX_VERSION_LENGTH,
    `Version must not exceed ${String(CONTENT_LIMITS.MAX_VERSION_LENGTH)} characters`
  )
  .regex(
    /^(?:current|\d+(?:\.\d+)*)$/,
    'Version must be dotted numerals (e.g. "11.13.0") or "current"'
  );

// Common maxTokens parameter schema
const MaxTokensSchema = z.number()
  .int()
  .min(TOKEN_CONFIG.MIN_TOKENS)
  .max(TOKEN_CONFIG.MAX_TOKENS_LIMIT)
  .default(TOKEN_CONFIG.DEFAULT_MAX_TOKENS)
  .describe(`Maximum tokens in response (${TOKEN_CONFIG.MIN_TOKENS}-${TOKEN_CONFIG.MAX_TOKENS_LIMIT}, default: ${TOKEN_CONFIG.DEFAULT_MAX_TOKENS})`);
// This description survives `.optional()` — verified against this repo's zod:
// z.toJSONSchema emits the same `description` with and without a repeat call.
// So users of MaxTokensSchema do not re-describe; only a genuinely different
// wording needs its own .describe() (see batch_get_articles' token budget).

// Common language/locale parameter (completable() mutates in place, so each call needs a fresh schema)
const LANGUAGE_DESCRIPTION = `Documentation language/locale (default: ${DEFAULT_LOCALE}). Options: ${SUPPORTED_LOCALE_IDS.join(', ')}`;

/**
 * `language` on the two tools that fetch articles by URL, where the default is
 * not {@link DEFAULT_LOCALE}.
 *
 * The URL already names a locale, and that is what an omitted `language`
 * gets: measured on 2026-09-24, a `/ja-JP/bundle/…` URL comes back in
 * Japanese with no `language` at all, and `language: "ja-JP"` on an `/en-US/`
 * URL comes back in Japanese too. So "default: en-US" was wrong for every
 * non-English URL.
 *
 * Until 2026-09-28 it said it had no effect on the static sources, and it
 * had none: a concepts.jamf.com or support.jamf.com page asked for in ja-JP
 * was the page the URL named, in English, with no note. It now picks that
 * page's edition there too, where the site publishes one.
 *
 * Until the same day it said nothing of learn.jamf.com, where a publication
 * Jamf does not publish in the language asked for is served in en-US, and
 * the note there did not say which language was served; it now does, and
 * `contentLocale` names it. The tools' Args say the same.
 */
const URL_LANGUAGE_DESCRIPTION =
  'Documentation language/locale. Overrides the locale in the article URL, which is ' +
  'used when this is omitted. A learn.jamf.com publication Jamf does not publish in it is ' +
  `served in ${DEFAULT_LOCALE}, and a ${STATIC_SOURCE_HOSTNAMES.join(' or ')} page with no ` +
  'edition in it as the URL names it, both with a note; contentLocale says which language ' +
  'was served';
const LANGUAGE_OPTIONS = `Options: ${SUPPORTED_LOCALE_IDS.join(', ')}`;

/**
 * `query` on the two tools that fetch articles: what it does, in the two
 * sentences a client reads before deciding whether to send it.
 */
const ARTICLE_QUERY_DESCRIPTION =
  'A question or keywords to answer from the article: returns the passages that match it, ' +
  'in document order, with the titles of the other sections, instead of the article from its ' +
  `start down to maxTokens. At most ${String(CONTENT_LIMITS.MAX_QUERY_LENGTH)} characters; ` +
  'no effect alongside section or summaryOnly, which say what to return';

// Common page parameter schema
const PageSchema = z.number()
  .int()
  .min(1)
  .max(PAGINATION_CONFIG.MAX_PAGE)
  .default(PAGINATION_CONFIG.DEFAULT_PAGE)
  .describe(`Page number (1-${PAGINATION_CONFIG.MAX_PAGE}, default: 1)`);

// Topic field description — derived from COMMON_TOPIC_IDS so the hint list
// cannot drift from the actual enum. See constants/topics.ts.
const TOPIC_DESCRIPTION =
  `Filter by topic. Common: ${COMMON_TOPIC_IDS.join(', ')}. ` +
  `See jamf_docs_list_products for the full list of ${TOPIC_IDS.length} topic IDs.`;

// Product field descriptions — derived from PRODUCT_ID_LIST for the same
// reason. These used to name the four flagship products only, while the enum
// below accepts every ID in JAMF_PRODUCTS. See constants/products.ts.
const PRODUCT_FILTER_DESCRIPTION = `Filter by product: ${PRODUCT_ID_LIST}`;
const PRODUCT_REQUIRED_DESCRIPTION = `Product ID: ${PRODUCT_ID_LIST}`;

/**
 * Schema for jamf_docs_list_products
 */
export const ListProductsInputSchema = z.object({
  // Not MaxTokensSchema: this tool returns a catalogue, and its full markdown
  // does not fit the shared 5000. See TOKEN_CONFIG.CATALOGUE_MAX_TOKENS.
  maxTokens: z.number()
    .int()
    .min(TOKEN_CONFIG.MIN_TOKENS)
    .max(TOKEN_CONFIG.MAX_TOKENS_LIMIT)
    .default(TOKEN_CONFIG.CATALOGUE_MAX_TOKENS)
    .optional()
    .describe(`Maximum tokens in response (${TOKEN_CONFIG.MIN_TOKENS}-${TOKEN_CONFIG.MAX_TOKENS_LIMIT}, default: ${TOKEN_CONFIG.CATALOGUE_MAX_TOKENS})`),

  outputMode: OutputModeSchema
    .default(OutputMode.FULL)
    .describe('Output detail level: "full" for detailed output or "compact" for brief output'),

  responseFormat: ResponseFormatSchema
    .default(ResponseFormat.MARKDOWN)
    .describe('Output format: "markdown" for human-readable or "json" for machine-readable')
}).strict();

export type ListProductsInput = z.infer<typeof ListProductsInputSchema>;

const QUERY_TOO_SHORT = 'Query must be at least 2 characters, or one Chinese, Japanese or Korean character';

/**
 * Schema for jamf_docs_search
 */
export const SearchInputSchema = z.object({
  // Two characters, or one Chinese, Japanese or Korean one. One Latin letter
  // is not a word, but one Han character can be: 鎖 is "lock", 鍵 "key".
  // Until 2026-09-28 every query needed two characters, so those were refused
  // before anything was searched, though Fluid Topics answers them: live and
  // read-only that day, 鎖 had 337 results in zh-TW and 鍵 384 in ja-JP, and
  // each of the first ten highlighted the character.
  //
  // JSON Schema could say "one, if it is one of these scripts" only with a
  // `pattern`: a `\p{...}` class needs the `u` flag, which not every
  // validator reads, and spelling the scripts out as code-point ranges would
  // be an unwieldy pattern to publish. So the published schema carries
  // `minLength: 1`, the lower bound that holds, and the description states
  // the rule. Lengths are UTF-16 code units, as `.min()` counts them; the
  // refinement looks only at a query of one, which leaves every query of two
  // or more as it was.
  query: z.string()
    .min(1, QUERY_TOO_SHORT)
    .max(200, 'Query must not exceed 200 characters')
    .refine(query => query.length !== 1 || CJK_CHARACTER.test(query), QUERY_TOO_SHORT)
    .describe(
      'Search keywords to find in Jamf documentation: 2-200 characters, or one Chinese, ' +
      'Japanese or Korean character'
    ),

  product: completable(
    z.enum(PRODUCT_IDS)
      .optional()
      .describe(PRODUCT_FILTER_DESCRIPTION),
    completeProduct
  ),

  topic: completable(
    z.enum(TOPIC_IDS)
      .optional()
      .describe(TOPIC_DESCRIPTION),
    completeTopic
  ),

  version: completable(
    VersionSchema
      .optional()
      .describe(
        'Filter by version (e.g., "11.13.0") or "current", ' +
        `at most ${String(CONTENT_LIMITS.MAX_VERSION_LENGTH)} characters`
      ),
    completeVersion
  ),

  language: completable(
    z.enum(SUPPORTED_LOCALE_IDS).optional().describe(LANGUAGE_DESCRIPTION),
    completeLanguage
  ),

  docType: z.enum(DOC_TYPE_IDS)
    .optional()
    .describe('Filter by document type: documentation, release-notes, training, solution-guide, glossary, getting-started'),

  limit: z.number()
    .int()
    .min(1)
    .max(CONTENT_LIMITS.MAX_SEARCH_RESULTS)
    .default(CONTENT_LIMITS.DEFAULT_SEARCH_RESULTS)
    .describe(`Maximum number of results per page (1-${CONTENT_LIMITS.MAX_SEARCH_RESULTS})`),

  page: PageSchema
    .optional()
    .describe(`Page number for pagination (1-${PAGINATION_CONFIG.MAX_PAGE}, default: 1)`),

  maxTokens: MaxTokensSchema.optional(),

  outputMode: OutputModeSchema
    .default(OutputMode.FULL)
    .describe('Output detail level: "full" for detailed output or "compact" for brief output'),

  responseFormat: ResponseFormatSchema
    .default(ResponseFormat.MARKDOWN)
    .describe('Output format: "markdown" for human-readable or "json" for machine-readable')
}).strict();

export type SearchInput = z.infer<typeof SearchInputSchema>;

/**
 * Schema for jamf_docs_get_article
 */
export const GetArticleInputSchema = z.object({
  url: z.string()
    .max(CONTENT_LIMITS.MAX_URL_LENGTH, `URL must not exceed ${String(CONTENT_LIMITS.MAX_URL_LENGTH)} characters`)
    .url('Must be a valid URL')
    .refine(
      (url) => isAllowedHostname(url),
      ALLOWED_HOSTNAME_MESSAGE
    )
    .optional()
    .describe(
      `Full https:// URL of the Jamf documentation article, on ${ALLOWED_HOSTNAME_LIST}, ` +
      `at most ${String(CONTENT_LIMITS.MAX_URL_LENGTH)} characters. ` +
      'Alternative: use mapId + contentId for direct fetch. One of the two is required.'
    ),

  mapId: z.string()
    .max(200)
    .regex(/^[a-zA-Z0-9_~-]+$/, 'Invalid mapId format')
    .optional()
    .describe('Fluid Topics map ID (from search results or TOC). Use with contentId for direct fetch.'),

  contentId: z.string()
    .max(200)
    .regex(/^[a-zA-Z0-9_~-]+$/, 'Invalid contentId format')
    .optional()
    .describe('Fluid Topics content ID (from search results or TOC). Use with mapId for direct fetch.'),

  language: completable(
    z.enum(SUPPORTED_LOCALE_IDS).optional().describe(
      // A mapId is one language's copy of a publication — the ja-JP Jamf Pro
      // map has its own mapId and its own contentIds — so `language: "ja-JP"`
      // with an en-US pair still returns English (measured 2026-09-24).
      `${URL_LANGUAGE_DESCRIPTION}. No effect on a mapId + contentId pair, whose map is ` +
      `already in one language. ${LANGUAGE_OPTIONS}`
    ),
    completeLanguage
  ),

  // Bounded since 2026-09-28: see CONTENT_LIMITS.MAX_SECTION_LENGTH.
  section: z.string()
    .max(
      CONTENT_LIMITS.MAX_SECTION_LENGTH,
      `Section must not exceed ${String(CONTENT_LIMITS.MAX_SECTION_LENGTH)} characters`
    )
    .optional()
    .describe(
      'Extract only a specific section by title or ID (e.g., "Prerequisites", "Configuration"), ' +
      `at most ${String(CONTENT_LIMITS.MAX_SECTION_LENGTH)} characters`
    ),

  query: z.string()
    .max(
      CONTENT_LIMITS.MAX_QUERY_LENGTH,
      `Query must not exceed ${String(CONTENT_LIMITS.MAX_QUERY_LENGTH)} characters`
    )
    .optional()
    .describe(ARTICLE_QUERY_DESCRIPTION),

  summaryOnly: z.boolean()
    .default(false)
    .describe('Return only article summary and outline instead of full content (token-efficient)'),

  includeRelated: z.boolean()
    .default(false)
    .describe('Include related article links in the response'),

  maxTokens: MaxTokensSchema.optional(),

  outputMode: OutputModeSchema
    .default(OutputMode.FULL)
    .describe('Output detail level: "full" for detailed output or "compact" for brief output'),

  responseFormat: ResponseFormatSchema
    .default(ResponseFormat.MARKDOWN)
    .describe('Output format: "markdown" for human-readable or "json" for machine-readable')
}).strict();

export type GetArticleInput = z.infer<typeof GetArticleInputSchema>;

/**
 * Schema for jamf_docs_get_toc
 */
export const GetTocInputSchema = z.object({
  // Optional since 5.1: exactly one of `product` and `publication` is
  // required, and that pairing cannot be expressed in a plain object schema
  // without `.refine()`, which would turn this into a ZodEffects and break
  // `registerTool`'s JSON Schema derivation. The handler enforces it and can
  // give a far better message than a refinement would.
  product: completable(
    z.enum(PRODUCT_IDS)
      .optional()
      .describe(PRODUCT_REQUIRED_DESCRIPTION),
    completeProduct
  ),

  publication: z.string()
    .min(1)
    .max(200)
    .optional()
    .describe(
      'Bundle family id for any Jamf publication, e.g. "technical-paper-laps" or ' +
      '"jamf-pro-release-notes". Use this for the documents that are not one of the ' +
      'products in `product` — release notes, technical papers, courses, evaluation ' +
      'and configuration guides. Exactly one of `product` or `publication` is required. ' +
      'Call jamf_docs_list_products to see the available ids.'
    ),

  language: completable(
    z.enum(SUPPORTED_LOCALE_IDS).optional().describe(LANGUAGE_DESCRIPTION),
    completeLanguage
  ),

  version: completable(
    VersionSchema
      .optional()
      .describe(
        `Specific version (e.g. "11.13.0"), at most ${String(CONTENT_LIMITS.MAX_VERSION_LENGTH)} characters; ` +
        'defaults to latest'
      ),
    completeVersion
  ),

  page: PageSchema
    .optional()
    .describe(`Page number for pagination (1-${PAGINATION_CONFIG.MAX_PAGE}, default: 1)`),

  maxTokens: MaxTokensSchema.optional(),

  outputMode: OutputModeSchema
    .default(OutputMode.FULL)
    .describe('Output detail level: "full" for detailed output or "compact" for brief output'),

  responseFormat: ResponseFormatSchema
    .default(ResponseFormat.MARKDOWN)
    .describe('Output format: "markdown" for human-readable or "json" for machine-readable')
}).strict();

export type GetTocInput = z.infer<typeof GetTocInputSchema>;

/**
 * Schema for jamf_docs_glossary_lookup
 */
export const GlossaryLookupInputSchema = z.object({
  term: z.string()
    .min(2, 'Term must be at least 2 characters')
    .max(100, 'Term must not exceed 100 characters')
    // Each example returns an entry: live on 2026-09-24, "Smart Group" (the
    // third example until then) returned "No glossary entries found" — the
    // Jamf glossary has no smart group entry.
    .describe('Glossary term to look up (e.g., "MDM", "Configuration Profile", "Automated Device Enrollment")'),

  // Accepted and ignored. Jamf's glossary carries no product classification
  // (see lookupGlossaryTerm), and the schema is strict, so removing the field
  // would reject every caller that already sends it.
  product: completable(
    z.enum(PRODUCT_IDS)
      .optional()
      .describe(
        'Accepted, but does not filter: Jamf publishes one platform-wide glossary ' +
        'with no product classification'
      ),
    completeProduct
  ),

  language: completable(
    z.enum(SUPPORTED_LOCALE_IDS).optional().describe(LANGUAGE_DESCRIPTION),
    completeLanguage
  ),

  maxTokens: MaxTokensSchema.optional(),

  outputMode: OutputModeSchema
    .default(OutputMode.FULL)
    .describe('Output detail level: "full" for detailed output or "compact" for brief output'),

  responseFormat: ResponseFormatSchema
    .default(ResponseFormat.MARKDOWN)
    .describe('Output format: "markdown" for human-readable or "json" for machine-readable')
}).strict();

export type GlossaryLookupInput = z.infer<typeof GlossaryLookupInputSchema>;

/**
 * Schema for jamf_docs_batch_get_articles
 */
export const GetBatchArticlesInputSchema = z.object({
  urls: z.array(
    z.string()
      .max(CONTENT_LIMITS.MAX_URL_LENGTH, `Each URL must not exceed ${String(CONTENT_LIMITS.MAX_URL_LENGTH)} characters`)
      .url('Each item must be a valid URL')
  )
    .min(1, 'At least 1 URL is required')
    .max(10, 'Maximum 10 URLs allowed per batch')
    .describe(`Array of Jamf documentation article URLs (1-10), each at most ${String(CONTENT_LIMITS.MAX_URL_LENGTH)} characters`),

  concurrency: z.number()
    .int()
    .min(1)
    .max(5)
    .default(3)
    .describe('Maximum parallel requests (1-5, default: 3)'),

  language: completable(
    z.enum(SUPPORTED_LOCALE_IDS).optional().describe(`${URL_LANGUAGE_DESCRIPTION}. ${LANGUAGE_OPTIONS}`),
    completeLanguage
  ),

  query: z.string()
    .max(
      CONTENT_LIMITS.MAX_QUERY_LENGTH,
      `Query must not exceed ${String(CONTENT_LIMITS.MAX_QUERY_LENGTH)} characters`
    )
    .optional()
    .describe(`${ARTICLE_QUERY_DESCRIPTION}. Applied to every article in the batch`),

  maxTokens: MaxTokensSchema
    .optional()
    .describe(`Total token budget across all articles (${TOKEN_CONFIG.MIN_TOKENS}-${TOKEN_CONFIG.MAX_TOKENS_LIMIT}, default: ${TOKEN_CONFIG.DEFAULT_MAX_TOKENS})`),

  outputMode: OutputModeSchema
    .default(OutputMode.FULL)
    .describe('Output detail level: "full" for detailed output or "compact" for brief output'),

  responseFormat: ResponseFormatSchema
    .default(ResponseFormat.MARKDOWN)
    .describe('Output format: "markdown" for human-readable or "json" for machine-readable')
}).strict();

export type GetBatchArticlesInput = z.infer<typeof GetBatchArticlesInputSchema>;
