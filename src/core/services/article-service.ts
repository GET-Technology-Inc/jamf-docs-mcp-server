/**
 * Shared article-fetch service
 *
 * Consolidates the duplicated fetch-parse-tokenize pipeline that was in
 * both get-article.ts and batch-get-articles.ts into a single function.
 *
 * Key optimization: metadata and content are fetched in parallel when the
 * cache misses.
 */

import type { CacheProvider } from './interfaces/cache.js';
import type { ArticleProvider, ArticleProviderOptions } from './interfaces/providers.js';
import type { ServerContext } from '../types/context.js';
import { SUPPORTED_LOCALES, TOKEN_CONFIG, type LocaleId } from '../constants.js';
import type {
  ArticleSection,
  FetchArticleOptions,
  FetchArticleResult,
  FtMetadataEntry,
  FtTopicInfo,
} from '../types.js';
import {
  buildDisplayUrl,
  buildDisplayUrlFromPrettyUrlMeta,
  parseUrl,
  type TopicResolverInput,
} from './topic-resolver.js';
import { fetchTopicContent, fetchTopicMetadata } from './ft-client.js';
import { parseArticle, type ParsedArticleContent } from './content-parser.js';
import { imageStoreFor, storeInlineImages, type ImageStore } from './inline-images.js';
import { staticSourceForUrl } from '../constants/sources.js';
import { buildArticleView, withNote } from './article-view.js';
import { fetchStaticArticle } from './static-article-service.js';
import { readProviderArticle } from './provider-results.js';
import { askProvider } from './provider-error.js';
import {
  buildInternalLinkResolver,
  collectInternalLinkMapIds,
  fetchTopicAncestors,
  fetchTopicNavigation,
  loadSettledTocIndex,
  type SettledTocIndex,
} from './ft-internal-link.js';
import type { Logger } from './interfaces/logger.js';
import { cacheKey } from './cache-key.js';
import { loadOnce } from './load-once.js';
import { getMetaValue, bundleStemToDisplayName, FT_META } from '../utils/ft-metadata.js';
import { extractSections } from './tokenizer.js';
import { namedVersion } from './search-result-versions.js';
import type { HttpClient } from '../http-client.js';

// ─── Shared article fetch ──────────────────────────────────────

/**
 * Cached article data.
 *
 * Metadata-sourced fields (title, displayUrl, product, version) live at the
 * top level.  HTML-only fields (markdown content, breadcrumb, relatedArticles)
 * stay inside `parsed`.
 */
interface CachedArticle {
  title: string;
  parsed: ParsedArticleContent;
  displayUrl: string;
  product: string | undefined;
  /**
   * The topic's `version` metadata as Jamf sent it, or `current` for none, as
   * every build has stored it, so that one sharing this cache reads what
   * another wrote. Shown through `articleVersion`, which reads anything but a
   * version number as `current`.
   */
  version: string;
  /**
   * Per-topic edition date, cached alongside the parse because it comes from
   * the same metadata fetch. Optional so an entry written before this field
   * existed still reads back — those simply have no date, which is the same
   * thing a topic that publishes none produces.
   */
  lastUpdated?: string | undefined;
  /**
   * The topic's own address, from its metadata: `readerUrl` when present,
   * otherwise `ft:prettyUrl`. Unlike `displayUrl` it never falls back to the
   * caller's url. Optional for the same reason as `lastUpdated`; an entry
   * without it is labelled from the TOC instead.
   */
  ownUrl?: string | undefined;
  /**
   * The language the topic is in: its `ft:locale` metadata, from the same
   * fetch. Optional for the same reason as `lastUpdated`; an entry without it
   * reads its language off `ownUrl` instead ({@link articleLocale}).
   */
  contentLocale?: string | undefined;
}

/**
 * Options accepted by {@link fetchArticleFromFt}: the caller-facing article
 * options plus the cache TTL used when storing a freshly fetched article.
 */
