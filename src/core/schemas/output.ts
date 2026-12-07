/**
 * Zod output schemas for structured tool output (outputSchema + structuredContent)
 */

import { z } from 'zod';

export const ProductListOutputSchema = z.object({
  products: z.array(z.object({
    id: z.string(),
    name: z.string(),
    description: z.string(),
    currentVersion: z.string(),
    availableVersions: z.array(z.string()),
    hasContent: z.boolean(),
  })),
  topics: z.array(z.object({
    id: z.string(),
    name: z.string(),
    keywords: z.array(z.string()),
  })),
  /**
   * Every bundle family Fluid Topics publishes — the publication axis.
   *
   * Separate from `products` on purpose. `products` is the curated set the
   * `product` search filter accepts; this is the set `jamf_docs_get_toc`'s
   * `publication` parameter accepts, and it is an order of magnitude larger
   * because most Jamf documents share a product label with
   * another document rather than having one of their own. Folding them
   * together would turn "which product" into "which document".
   *
   * Declared optional, as it was when it came only from the live maps
   * registry and was left out when that could not be reached. Since 5.7.0
   * (#264) every reply carries it: the static sources' sections are compiled
   * in, so an unreachable source costs its own rows and not the field. Its
   * presence therefore says nothing about whether rows are missing;
   * `incomplete` below does.
   */
  publications: z.array(z.object({
    id: z.string(),
    title: z.string(),
    /**
     * Jamf's own classification, in Jamf's order. Fields absent when Jamf
     * assigns none, rather than present and empty.
     *
     * Arrays because a document belongs to every product it covers: Jamf files
     * "Jamf 170 Course" under both Jamf Pro and Jamf Protect, and the Jamf
     * Trust documentation under two portals and two apps. Reporting one of
     * them was #282.
     */
    portal: z.array(z.string()).optional(),
    app: z.array(z.string()).optional(),
    utility: z.array(z.string()).optional(),
    /**
     * The languages Jamf publishes this document in, as this server's locale
     * ids. For a Fluid Topics publication, the locales of its maps. For a
     * support.jamf.com collection (`jamf-support-*`), the locales whose home
     * page lists it: until 2026-09-28 every such row named all six locales
     * the site publishes in, and 32 of those 54 pairs have no translation.
     * `jamf_docs_get_toc` serves any publication in every other language
     * `language` accepts, as the en-US edition with a `localeNote`. (Until
     * 2026-09-28 a Jamf Concepts or support.jamf.com publication in a
     * language its site does not publish at all was an error.)
     */
    locales: z.array(z.string()),
    versions: z.array(z.string()),
  })).optional(),
  /**
   * Present when a source could not be read, and absent when every one was.
   * The reply then lists what it could, and this says what it could not.
   * Without it a registry outage looked like the real catalogue: the two
   * Jamf Concepts sections were listed as every document Jamf publishes, and
   * every product reported `['current']` as its versions (#335).
   *
   * `unavailable` names each source. `maps-registry` is learn.jamf.com's
   * `/api/khub/maps`, or a configured MapsProvider, which `message` then
   * names, and both halves read it. Any of three things can then be
   * a stand-in, each cached on its own clock, and `message` says which: its
   * documents are missing from `publications`, the products' versions are
   * compiled-in defaults, or every product's `hasContent` is assumed true.
   * Any other value is a static source whose sections are discovered at
   * runtime, such as `jamf-support`: its sections are then missing, and
   * `message` names their publication ids (`jamf-support-*`). Or, when only
   * some of its locales could not be read, its sections are listed, their
   * `locales` leave those out, and `message` names them.
   *
   * Shaped like `jamf_docs_glossary_lookup`'s `incomplete`: a list of what is
   * missing, and a sentence saying so, which the markdown reply puts at the
   * top.
   */
  incomplete: z.object({
    unavailable: z.array(z.string()),
    message: z.string(),
  }).optional(),
});