export interface FetchArticleFromFtOptions extends FetchArticleOptions {
  /** Bound to ServerConfig.request; carried here because this takes a cache, not a ctx. */
  http: HttpClient;
  /** TTL (ms) for the cached article entry; undefined uses the cache default. */
  cacheTtl?: number;
  /**
   * TTL (ms) for the map TOC index the breadcrumb, the navigation and the
   * internal links are read from: `cacheTtl.toc` (CACHE_TTL_TOC) in a server.
   * Undefined uses `cacheTtl`, which was the index's TTL until 2026-09-28,
   * when this was added.
   */
  tocCacheTtl?: number;
  /** Used to report a TOC index that would not load; links degrade either way. */
  logger?: Logger | undefined;
  /**
   * Where to keep the images this article carries inline, so its markdown can
   * name them rather than carry their base64 (`inline-images.ts`).
   *
   * Optional, defaulting to no store, because `fetchArticleFromFt` is a
   * published deep import: a call without one parses exactly as it did in
   * 6.2.1, every inline image written as `(image)`. `resolveAndFetchArticle`
   * always passes one, built from the context.
   */
  images?: ImageStore | undefined;
  /**
   * Whether `articleUrl` is the address this topic was resolved from.
   *
   * True when the url alone chose `mapId`/`contentId`, so it names this very
   * topic and is a fair label for it. False when something else chose them —
   * a `mapId` + `contentId` pair, or a `language` that moved the lookup to
   * another locale's map — because then `articleUrl` may name a different
   * page, and the article is labelled with its own reader URL instead.
   * Defaults to `articleUrl !== ''`.
   *
   * Even when true, a topic in another language than the url names is
   * labelled with its own address (see {@link labelUrl}).
   */
  articleUrlNamesTopic?: boolean;
  /**
   * A note to end the reply with, given the address the article is labelled
   * with and its place in the TOC; `undefined` for none. A function because
   * both are only known here, and the note has to be known before the view is
   * built: it is charged to `maxTokens` along with the body.
   */
  noteFor?: (labelled: LabelledArticle) => string | undefined;
}

/** What a note about an article's resolution reads off the article. */
type LabelledArticle = Pick<FetchArticleResult, 'url' | 'navigation' | 'contentLocale'>;

/**
 * Fetch, parse, and tokenize a single article from the FT API.
 *
 * This function handles the full pipeline:
 *   1. Parallel fetch of topic metadata + content (on cache miss)
 *   2. HTML parsing via content-parser
 *   3. Section extraction, summaryOnly, section filter, token truncation
 *
 * Both `get-article` and `batch-get-articles` delegate to this function
 * after resolving mapId/contentId and exhausting provider shortcuts.
 */
export async function fetchArticleFromFt(
  cache: CacheProvider,
  mapId: string,
  contentId: string,
  articleUrl: string,
  options: FetchArticleFromFtOptions
): Promise<FetchArticleResult> {
  const maxTokens = options.maxTokens ?? TOKEN_CONFIG.DEFAULT_MAX_TOKENS;

  const key = cacheKey('ft-article-v4', { mapId, contentId, articleUrl });
  const tocTtl = options.tocCacheTtl ?? options.cacheTtl;

  // The topic's own map index, loaded once on an article-cache miss and handed
  // to every lookup the article makes over it: the internal links, the
  // breadcrumb and the navigation. Each used to load it for itself, and a
  // failure is not cached, so a `/toc` that timed out cost one article three
  // timeouts and three warnings in a row (#339). Settled rather than thrown,
  // so a TOC that will not load still costs those lookups their answers and
  // not the article. A hit leaves it unset: the navigation is then the only
  // lookup, and loads the index for itself.
  //
  // The article and that index, in one load however many calls want the
  // topic at once (load-once.ts), with the cache read inside it. Until
  // 2026-09-28 each call fetched the topic for itself: five calls at once for
  // one topic requested its metadata five times and its body five times,
  // offline and live. A call that joins is handed the index with the
  // article, so its navigation is read off the same index, and a map TOC
  // that would not load is neither asked for nor warned about again for it.
  const { cached, ownMap } = await loadOnce(cache, key, async (): Promise<{
    cached: CachedArticle;
    ownMap?: SettledTocIndex;
  }> => {
    const hit = await cache.get<CachedArticle>(key);
    if (hit !== null) {
      return { cached: hit };
    }

    // Both requests go out at once. When both fail, the metadata's failure is
    // the one thrown, whichever answered first: until 2026-09-28 it was the
    // first to answer, so an unknown `contentId`, which both answer 404,
    // quoted the metadata's url in 9 of 12 live calls and the body's in 3.
    // The body is awaited only once the metadata has answered, so a metadata
    // failure is thrown without waiting on the body. The body's own failure
    // is caught here too, so that it is not an unhandled rejection when the
    // metadata's is thrown instead.
    const metadataRequest = fetchTopicMetadata(options.http, mapId, contentId);
    const contentRequest = fetchTopicContent(options.http, mapId, contentId);
    contentRequest.catch(() => undefined);
    const topicMeta = await metadataRequest;
    const html = await contentRequest;

    const displayUrl = deriveDisplayUrl(topicMeta.readerUrl, articleUrl);
    const ownUrl = topicOwnUrl(topicMeta);
    const lastEdition = getMetaValue(topicMeta.metadata, FT_META.LAST_EDITION);
    const topicLocale = getMetaValue(topicMeta.metadata, FT_META.LOCALE);
    const { product, version } = extractProductVersion(topicMeta.metadata);

    // FT's in-documentation links are hrefless spans addressed by TOC node id,
    // so placing them needs the TOC of whichever map(s) they point into. Scoped
    // to the maps this topic actually references: a topic with no internal
    // links collects nothing, and only its own map is loaded. A link into
    // another map loads that map's index too, alongside the own map's rather
    // than after it, so a cold cross-map article waits for one `/toc`, not two
    // in a row. Each index is cached per map and shared by every article in it.
    const linkedMapIds = collectInternalLinkMapIds(html);
    const settle = async (id: string, consequence: string): Promise<SettledTocIndex> =>
      await loadSettledTocIndex({
        http: options.http,
        cache,
        mapId: id,
        ttl: tocTtl,
        logger: options.logger,
        consequence,
      });
    // The own map's failure is warned about once, for everything it costs, and
    // names the links only when the topic has some into that map.
    const ownConsequence = linkedMapIds.includes(mapId)
      ? 'this article will have no breadcrumb or navigation,'
        + ' and its internal links into that map will render without a destination'
      : 'this article will have no breadcrumb or navigation';
    const [own, otherMaps] = await Promise.all([
      settle(mapId, ownConsequence),
      Promise.all(linkedMapIds
        .filter((id) => id !== mapId)
        .map(async (id) => await settle(id, 'its internal links will render without a destination'))),
    ]);
    const resolveInternalLink = await buildInternalLinkResolver({
      http: options.http,
      cache,
      mapIds: linkedMapIds,
      ttl: tocTtl,
      logger: options.logger,
      loaded: [own, ...otherMaps],
    });
    // Before the parse, so the markdown names each inline image by the ref
    // that reads it back instead of carrying its base64. Nothing is fetched
    // and no parser runs for a body with no `data:` image, which is 92% of
    // them. Awaited rather than left to the background: a ref this parse
    // writes has to be one a read can answer the moment the article is
    // returned, and an image the store refuses is named, not referenced.
    const bodyHtml = options.images !== undefined
      ? await storeInlineImages(options.images, html)
      : html;
    const parsed = parseArticle(bodyHtml, displayUrl, {
      includeRelated: true,
      resolveInternalLink,
    });

    // The `/content` fragment is the article body, and a breadcrumb belongs to
    // the reader shell around it, so `parsed.breadcrumb` is empty for every FT
    // topic — the selector has nothing to match. The hierarchy exists only in
    // the map's TOC, whose index is already loaded above, so the fallback is a
    // second lookup rather than a second load.
    // Still a fallback and not a replacement: a page served as full HTML does
    // have a breadcrumb in its markup, and that one is what the site itself
    // renders.
    const breadcrumb = parsed.breadcrumb.length > 0
      ? parsed.breadcrumb
      : await fetchTopicAncestors({
          http: options.http,
          cache,
          mapId,
          contentId,
          ttl: tocTtl,
          logger: options.logger,
          loaded: own,
        });

    // Metadata title is authoritative; parseArticle h1 is only a fallback
    const title = (topicMeta.title !== undefined && topicMeta.title !== '')
      ? topicMeta.title
      : parsed.title;

    const article: CachedArticle = {
      title,
      parsed: { ...parsed, breadcrumb },
      displayUrl,
      product,
      version,
      // `getMetaValue` answers a missing key with '', and an empty string
      // would travel as a present-but-blank date. Absent has to stay absent:
      // two of twelve sampled topics publish no edition date at all.
      lastUpdated: lastEdition !== '' ? lastEdition : undefined,
      ownUrl,
      contentLocale: topicLocale !== '' ? topicLocale : undefined,
    };
    await cache.set(key, article, options.cacheTtl);
    return { cached: article, ownMap: own };
  });

  const { title, parsed, displayUrl, product, version, lastUpdated, ownUrl } = cached;

  // Read off the same map index the breadcrumb came from, so on a miss this is
  // a second lookup rather than a second load — and read outside the article
  // cache entry on purpose: the index has its own TTL (CACHE_TTL_TOC, where
  // the article's is CACHE_TTL_ARTICLE), and burying navigation inside
  // `CachedArticle` would freeze one map's tree into every article cached
  // from it until each of those entries expired separately. Which is also why
  // a hit still loads the index, for this lookup alone.
  //
  // Why it is worth having: the Fluid Topics API serves one topic per call
  // while the website concatenates a topic and its children into one page, so
  // every `<h2>` a reader sees on learn.jamf.com is a separate topic here.
  // Without this the structured channel says nothing about where a page sits,
  // and a client showing "Computer Configuration Profiles" has no route to the
  // nine procedures that page consists of on the site.
  const navigation = await fetchTopicNavigation({
    http: options.http,
    cache,
    mapId,
    contentId,
    ...(tocTtl !== undefined ? { ttl: tocTtl } : {}),
    logger: options.logger,
    loaded: ownMap,
  });

  // Build base result (shared across all code paths)
  const allSections: ArticleSection[] = extractSections(parsed.content);
  const address = ownUrl ?? navigation?.self.url;
  // Until 2026-09-28 only an `ArticleProvider` and a concepts.jamf.com or
  // support.jamf.com page set it, so the MCP App's "Shown in …" notice
  // never showed for a learn.jamf.com topic served in another language.
  const contentLocale = articleLocale(cached.contentLocale, address);
  const base = {
    title,
    url: labelUrl(
      displayUrl,
      address,
      options.articleUrlNamesTopic ?? articleUrl !== '',
      { url: parseUrl(articleUrl)?.locale, topic: contentLocale },
    ),
    product,
    version: articleVersion(version),
    // `ParsedArticle` has declared `lastUpdated` and `formatFullMetadata` has
    // rendered a "**Last Updated**" line for it all along; nothing ever set it,
    // so the line never appeared and the field was always undefined. Sampled
    // across the live corpus, pages range from 2023-06-01 to 2026-05-14 — a
    // caller answering from a two-year-old page had no way to know.
    lastUpdated,
    breadcrumb: parsed.breadcrumb.length > 0 ? parsed.breadcrumb : undefined,
    relatedArticles: options.includeRelated === true && parsed.relatedArticles.length > 0
      ? parsed.relatedArticles : undefined,
    mapId,
    contentId,
    contentLocale,
    navigation,
    sections: allSections,
  };

  return buildArticleView(
    base, parsed.content, { ...options, note: options.noteFor?.(base) }, maxTokens, allSections,
  );
}