export const SearchOutputSchema = z.object({
  query: z.string(),
  /**
   * The filters this result set was produced under, echoed back so a client
   * paging through it can ask for page 2 of the *same* search.
   *
   * Without this the MCP App could only carry the query forward, and page 2 of
   * a filtered search silently returned unfiltered results — `product`,
   * `docType` and `version` go upstream to Fluid Topics and `product`/`topic`
   * are re-applied locally, so dropping them changes the population, not just
   * the ordering.
   */
  filters: z.object({
    product: z.string().optional(),
    topic: z.string().optional(),
    version: z.string().optional(),
    docType: z.string().optional(),
    language: z.string().optional(),
  }).optional(),
  totalResults: z.number(),
  page: z.number(),
  totalPages: z.number(),
  /** Page size, so a client asking for the next page keeps this one's. */
  limit: z.number().optional(),
  /**
   * The budget this page was cut to. A page holds as many whole results as
   * fit it, at most `limit`, so the next page follows this one only when it
   * is asked for with the same `limit` and `maxTokens`.
   */
  maxTokens: z.number().optional(),
  /** False on the last page `page` accepts, even when `totalPages` is larger. */
  hasMore: z.boolean(),
  results: z.array(z.object({
    title: z.string(),
    url: z.string(),
    snippet: z.string(),
    product: z.string(),
    version: z.string().optional(),
    docType: z.string().optional(),
    mapId: z.string().optional(),
    contentId: z.string().optional(),
    breadcrumb: z.array(z.string()).optional(),
    /**
     * The title of the publication the result is from, e.g. "Jamf Trust
     * Release Notes". Declared here since #78 but not emitted until
     * 2026-09-26, although the JSON text of the same reply carried it.
     */
    mapTitle: z.string().optional(),
    /**
     * Present, and true, when `product` is the product a `product` search
     * asked for, but Jamf files the document first under another product and
     * `mapTitle` does not name the one it is shown under: a Jamf Trust
     * release-notes topic titled "Windows", returned for jamf-protect. Read
     * `product` beside `mapTitle` for these, as the markdown does, or the
     * result passes for that product's own. Absent otherwise.
     */
    crossFiled: z.boolean().optional(),
    /**
     * Present, and true, on a result `jamf_docs_get_article` cannot read: a
     * page Jamf's search lists beside the documentation, such as a course in
     * the Jamf Training Catalog (trainingcatalog.jamf.com). Open `url` in a
     * browser. Such a result has no `mapId` + `contentId` pair; a course's
     * `docType` is `training`. Absent on every page of the documentation.
     * Until 2026-09-28 the search dropped these without a word.
     */
    external: z.boolean().optional(),
    /**
     * Other versions of this topic that the search collapsed away.
     *
     * Fluid Topics returns one entry per product version; the search keeps
     * the newest so a broad query does not return fifteen copies of one
     * page. This is what it dropped, newest first — without it, "what
     * changed in 11.26?" has no answer a client could act on.
     */
    otherVersions: z.array(z.string()).optional(),
  })),
  /**
   * Matches from documentation sources outside Fluid Topics.
   *
   * A separate list, not merged into `results`: Fluid Topics returns no
   * relevance score and neither does this server, so there is no scale on
   * which the two orderings could be interleaved. Present only when
   * something matched — an empty array would claim "nothing matched
   * elsewhere" where the truth may be "those sources were unreachable".
   */
  otherSources: z.array(z.object({
    title: z.string(),
    url: z.string(),
    /** Display name of the source, e.g. "Jamf Concepts". */
    source: z.string(),
  })).optional(),
  suggestions: z.array(z.string()).optional(),
  filterRelaxation: z.object({
    removed: z.array(z.string()),
    original: z.record(z.string(), z.string()),
    message: z.string(),
  }).optional(),
  versionNote: z.string().optional(),
  /**
   * Set when no page had a phrase the query quotes in 「」, 『』, ｢｣ or « » as
   * written, and the search asked again with those marks read as no quotes:
   * `results` are what that found, and this says so. Since 2026-09-28, when
   * such marks began to make a phrase.
   */
  queryNote: z.string().optional(),
  relevanceNote: z.string().optional(),
  /**
   * Set when `page` was clamped to the last available page.
   *
   * Without it a request for page 99 of a 28-page result set comes back
   * looking exactly like a request for page 28 — same `page`, same `hasMore` —
   * and the client has no way to tell that its request was adjusted.
   */
  paginationNote: z.string().optional(),
  /**
   * @deprecated Not sent since 2026-09-28. It listed the results a page's
   * token budget left out, and those were on no page: page N+1 began at result
   * `limit`·N whatever the cut dropped. Pages are now cut to `maxTokens` as
   * they are walked, so no result is left out, and `truncatedResult` names the
   * one cut left. Still declared, so a payload that carries it still
   * validates.
   */
  truncatedContent: z.object({
    omittedCount: z.number(),
    omittedItems: z.array(z.object({
      title: z.string(),
      estimatedTokens: z.number(),
    })),
  }).optional(),
  /**
   * Present on a page that is one result larger than `maxTokens` on its own:
   * the page shows it alone, with its snippet cut to fit and ended with `…`.
   * `estimatedTokens` is what the whole result costs, the smallest
   * `maxTokens` that shows it whole (on whichever page it then falls).
   */
  truncatedResult: z.object({
    title: z.string(),
    estimatedTokens: z.number(),
  }).optional(),
});

/**
 * The shape `jamf_docs_search` publishes on the structured channel.
 *
 * Its result keys are checked at build time against the search tool's
 * `SEARCH_RESULT_FIELD_DISPOSITION`, in both directions: a key that table
 * publishes or replaces must be declared here, and a key declared here must
 * be one it publishes or replaces. That compares keys only. What the builder
 * actually emits, and with values of which types, is checked by
 * test/unit/tools/search-structured-output.test.ts.
 */
export type SearchStructuredOutput = z.infer<typeof SearchOutputSchema>;

/** One table-of-contents neighbour: a title to read, a URL to fetch. */
const NavigationLinkSchema = z.object({
  title: z.string(),
  url: z.string(),
});

export const ArticleOutputSchema = z.object({
  title: z.string(),
  url: z.string(),
  /**
   * The body actually sent. Under `outputMode: 'compact'` this is a preview,
   * not the whole article — the markdown half and this half always agree.
   */
  content: z.string(),
  /**
   * Estimated tokens of `content` above, so a caller can tell a compact preview
   * from a full body without re-tokenising it.
   */
  tokenCount: z.number().optional(),
  product: z.string().optional(),
  version: z.string().optional(),
  lastUpdated: z.string().optional(),
  breadcrumb: z.array(z.string()).optional(),
  mapId: z.string().optional(),
  contentId: z.string().optional(),
  /**
   * The three below are `ArticleProvider` signals, and `contentLocale` is a
   * learn.jamf.com, concepts.jamf.com and support.jamf.com one too. They are
   * declared here because a key absent from this schema is a key the tool's
   * structured output cannot promise, whatever the builder emits — and each
   * one is a fact a reader has to act on, not decoration.
   *
   * `versionStatus`: whether this copy is from the release upstream still
   * flags as current, so a client can say "this page describes an older
   * release" instead of quoting it as though it were current.
   */
  versionStatus: z.enum(['latest', 'superseded']).optional(),
  /**
   * The language of `content`. Distinct from the requested locale and from the
   * locale in `url`: Jamf serves English when it has no translation, and both
   * of those keep saying the language that was asked for.
   *
   * On a concepts.jamf.com or support.jamf.com page, since 2026-09-28, it is
   * the edition served, whose own address `url` is, and is absent where
   * neither the page nor its url says which edition it is. On a learn.jamf.com
   * topic, since the same day, it is the topic's own `ft:locale`: en-US for a
   * `language` Jamf does not publish the topic in. The MCP App says "Shown in
   * …" when it is not the language the page was asked for in, or the host's
   * locale is none a `language` value names (app-ui/language.ts).
   */
  contentLocale: z.string().optional(),
  /**
   * Where this page sits in its product's table of contents.
   *
   * `siblingCount`/`childCount` are the totals, not the array lengths — the
   * arrays are capped by the provider, and a truncated list that does not say
   * so is one a reader will treat as exhaustive.
   */
  navigation: z.object({
    self: NavigationLinkSchema,
    parent: NavigationLinkSchema.optional(),
    siblings: z.array(NavigationLinkSchema),
    children: z.array(NavigationLinkSchema),
    siblingCount: z.number(),
    childCount: z.number(),
  }).optional(),
  sections: z.array(z.object({
    id: z.string(),
    title: z.string(),
    level: z.number(),
    tokenCount: z.number(),
  })),
  /**
   * What `query` matched, in document order: present only on a call that
   * passed one, and empty when nothing in the article matched it — `content`
   * is then the article, as a call without `query` gets it.
   *
   * `sectionId` names the section a passage sits in, so a client can ask for
   * it whole with `section`. `url` is the passage's own citeable address and
   * is present only where the source renders an anchor for that heading in
   * the page it serves: support.jamf.com does, learn.jamf.com's reader (a
   * 2.5 KB client-rendered shell) and concepts.jamf.com do not, measured
   * 2026-12-07.
   */
  passages: z.array(z.object({
    title: z.string(),
    sectionId: z.string().optional(),
    url: z.string().optional(),
    tokenCount: z.number(),
  })).optional(),
  truncated: z.boolean(),
});