// ─── Resolve + fetch (shared by get-article & batch-get-articles) ──

/**
 * Full article retrieval pipeline:
 *   1. Resolve mapId + contentId (skip if already provided)
 *   2. Try provider shortcuts (articleProvider)
 *   3. Fall back to FT API via fetchArticleFromFt
 *
 * Both get-article and batch-get-articles delegate here.
 *
 * `url` and a `mapId` + `contentId` pair may arrive together — a search
 * result carries all three — and neither is rejected. Which one decides
 * depends on the host: a static-source url is fetched by url and the pair is
 * ignored (a Fluid Topics pair cannot name a concepts.jamf.com page); on
 * learn.jamf.com the pair is fetched and the url is not resolved at all. Either
 * way the result is labelled with the address of what was fetched, and a note
 * says when an argument went unused.
 *
 * An `articleProvider` changes where the article comes from and nothing else:
 * the same call gets the same article and the same note with one as without.
 * Until 2026-09-26 it did not. An article a provider answered never carried a
 * note (#333). And when `getArticleByIds` found nothing, the provider's page
 * for the url was used whatever it was, under the pair's ids (#332): another
 * topic at the same url, the `-current` page for an older version's pair
 * (a topic keeps its contentId across versions), or, with a `language` that
 * moved the lookup, the original-language page. What the note reads off the
 * article is the language it is in (since 2026-09-28), which a provider's
 * article says with its `contentLocale`, one of this server's locale ids, or
 * its own address; one that says neither gets a note that says so.
 */
export async function resolveAndFetchArticle(
  ctx: ServerContext,
  input: TopicResolverInput,
  options: FetchArticleOptions
): Promise<FetchArticleResult> {
  const { topicResolver, cache, articleProvider } = ctx;
  const articleUrl = input.url ?? '';

  // Step 0: Non-Fluid-Topics sources, before anything tries to parse the URL
  // as a Fluid Topics one.
  //
  // `topicResolver.parseUrl` only recognises learn.jamf.com's own path shapes,
  // `/bundle/…/page/…` with an optional `/{locale}` prefix and `/r/{locale}/…`,
  // so a concepts.jamf.com URL threw INVALID_URL at step 1 —
  // before `articleProvider.getArticle`, the documented URL fallback, was
  // ever reached. Dispatching on hostname first is what makes a second source
  // reachable at all; for a Fluid Topics URL this is one Set lookup and the
  // flow below is unchanged.
  const staticSource = staticSourceForUrl(articleUrl);
  if (staticSource !== undefined) {
    // The pair used to vanish here without a word (measured 2026-09-24: the
    // AI Governance guide url with a Jamf Pro pair returned AI Governance, and
    // no mapId or contentId). The article is right; the silence was not.
    const ignored = [
      ...(input.mapId !== undefined ? ['mapId'] : []),
      ...(input.contentId !== undefined ? ['contentId'] : []),
    ];
    const note = ignored.length > 0
      ? `${ignored.join(' and ')} ${ignored.length > 1 ? 'were' : 'was'} ignored:`
        + ' they address learn.jamf.com (Fluid Topics) topics, and a'
        + ` ${staticSource.hostname} url is fetched by url alone.`
      : undefined;
    // `options.locale` goes along: on a static site too, `language` picks
    // the page's edition, and a note says so when there is none.
    return await fetchStaticArticle(ctx, staticSource, articleUrl, { ...options, note });
  }

  // Step 1: Resolve mapId + contentId
  let { mapId, contentId } = input;
  const pairGiven = mapId !== undefined && contentId !== undefined;
  // Whether the url alone chose the topic, and so names it. See
  // `FetchArticleFromFtOptions.articleUrlNamesTopic`.
  let articleUrlNamesTopic = false;

  if (mapId === undefined || contentId === undefined) {
    const resolved = await topicResolver.resolve({
      url: articleUrl,
      locale: options.locale,
    });
    ({ mapId, contentId } = resolved);
    // `language` moves the lookup to another locale's map, and the topic
    // found there is not the page the url names: `language: "ja-JP"` on the
    // en-US Policies.html fetches ポリシー, published at /r/ja-JP/….
    articleUrlNamesTopic = parseUrl(articleUrl)?.locale === resolved.locale;
  }

  // What to tell the caller about how this call was resolved. Bound here
  // because only here are its inputs known — the caller's url, and whether the
  // pair came from the caller — and handed to a provider as well as to step 3,
  // so the note does not depend on where the article came from. It used to be
  // given to step 3 alone, and every article a provider answered went out
  // without one: a `language` the article is not in, or a url that was not
  // used, and nothing said so.
  const noteFor = (labelled: LabelledArticle): string | undefined =>
    resolutionNote(labelled, articleUrl, pairGiven, options.locale);

  // Step 2: Try provider shortcuts (ID-based is primary, URL-based is fallback)
  if (articleProvider !== undefined) {
    const article = await fetchFromProvider(
      articleProvider, { mapId, contentId, articleUrl, articleUrlNamesTopic }, { ...options, noteFor },
      ctx.logger.createLogger('article-service'),
    );
    if (article !== null) {
      return withNote(article, noteFor(article), options.maxTokens ?? TOKEN_CONFIG.DEFAULT_MAX_TOKENS);
    }
  }

  // Step 3: Default — fetch from FT API + parse
  return await fetchArticleFromFt(
    cache, mapId, contentId, articleUrl,
    {
      ...options,
      http: ctx.http,
      cacheTtl: ctx.config.cacheTtl.article,
      tocCacheTtl: ctx.config.cacheTtl.toc,
      logger: ctx.logger.createLogger('article-service'),
      images: imageStoreFor(ctx),
      articleUrlNamesTopic,
      noteFor,
    }
  );
}

/** What step 2 of {@link resolveAndFetchArticle} asks a provider for. */
interface ProviderRequest {
  /** The pair the call fetches: the caller's, or the one the url resolved to. */
  mapId: string;
  contentId: string;
  articleUrl: string;
  /**
   * Whether the url alone chose the pair: no pair from the caller, and no
   * `language` that moved the lookup. See
   * `FetchArticleFromFtOptions.articleUrlNamesTopic`.
   */
  articleUrlNamesTopic: boolean;
}

/**
 * The article `provider` has for this call, or `null` to fetch it from Fluid
 * Topics. By the pair first; by the url only when that finds nothing.
 *
 * Each answer is read before anything here reads it (`readProviderArticle`):
 * a mistyped optional field is absent, and an article core cannot use is
 * `null`, so the call goes on as it would for a `null`.
 */