/**
 * The keys `jamf_docs_get_article` may publish on the structured channel.
 *
 * `buildArticleStructuredContent` checks its own output against this, so that
 * emitting a key this schema does not declare fails the build rather than
 * failing output validation at runtime in front of a client.
 */
export type ArticleStructuredOutput = z.infer<typeof ArticleOutputSchema>;

export const GlossaryLookupOutputSchema = z.object({
  term: z.string(),
  totalMatches: z.number(),
  entries: z.array(z.object({
    term: z.string(),
    definition: z.string(),
    product: z.string().optional(),
    url: z.string(),
  })),
  truncated: z.boolean(),
  /**
   * Present when matching entries were left out to fit `maxTokens`, each with
   * its estimated cost, in rank order: the shape `jamf_docs_search` reports.
   * `entries` is empty beside a nonzero `totalMatches` when not even the
   * leading entry fits, and then the first `estimatedTokens` is the
   * `maxTokens` that returns it. Before 2026-09-26 nothing said what budget
   * would hold an entry that did not fit. Separately, the tool decided
   * no-match on `entries.length === 0`, so live at `maxTokens: 100` it
   * answered Apple School Manager as a term the glossary does not have.
   */
  truncatedContent: z.object({
    omittedCount: z.number(),
    omittedItems: z.array(z.object({
      title: z.string(),
      estimatedTokens: z.number(),
    })),
  }).optional(),
  /**
   * Present when some of the entries whose title is close to the term could
   * not be fetched, and the rest answered it. `entries` is then an answer
   * from part of the glossary, and `unfetched` is what it may be missing.
   * Without this, a failed fetch left the reply looking complete: live on
   * 2026-09-24, `Automated Device Enrollment` came back as `device
   * enrollment` alone when its own definition failed.
   */
  incomplete: z.object({
    unfetched: z.array(z.object({
      term: z.string(),
      url: z.string(),
    })),
    message: z.string(),
  }).optional(),
});

export const BatchArticlesOutputSchema = z.object({
  results: z.array(z.object({
    url: z.string(),
    status: z.enum(['success', 'error']),
    title: z.string().optional(),
    /**
     * The language of `content`, as `jamf_docs_get_article` gives it, on a
     * result that says: absent on an error. Added 2026-09-28; until then which
     * edition a result was could be read only from the note in `content`.
     */
    contentLocale: z.string().optional(),
    content: z.string().optional(),
    error: z.string().optional(),
    tokenCount: z.number().optional(),
    truncated: z.boolean().optional(),
  })),
  summary: z.object({
    total: z.number(),
    succeeded: z.number(),
    failed: z.number(),
  }),
});