async function fetchFromProvider(
  provider: ArticleProvider,
  request: ProviderRequest,
  options: ArticleProviderOptions,
  log: Logger,
): Promise<FetchArticleResult | null> {
  const { mapId, contentId, articleUrl, articleUrlNamesTopic } = request;
  // What either method throws is tagged as the provider's: see ProviderError.
  let article = readProviderArticle(
    await askProvider('article', async () => await provider.getArticleByIds(mapId, contentId, options)),
    log,
  );

  const { getArticle } = provider;
  if (article === null && getArticle !== undefined && articleUrl !== '') {
    const byUrl = readProviderArticle(
      await askProvider('article', async () => await getArticle.call(provider, articleUrl, options)),
      log,
    );
    // The url's page is used only when it is the article this call fetches
    // without a provider: the pair's, whether the caller gave the pair or the
    // url resolved to it. It used to be taken on trust, and a url does not
    // always name that article:
    //  - Two topics can share a url. Live on 2026-09-26,
    //    `…/technical-paper-laps-current/Using_LAPS` alone resolves to "Using
    //    LAPS in the Jamf Pro API", while the search result that carries it is
    //    "Use LAPS". A url-keyed provider, measured with one written for the
    //    purpose, answered that triple with the child under "Use LAPS"'s ids.
    //  - A topic keeps its contentId from one version to the next: all 747
    //    topics Jamf Pro 11.31 and 11.32 share do (live, 2026-09-26). An 11.31
    //    pair sent with a `-current` url matches the url's page on contentId,
    //    and only the mapId tells them apart.
    //  - `language` moves the lookup to another locale's topic, and the page
    //    for the url is still the original-language one.
    // A page that carries no ids cannot be checked, so it is used only when
    // the url alone chose the pair. A page that carries its ids is still used
    // whenever the url names the pair's own topic, as it does for the 46 of 48
    // sampled search results `labelUrl` cites.
    const ownPair = byUrl?.mapId === mapId && byUrl.contentId === contentId;
    const unlabelled = byUrl?.mapId === undefined && byUrl?.contentId === undefined;
    article = ownPair || (unlabelled && articleUrlNamesTopic) ? byUrl : null;
  }

  // The ids asked for are a default, not a label: stamped over the provider's
  // own, they gave one topic's body another topic's ids.
  return article === null ? null : {
    ...article,
    mapId: article.mapId ?? mapId,
    contentId: article.contentId ?? contentId,
  };
}

// ─── Helpers ───────────────────────────────────────────────────

function deriveDisplayUrl(
  readerUrl: string | undefined,
  fallbackUrl: string
): string {
  const prettyUrl = readerUrl ?? '';
  return prettyUrl !== '' ? buildDisplayUrl(prettyUrl) : fallbackUrl;
}

/**
 * The topic's own reader URL, from its metadata, or `undefined`.
 *
 * `readerUrl` is declared on `FtTopicInfo` but the single-topic endpoint does
 * not send it: the payload is `title, id, contentApiEndpoint, metadata`. The
 * address is in that metadata as `ft:prettyUrl`, without the `/r/` route.
 * Sampled 2026-09-24, 129 topics across seven maps (Jamf Pro en-US and ja-JP,
 * School, Connect, Protect, Technical Articles, the LAPS paper): every one
 * carried it, and `/r/` + it equalled the map TOC's `prettyUrl` every time.
 */
function topicOwnUrl(topicMeta: FtTopicInfo): string | undefined {
  const readerUrl = topicMeta.readerUrl ?? '';
  if (readerUrl !== '') {
    return buildDisplayUrl(readerUrl);
  }
  const prettyUrl = getMetaValue(topicMeta.metadata, FT_META.PRETTY_URL);
  return prettyUrl !== '' ? buildDisplayUrlFromPrettyUrlMeta(prettyUrl) : undefined;
}

/**
 * The language an article is in, as one of this server's locale ids: its
 * `contentLocale` (a Fluid Topics topic's `ft:locale`), or else the locale
 * its own address starts with, which is what an entry an earlier build cached
 * without `ft:locale` has. Sampled 2026-09-28, two topics of one map in each
 * of the 11 locales Jamf publishes in: all 22 carried an `ft:locale`, their
 * map's, and each one's `ft:prettyUrl` started with it.
 *
 * Only a locale id counts, because the note compares it with `language`,
 * which is one: anything else, `''` included, is not known. Counted as it
 * came, a provider's `contentLocale` of `''` asked for in th-TH would make
 * the note say `Showing the  edition instead.`, and a Japanese page's `ja`,
 * asked for in ja-JP, that Jamf does not publish it in ja-JP.
 */
function articleLocale(contentLocale: string | undefined, address: string | undefined): LocaleId | undefined {
  return localeId(contentLocale) ?? localeId(address !== undefined ? parseUrl(address)?.locale : undefined);
}

/** `value` when it is one of this server's locale ids, else `undefined`. */
function localeId(value: string | undefined): LocaleId | undefined {
  return value !== undefined && Object.hasOwn(SUPPORTED_LOCALES, value) ? value as LocaleId : undefined;
}

/**
 * The address to label a Fluid Topics article with: the page it is.
 *
 * `displayUrl` is the caller's url in practice (see {@link topicOwnUrl}). That
 * is a fair label while the url is what chose the topic, and was wrong
 * whenever something else did. Measured 2026-09-24: a Policies.html url with
 * the Computer Configuration Profiles pair returned Computer Configuration
 * Profiles under a Policies.html Source link, on every channel and in the MCP
 * App's outbound link; a pair alone returned `url: ""` and the footer
 * `*Source: [](#)*`; and `language: "ja-JP"` on the en-US Policies.html
 * returned the Japanese ポリシー under the en-US link.
 *
 * So when the url did not choose the topic, the label is the topic's own
 * address — from its metadata, else from the map TOC — and the caller's url
 * only when neither is known, which is still right for the 46 of 48 sampled
 * search results whose url resolves to their own pair.
 *
 * Nor does a url name a topic in another language than the url's, so that
 * topic is labelled with its own address too. Until 2026-09-28 a url in a
 * locale the publication has no map in, with no `language`, was the label of
 * the en-US topic it was answered with: a th-TH Policies.html url came back
 * as the en-US Policies under the th-TH url (live), while an en-GB one, a
 * locale this server does not have, came back under `/r/en-US/…` (offline).
 */
function labelUrl(
  displayUrl: string,
  ownUrl: string | undefined,
  articleUrlNamesTopic: boolean,
  locales: { url: string | undefined; topic: string | undefined },
): string {
  const namesTopic = articleUrlNamesTopic
    && (locales.url === undefined || locales.topic === undefined || locales.url === locales.topic);
  return namesTopic ? displayUrl : ownUrl ?? displayUrl;
}

/**
 * What to tell the caller about how a Fluid Topics article was resolved, or
 * `undefined` when the result speaks for itself.
 *
 * It used to take its locale from the url in every case. With a pair the url
 * plays no part in the fetch, so `language: "ja-JP"`, the Policies.html url and
 * the Computer Configuration Profiles pair produced `Language "ja-JP" was
 * requested but this article was resolved from a "en-US" URL` — about a url
 * that resolved nothing (measured 2026-09-24).
 *
 * Which language the article is in is read off the article: its
 * `contentLocale`, else its own address, whichever is one of this server's
 * locale ids ({@link articleLocale}). A provider's article may give neither.
 */
function resolutionNote(
  result: LabelledArticle,
  articleUrl: string,
  pairGiven: boolean,
  requested: string | undefined,
): string | undefined {
  // The article's own address, when it is known to be that. `result.url` is
  // the caller's url when nothing better was found, and reading the locale off
  // that is the very claim this replaces — so a label equal to the caller's
  // url is only trusted when the TOC vouches for it.
  const relabelled = result.url !== articleUrl && result.url !== '';
  const ownUrl = relabelled ? result.url : result.navigation?.self.url;
  const served = articleLocale(result.contentLocale, ownUrl);

  if (pairGiven) {
    const notes: string[] = [];
    // A search result carries url, mapId and contentId together and a client
    // passes all three, so both is normal and is not rejected. Two of 48
    // sampled results have a url that resolves to a *different* topic (the
    // LAPS technical paper publishes two topics under each of `Using_LAPS`
    // and `Implementing_LAPS`), which is why the pair, not the url, decides.
    // Comparing page slugs keeps those quiet: their url's slug is their own.
    if (articleUrl !== '' && ownUrl !== undefined && pageSlug(articleUrl) !== pageSlug(ownUrl)) {
      notes.push(
        'This article was fetched by its mapId + contentId. The url passed with them'
        + ' does not match its address and was not used: with both, a learn.jamf.com'
        + ' fetch follows the pair.'
      );
    }
    if (requested !== undefined) {
      const prefix = `Language "${requested}" was requested, but \`language\` has no effect`
        + ' on a mapId + contentId pair: this article comes from the pair\'s map,';
      if (served === undefined) {
        notes.push(`${prefix} which is in one language.`);
      } else if (served !== requested) {
        notes.push(`${prefix} which is "${served}".`);
      }
    }
    return notes.length > 0 ? notes.join(' ') : undefined;
  }

  // The locale the url names, if any: not `extractLocaleFromUrl` from
  // utils/url.ts, which answers DEFAULT_LOCALE for a url that names none, and
  // such a url asks for no language.
  return languageNote(requested, parseUrl(articleUrl)?.locale, served, relabelled);
}