export const TocOutputSchema = z.object({
  /** Display name, for rendering. */
  product: z.string(),
  /**
   * The product *ID* the entries were fetched under.
   *
   * `product` above is the human-readable name ("Jamf Pro"), which the
   * `jamf_docs_get_toc` `product` parameter does not accept — it is an enum of
   * IDs ("jamf-pro"). A client paging through a table of contents needs the ID
   * to ask for page 2, so it is carried explicitly rather than inferred.
   *
   * Optional since 5.1: a TOC can also be addressed by `publication`, and a
   * response to that request reports {@link publicationId} instead. Exactly
   * one of the two is always present — echoing the id back under the same
   * name the request used is what lets a client resend it without having to
   * test it against the product enum first.
   */
  productId: z.string().optional(),

  /**
   * The bundle family id the entries were fetched under, when the request
   * addressed the publication axis rather than the product one.
   */
  publicationId: z.string().optional(),
  version: z.string(),
  /**
   * The `language` the request asked for, to send back with the next `page`.
   * Absent when none was asked for, which means the default.
   *
   * Pages are cut to `maxTokens` from whichever tree answered, and Jamf's
   * translations are not the same size as the English: live on 2026-09-26 at
   * `maxTokens: 1000`, page 1 of Jamf Pro held 5 top-level entries in ja-JP
   * and 4 in en-US. So the next page follows this one only when it is asked
   * for in the same language. The requested one, not the one that answered
   * (`localeNote` says when those differ): asking again the same way gets
   * the same tree.
   */
  language: z.string().optional(),
  /**
   * The Fluid Topics map these entries came from.
   *
   * `jamf_docs_get_article` accepts `mapId` + `contentId` and its description
   * points callers at "search results or TOC" for them. The map id is one per
   * response, the content id one per entry, so the pair is only assemblable if
   * both are emitted — this is the half that lives up here.
   *
   * Optional: a sitemap or Intercom source (concepts.jamf.com,
   * support.jamf.com) has no map, and a `TocProvider` serving from its own
   * store may not know it. A cached Fluid Topics TOC names the map it was
   * fetched from, as a cold one does.
   */
  mapId: z.string().optional(),
  totalEntries: z.number(),
  page: z.number(),
  totalPages: z.number(),
  /**
   * Whether there is a next page to ask for. False on the last page `page`
   * accepts even if `totalPages` is larger; `paginationNote` then names a
   * `maxTokens` that reaches the rest.
   */
  hasMore: z.boolean(),
  /**
   * The `maxTokens` this page was cut to, to send back with the next `page`.
   *
   * A page holds as many whole top-level entries as fit this budget, so page
   * N+1 starts right after page N only when both are asked for with the same
   * one. Without it the MCP App's "Show more" asked for the next page at the
   * default budget, whatever the page on screen had been cut to.
   *
   * Required, like `depth`: the tool always knows the budget it cut the page
   * to, so a client paging on must never have to guess it.
   */
  maxTokens: z.number().int().positive(),
  entries: z.array(z.object({
    title: z.string(),
    url: z.string(),
    contentId: z.string().optional(),
    /**
     * Nesting level of this entry, 0 for a top-level one.
     *
     * `entries` is the tree flattened in document order, so this is the only
     * thing that says where an entry sits in it. Without it a client reading
     * `structuredContent` got the table of contents as an unordered list of
     * titles — the markdown channel's indentation is not a substitute, since a
     * host that renders the structured output never sees it.
     *
     * Required, not optional: it is derived while flattening rather than read
     * off the entry, so it exists for every entry of every page, and a client
     * reconstructing the tree must not have to handle its absence.
     */
    depth: z.number().int().nonnegative(),
  })),
  /**
   * Present when this page is one top-level entry larger than `maxTokens` on
   * its own, cut to the first `shownEntries` of its `totalEntries` in
   * document order. `estimatedTokens` is what it costs whole: the smallest
   * `maxTokens` that shows it whole, on whichever page it then falls.
   *
   * No other page is cut: the rest hold whole entries, and what did not fit
   * is on the next page. Before 2026-09-26 pages were cut after they were
   * made, and nothing in this channel said anything was missing.
   */
  truncatedEntry: z.object({
    title: z.string(),
    shownEntries: z.number(),
    totalEntries: z.number(),
    estimatedTokens: z.number(),
  }).optional(),
  /**
   * Set when a specific `version` was requested; the upstream API only serves
   * current-version content. Rendered by `jamf_docs_get_toc` since before this
   * schema existed — declaring it keeps the structured channel honest about
   * what the tool actually emits.
   */
  versionNote: z.string().optional(),
  /**
   * Set when Jamf does not publish this document in the requested language and
   * the en-US edition was served instead.
   *
   * Most publication families are en-US only and several products are
   * translated into a different six locales than the rest, so this is a
   * routine outcome rather than an error — but without saying so, an English
   * table of contents returned for a zh-TW request is indistinguishable from
   * a translated one.
   */
  localeNote: z.string().optional(),
  /**
   * Set when `page` was clamped to the last available page, or when
   * `maxTokens` makes more pages than `page` accepts.
   */
  paginationNote: z.string().optional(),
});