/**
 * What to tell the caller about the language of an article fetched by url:
 * which edition it is, when that is not the one the url names in the
 * language the call asked for. `undefined` when it is.
 *
 * Without `language`, the locale the url names is the one asked for, as it is
 * for a support.jamf.com url (static-article-service.ts): a th-TH url of a
 * page Jamf publishes in en-US only is answered with the en-US page.
 *
 * Until 2026-09-28 the note did not say which language was served. Live that
 * day, the en-US Policies.html asked for in ja-JP came back as ポリシー, and in
 * th-TH or zh-CN as the en-US Policies, and all three ended with `Language
 * "…" was requested but this article was resolved from a "en-US" URL.
 * Content may be in the original language if a localized version is
 * unavailable.` Nor did a th-TH url with no `language` get a note. It now
 * says what `jamf_docs_get_toc`'s `localeNote` and a static page's note say
 * of an edition Jamf does not publish.
 *
 * `relabelled` is whether the article is labelled with another address than
 * the url passed, which is its own.
 */
function languageNote(
  requested: string | undefined,
  urlLocale: string | undefined,
  served: string | undefined,
  relabelled: boolean,
): string | undefined {
  const asked = requested ?? urlLocale;
  if (asked === undefined) {
    return undefined;
  }
  if (served === undefined) {
    // A provider's article can say nothing of its language, and so can a
    // topic with no `ft:locale`, no address and no place in its TOC, which no
    // sampled topic is. What it is cannot be told, only that the call asked
    // for another than the url's.
    return requested !== undefined && urlLocale !== undefined && urlLocale !== requested
      ? `Language "${requested}" was requested for a url in ${urlLocale}, and this article does not say which language it is in.`
      : undefined;
  }
  if (served !== asked) {
    return `Jamf does not publish this article in ${asked}. Showing the ${served} edition instead.`;
  }
  // The edition asked for, which is not the one the url names: `language`
  // moved the lookup. It is labelled with its own address when it has one.
  if (urlLocale !== undefined && urlLocale !== served) {
    return `Showing the ${served} edition of this article, as \`language\` asked`
      + `${relabelled ? ', under its own address' : ''}: the url passed is in ${urlLocale}.`;
  }
  return undefined;
}

/** The page part of a Fluid Topics URL, in either of its two spellings. */
function pageSlug(url: string): string | undefined {
  const parsed = parseUrl(url);
  if (parsed === null) {
    return undefined;
  }
  return parsed.type === 'legacy' ? parsed.pageSlug : parsed.topicSlug;
}

function extractProductVersion(
  metadata: FtMetadataEntry[] | undefined
): { product: string | undefined; version: string } {
  const stem = getMetaValue(metadata, FT_META.VERSION_BUNDLE_STEM);
  // Versioned products (Jamf Pro family) carry version_bundle_stem; non-Pro
  // products are unversioned and only expose `prodname` (e.g. "Jamf School").
  let product: string | undefined;
  if (stem !== '') {
    product = bundleStemToDisplayName(stem);
  } else {
    const prodname = getMetaValue(metadata, FT_META.PRODNAME);
    product = prodname !== '' ? prodname : undefined;
  }
  // What is cached, as every build has cached it: see articleVersion for what
  // is shown.
  const version = getMetaValue(metadata, FT_META.VERSION);
  return { product, version: version !== '' ? version : 'current' };
}

/**
 * The version an article is shown at: its `version` metadata when that is a
 * version number ({@link namedVersion}), and `current` otherwise, as for a
 * topic that has none.
 *
 * Only a version number is a version, as on the search path since #363. Some
 * topics carry Jamf's template text, "Enter the latest product version for
 * which the topic was revised.", in their `version`. Live on 2026-09-28 the
 * topic listings gave it to 9 of the 441 topics of the en-US Jamf Connect map
 * and 9 of the 441 of the ja-JP one, 4 of the 382 of Jamf Protect and 79 of
 * the 697 of Technical Articles, and no `version` to any other topic of those
 * four maps. Until that day the article showed the text as its version.
 *
 * Read when the article is served rather than when it is cached. So an entry
 * cached before then, which holds the text, is shown the same way, and the
 * entry still holds what an earlier build would write, which that build,
 * sharing the cache, reads as its own.
 */
function articleVersion(version: string): string {
  return namedVersion(version) ?? 'current';
}
