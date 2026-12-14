/**
 * Topic Resolver — URL/ID → {mapId, contentId} resolution
 *
 * Supports three input formats:
 * 1. Direct IDs: {mapId, contentId} passthrough (from search/TOC results)
 * 2. Legacy bundle URL: /{locale}/bundle/{bundleId}/page/{page}.html, and the
 *    same path with no locale, which is Jamf's own `legacy_url`
 * 3. FT prettyUrl: /r/{locale}/{product}/{page}
 *
 * A url's page is looked up in its map's topic index (`readOrBuildIndex`).
 */

import { DOCS_BASE_URL, DEFAULT_LOCALE, type LocaleId } from '../constants.js';
import { toValidLocale } from '../constants/locales.js';
import { JamfDocsError, JamfDocsErrorCode } from '../types.js';
import type { MapsRegistry } from './maps-registry.js';
import { fetchMapTopics } from './ft-client.js';
import { createHttpClient, type HttpClient } from '../http-client.js';
import { createDefaultConfig } from '../config.js';
import type { CacheProvider } from './interfaces/index.js';
import { cacheKey, type CacheKey } from './cache-key.js';
import { guardCache } from './cache-guard.js';
import { loadOnce } from './load-once.js';
import { getMetaValue, FT_META } from '../utils/ft-metadata.js';
import { isAllowedHostname } from '../utils/url.js';
import {
  extractVersionFromBundleId,
  stripCurrentSuffix,
  stripVersionSuffix,
} from '../utils/bundle.js';

// ─── Types ──────────────────────────────────────────────────────

export interface ResolvedTopic {
  mapId: string;
  contentId: string;
  locale: LocaleId;
}

export interface TopicResolverInput {
  url?: string;
  mapId?: string;
  contentId?: string;
  /** Optional locale override — takes precedence over locale extracted from URL */
  locale?: string | undefined;
}

/**
 * A learn.jamf.com url that names no topic this resolver can find: the maps
 * list has no map for its publication, or for that publication in its
 * version ("Cannot resolve bundleId", "Cannot resolve product"), or that
 * map's topic index has no key for its page ("Topic not found").
 *
 * A JamfDocsError (`NOT_FOUND`) with the message it always had, in its own
 * class so that `jamf_docs_get_article` can advise on it: until 2026-09-28
 * these failures got no advice, while a 404 of the article's own request got
 * "The article may have been moved or deleted".
 *
 * Neither kind says the page is gone, only that it is not in what this
 * resolver reads. The maps list is a copy kept for the registry's TTL
 * (`CACHE_TTL_PRODUCTS`, 7 days by default, on Node), or what an embedder's
 * MapsProvider gives, and it can be empty: a publication Jamf has published
 * since, or one a MapsProvider leaves out, is not in it. A map's topic index
 * is kept for this resolver's TTL (`CACHE_TTL_ARTICLE`, a day, on Node) and
 * holds only the keys `readOrBuildIndex` makes. A `language` naming another
 * locale looks the page up in that locale's map, where Jamf can publish it
 * at another address. And live on 2026-09-28, with the index keyed by
 * `legacy_topicname` and by title alone, the urls of 26 of the 794 entries
 * in `jamf_docs_get_toc`'s Jamf Pro contents and 91 of the 697 in Technical
 * Articles' answered "Topic not found", `…/Configuring-the-Branding-Settings`
 * among them. Each of those entries has a `contentId`, and by the pair the
 * Branding page read whole that day. So both kinds get the same advice,
 * which names the pair.
 */
export class TopicNotFoundError extends JamfDocsError {
  constructor(message: string) {
    super(message, JamfDocsErrorCode.NOT_FOUND);
  }
}

// ─── URL Parsers ────────────────────────────────────────────────

interface ParsedLegacyUrl {
  type: 'legacy';
  /**
   * The locale the url names, or undefined for one that names none, which
   * Jamf's legacy addresses do not. Not DEFAULT_LOCALE in their place: a url
   * that names no locale asks for no language, and what reads this reads it
   * to say which language was asked for (article-service's `languageNote`,
   * `labelUrl` and `articleUrlNamesTopic`) or which locale's copy of a topic
   * a result is (`addressOf` in search-result-versions). Only
   * {@link TopicResolver.resolveLegacy} needs a locale to look a page up in,
   * and it is the one the site itself serves such a url from, en-US.
   */
  locale: string | undefined;
  bundleId: string;
  pageSlug: string;
}

interface ParsedPrettyUrl {
  type: 'pretty';
  locale: string;
  productSlug: string;
  topicSlug: string;
}

type ParsedUrl = ParsedLegacyUrl | ParsedPrettyUrl;

/**
 * The page of a reader address as Jamf spells it: `segment` with its
 * percent-escapes decoded, or as it is when they do not decode.
 *
 * Jamf publishes some pages at an address that is not ASCII, and spells it
 * raw: the Jamf School topic "Jamf School から管理者データを削除する" is at
 * `/r/ja-JP/jamf-school-documentation/Jamf-School-から管理者テータを削除する`,
 * in its `readerUrl` and in the TOC alike, and no `readerUrl` of the six
 * publications measured holds a percent-escape (2026-09-28). `new URL`
 * percent-encodes a pathname, so until 2026-09-28 the url
 * `jamf_docs_get_toc` lists for that page was looked up as
 * `Jamf-School-%E3%81%8B…` and matched nothing. A browser copies it encoded
 * as well. Both spellings now read the same.
 */
function decodePage(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/**
 * Parse a legacy bundle URL:
 * /en-US/bundle/jamf-pro-documentation-current/page/MDM_Profile_Settings.html
 *
 * The locale is optional, because Jamf's own legacy address for a topic has
 * none. `/bundle/technical-articles/page/Setting_Up_a_File_Share_Distribution_Point.html`
 * is the `legacy_url` metadata of that Technical Articles topic, and live on
 * 2026-12-07 it answered 302 to `/access?legacy_url=…` and then 303 to
 * `/r/ZlB_0jgM2084m7JxZgV1KQ/RJZVOK4_1DeUViUi~xjeFQ`, whose map is the en-US
 * "Technical Articles" — the locale `resolveLegacy` gives it. Jamf writes the
 * shape into the content it serves, too: the related-links nav of the live
 * Computer Configuration Profiles topic links a technical-articles page that
 * way, so this server prints such urls in `relatedArticles` and in the
 * related links of a formatted article. Until 2026-12-07 it could not then
 * open one: every one came back "Unrecognized URL format", the url the
 * `jamf_docs_get_article` Examples name being the only legacy spelling it
 * read (measured by the eval case file-share-distribution-point).
 *
 * A trailing `/` is allowed as `.html` is, neither being part of the page
 * name. The live site serves neither variant — `…/page/{page}` and
 * `…/page/{page}.html/` each answered 200 with the reader shell and no
 * redirect that day, where `…/page/{page}.html` redirects — so this is
 * tolerance for what a caller hands over, not a Jamf address. `.html` has
 * been optional since this parser was written; the slash joins it rather
 * than leaving one spelling of one page working and the other not.
 */
function parseLegacyUrl(pathname: string): ParsedLegacyUrl | null {
  const match = /^(?:\/([a-z]{2}-[A-Z]{2}))?\/bundle\/([^/]+)\/page\/([^/?#]+?)(?:\.html)?\/?$/
    .exec(pathname);
  if (match === null) {return null;}
  const locale = match[1];
  const bundleId = match[2];
  const pageSlug = match[3];
  if (bundleId === undefined || bundleId === '') {return null;}
  if (pageSlug === undefined || pageSlug === '') {return null;}
  return {
    type: 'legacy',
    locale,
    bundleId,
    pageSlug,
  };
}

/**
 * Parse a FT prettyUrl:
 * /r/en-US/jamf-pro-documentation/MDM_Profile_Settings
 *
 * The page is the rest of the path, `/` and all. Jamf publishes "And/Or
 * Groupings", which the Jamf Pro TOC lists four times, at
 * `/r/en-US/jamf-pro-documentation-current/And/Or-Groupings` (2026-09-28),
 * and until that day its url was not recognised as a Fluid Topics url at all.
 */
function parsePrettyUrl(pathname: string): ParsedPrettyUrl | null {
  const match = /^\/r\/([a-z]{2}-[A-Z]{2})\/([^/]+)\/([^?#]+)$/.exec(pathname);
  if (match === null) {return null;}
  const locale = match[1];
  const productSlug = match[2];
  const topicSlug = match[3];
  if (locale === undefined || locale === '') {return null;}
  if (productSlug === undefined || productSlug === '') {return null;}
  if (topicSlug === undefined || topicSlug === '') {return null;}
  return {
    type: 'pretty',
    locale,
    productSlug,
    topicSlug: decodePage(topicSlug),
  };
}

export function parseUrl(url: string): ParsedUrl | null {
  try {
    const parsed = new URL(url);
    return parseLegacyUrl(parsed.pathname) ?? parsePrettyUrl(parsed.pathname);
  } catch {
    // Try as pathname only
    return parseLegacyUrl(url) ?? parsePrettyUrl(url);
  }
}

// ─── Topic Index (slug → contentId) ────────────────────────────

const DEFAULT_TOPICS_CACHE_TTL = 24 * 60 * 60 * 1000;

/** What a map's topics are looked up by: built by {@link readOrBuildIndex}. */
interface TopicIndex {
  /** A url's page → the contentId of the topic it names. */
  pages: Map<string, string>;
  /**
   * contentId → the topic's {@link topicSourceKey}, for each topic that has
   * one: what finds a topic's edition in another locale's map.
   */
  sources: Map<string, string>;
}

/** A {@link TopicIndex} as the cache holds it: entries, not Maps. */
interface CachedTopicIndex {
  pages: [string, string][];
  sources: [string, string][];
}

/**
 * What one topic's editions in every locale share: its `dita:topicPath`, the
 * DITA file it is built from, with the locale prefix Jamf gives a
 * translation's file taken off. '' for a topic with none.
 *
 * Jamf names a translation's source after the en-US one with the locale in
 * front of the file name. "Configuring the Branding Settings" is built from
 * `JamfPro/Documentation/Topics/t_Configuring_the_Branding_Settings.dita`,
 * and its ja-JP edition, ブランディング設定の構成, from
 * `JamfPro/Documentation/Topics/ja-jp_t_Configuring_the_Branding_Settings.dita`.
 * Live on 2026-12-15, every topic of Jamf Pro Documentation 11.34.0 in en-US,
 * ja-JP, de-DE, fr-FR, es-ES and zh-TW (796 each) and of Jamf Connect in
 * en-US, ja-JP and zh-TW (251 each) carried one; every translated one began
 * with its own locale so spelled, and no en-US one with any; and each en-US
 * topic's key named exactly one topic in each other locale's map, but for
 * Jamf Connect's "Getting Started", a heading with no `dita:topicPath`.
 *
 * Neither of the other keys shared across locales would do. `dita:id` repeats
 * within a map (both "Configuring the Branding Settings" topics carry
 * `ID-0001164f`), and `topic_id` and `legacy_topicname` are absent from just
 * the topics this is needed for.
 */
export function topicSourceKey(topicPath: string): string {
  if (topicPath === '') {
    return '';
  }
  const file = topicPath.lastIndexOf('/') + 1;
  return topicPath.slice(0, file) + topicPath.slice(file).replace(/^[a-z]{2}-[a-z]{2}_/, '');
}

interface BuildIndexOptions {
  mapId: string;
  cache: CacheProvider;
  key: CacheKey;
  fetchTopicsFn: typeof fetchMapTopics;
  cacheTtl: number;
  http: HttpClient;
}

/**
 * The page of a topic's `readerUrl`, read as a url's page is, so that the two
 * cannot disagree: `Configuring-the-Branding-Settings` for
 * `/r/en-US/jamf-pro-documentation-current/Configuring-the-Branding-Settings`.
 * '' for a topic Fluid Topics sent without one.
 */
function readerPage(readerUrl: unknown): string {
  if (typeof readerUrl !== 'string') {
    return '';
  }
  const parsed = parseUrl(readerUrl);
  return parsed?.type === 'pretty' ? parsed.topicSlug : '';
}

/**
 * The cached index, or one built from the map's topics, fetched and stored:
 * the load `TopicResolver.getTopicIndex` shares between calls.
 *
 * A page is looked up by three keys, each one only where no stronger one
 * names that page:
 *
 *  1. `legacy_topicname`, the page of the topic's legacy url,
 *     `/bundle/{bundle}/page/{legacy_topicname}.html`.
 *  2. The page of the topic's `readerUrl`, its address on the site. A TOC
 *     entry's `prettyUrl` is that address, and a search result's
 *     `ft:prettyUrl` is too, without the `/r/`: the `/topics` list is the TOC
 *     flattened, entry for entry, in the 2,742 TOC entries of Jamf Pro, Jamf
 *     Connect, Jamf School, Jamf Protect and Technical Articles in en-US and
 *     the 428 of Jamf School in ja-JP (2026-09-28).
 *  3. The topic's title with each run of spaces made `_`.
 *
 * Until 2026-09-28 the index held only 1 and 3, and a topic Jamf publishes
 * without a `legacy_topicname`, at an address that is not its title so
 * spelled, could not be opened by its url: `jamf_docs_get_article` answered
 * "Topic not found: Configuring-the-Branding-Settings in
 * jamf-pro-documentation-current" for a url `jamf_docs_get_toc` lists. Live,
 * 49 of the 2,579 urls those five en-US TOCs list could not be opened, and 1
 * of the 427 of Jamf School in ja-JP (test/unit/tools/get-article-toc-urls.test.ts).
 * The address is read as Jamf spells it, not derived: Jamf Connect publishes
 * one "General Requirements" at `General_Requirements` and another at
 * `General-Requirements`, and the Jamf School page in {@link decodePage} is at
 * テータ where its title reads データ.
 *
 * A `legacy_topicname` comes first, so a key one gave names the topic it
 * named before. Jamf publishes some topics at one shared address, and a url
 * cannot say which of them it means (the `mapId` + `contentId` pair can):
 * Jamf Connect's two topics at `Troubleshooting` are one with that
 * `legacy_topicname` and one with none, and the url still opens the first.
 *
 * An address comes before a title, so it can displace a title key, and that
 * is what the urls a TOC lists need. The first of five Technical Articles
 * topics titled 追加情報 in ja-JP is published at `Additional_Information`,
 * and the fifth at `追加情報`; were titles first, the url of that address
 * would open the first, which the TOC does not list there. Measured on the
 * topics served on 2026-09-28: of the 4,278 keys the indexes of seven
 * publications held until then, the six above among them, no title key was
 * displaced; in Jamf Connect and Technical Articles in ja-JP and zh-TW, 9
 * were, 追加情報 among them, none of them ASCII. No url reached those 9
 * before, as a url's page was looked up percent-encoded.
 *
 * Where several topics share one key of a kind, a legacy name names the last
 * of them in the list and a title the first, as before, and an address the
 * last, as a legacy name does.
 */
async function readOrBuildIndex(
  options: BuildIndexOptions,
): Promise<TopicIndex> {
  const { mapId, cache, key, fetchTopicsFn, cacheTtl, http } = options;
  const cached = await cache.get<CachedTopicIndex>(key);
  if (cached !== null) {
    return { pages: new Map(cached.pages), sources: new Map(cached.sources) };
  }

  const topics = await fetchTopicsFn(http, mapId);
  const byLegacyName = new Map<string, string>();
  const byAddress = new Map<string, string>();
  const byTitle = new Map<string, string>();
  const sources = new Map<string, string>();

  for (const topic of topics) {
    const source = topicSourceKey(getMetaValue(topic.metadata, FT_META.TOPIC_PATH));
    if (source !== '') {
      sources.set(topic.id, source);
    }

    const legacyName = getMetaValue(topic.metadata, FT_META.LEGACY_TOPICNAME);
    if (legacyName !== '') {
      byLegacyName.set(legacyName, topic.id);
    }

    const address = readerPage(topic.readerUrl);
    if (address !== '') {
      byAddress.set(address, topic.id);
    }

    // A topic Fluid Topics sent without a title simply has no title key — it
    // is still reachable by the keys above. Reading through blindly would
    // throw and lose the entire index for that map, taking every other topic
    // in it down with the one bad entry.
    if (topic.title !== undefined) {
      const titleKey = topic.title.replace(/\s+/g, '_');
      if (!byTitle.has(titleKey)) {
        byTitle.set(titleKey, topic.id);
      }
    }
  }

  // Of two entries for one key, the later one's value is kept.
  const pages = new Map([...byTitle, ...byAddress, ...byLegacyName]);
  const stored: CachedTopicIndex = { pages: [...pages], sources: [...sources] };
  await cache.set(key, stored, cacheTtl);
  return { pages, sources };
}

// ─── Resolver ───────────────────────────────────────────────────

export class TopicResolver {
  private readonly fetchMapTopicsFn: typeof fetchMapTopics;
  private readonly cacheTtl: number;
  private readonly cache: CacheProvider;

  private readonly http: HttpClient;

  constructor(
    private readonly registry: MapsRegistry,
    cache: CacheProvider,
    fetchMapTopicsFn?: typeof fetchMapTopics,
    cacheTtl?: number,
    http?: HttpClient,
  ) {
    // As the registry does: built before any server, so guarded here too.
    this.cache = guardCache(cache);
    this.http = http ?? createHttpClient(createDefaultConfig().request);
    this.fetchMapTopicsFn = fetchMapTopicsFn ?? fetchMapTopics;
    this.cacheTtl = cacheTtl ?? DEFAULT_TOPICS_CACHE_TTL;
  }

  /**
   * A map's topic index, which a page URL is resolved with: one request for
   * the map's topics however many calls want them at once (load-once.ts), as
   * `batch_get_articles` does for up to five URLs in one map.
   *
   * Until 2026-09-28 this read the cache first and looked for a load in
   * flight second, in a map this resolver kept for itself (#78), and the load
   * did not read the cache again. With a cache that answers late, a call
   * could read the index before the first call stored it, look for that
   * call's load after it had cleared, and request the topics again: measured
   * offline, with the index's reads answering 50 ms late and the topics
   * taking 100 ms, twenty `jamf_docs_get_article` calls 10 ms apart requested
   * them twice (test/unit/tools/cache-answering-late.test.ts). Live, Jamf Pro
   * Documentation's topics weighed 2.16 MB and took 2.2 s (2026-09-28).
   */
  private async getTopicIndex(mapId: string): Promise<TopicIndex> {
    const key = cacheKey('ft-topic-index-v3', { mapId });
    return await loadOnce(this.cache, key, async () => await readOrBuildIndex({
      mapId,
      cache: this.cache,
      key,
      fetchTopicsFn: this.fetchMapTopicsFn,
      cacheTtl: this.cacheTtl,
      http: this.http,
    }));
  }

  /**
   * Resolve input to {mapId, contentId, locale}.
   *
   * Accepts:
   * - Direct IDs: {mapId, contentId} — passthrough, zero cost
   * - URL string: legacy bundle URL or FT prettyUrl
   * - Combined: {url, mapId?, contentId?} — IDs preferred if present
   */
  async resolve(input: TopicResolverInput): Promise<ResolvedTopic> {
    // Direct IDs — zero cost passthrough
    if (
      input.mapId !== undefined && input.mapId !== '' &&
      input.contentId !== undefined && input.contentId !== ''
    ) {
      const locale = input.locale !== undefined && input.locale !== ''
        ? toValidLocale(input.locale)
        : DEFAULT_LOCALE;
      return {
        mapId: input.mapId,
        contentId: input.contentId,
        locale,
      };
    }

    if (input.url === undefined || input.url === '') {
      throw new JamfDocsError(
        'Either url or both mapId and contentId must be provided',
        JamfDocsErrorCode.INVALID_URL
      );
    }

    const parsed = parseUrl(input.url);
    if (parsed === null) {
      throw new JamfDocsError(
        `Unrecognized URL format: ${input.url}`,
        JamfDocsErrorCode.INVALID_URL,
        input.url
      );
    }

    const localeOverride = input.locale !== undefined && input.locale !== ''
      ? toValidLocale(input.locale)
      : undefined;

    try {
      return await this.resolveIn(parsed, localeOverride);
    } catch (error) {
      // A url that names no locale is looked up in the DEFAULT_LOCALE map,
      // which is where learn.jamf.com serves one from (see
      // {@link parseLegacyUrl}).
      const urlLocale = parsed.locale !== undefined ? toValidLocale(parsed.locale) : DEFAULT_LOCALE;
      if (!(error instanceof TopicNotFoundError) || localeOverride === undefined || localeOverride === urlLocale) {
        throw error;
      }
      return await this.resolveEdition(parsed, localeOverride, error);
    }
  }

  /** The topic `parsed` names, looked up in `locale`'s map, or in its own locale's. */
  private async resolveIn(parsed: ParsedUrl, locale?: LocaleId): Promise<ResolvedTopic> {
    return parsed.type === 'legacy'
      ? await this.resolveLegacy(parsed, locale)
      : await this.resolvePretty(parsed, locale);
  }

  /**
   * The `locale` edition of the topic a url names in its own locale, for a
   * `language` whose map has no page by the url's name; or, when Jamf
   * publishes no such edition, the url's own topic, which the article's note
   * then says is not in `locale` (article-service.ts `languageNote`).
   *
   * Looking the url's page up in the other locale's map finds the topic
   * whenever Jamf publishes it there under the same page name: a
   * `legacy_topicname`, which every locale's edition of a topic shares, or an
   * address or title spelled alike. A topic Jamf publishes without a
   * `legacy_topicname` has a localized address and title in each locale, and
   * so was not found at all. Live on 2026-12-15, `jamf_docs_get_article` with
   * `url: …/r/en-US/jamf-pro-documentation-current/Configuring-the-Branding-Settings`
   * and `language: "ja-JP"` answered "Topic not found:
   * Configuring-the-Branding-Settings in jamf-pro-documentation-current",
   * for a page whose ja-JP edition is ブランディング設定の構成 at
   * `/r/ja-JP/jamf-pro-documentation-11.34.0/フランティンク設定の構成`. Of the
   * 796 topics of Jamf Pro Documentation 11.34.0, the urls of 30 (12 pages)
   * failed so in each of ja-JP, de-DE, fr-FR, es-ES and zh-TW; of Jamf
   * Connect's 251, 5 (3 pages) in ja-JP and zh-TW. The reverse failed alike:
   * the ja-JP url `…/購入カテコリ` with `language: "en-US"`. The MCP App asks
   * this way for every result in another language than its host's: the url
   * and the host's language.
   *
   * So the url is resolved in its own locale, and that topic's edition is
   * found in `locale`'s map by {@link topicSourceKey}: all 30 Jamf Pro topics
   * in each locale, and 4 of Jamf Connect's 5 (the fifth, "Getting Started",
   * is a heading with no source, and is served in en-US with the note).
   * A url that names no topic in its own locale either still fails with
   * `notFound`, the error the `locale` lookup threw.
   */
  private async resolveEdition(
    parsed: ParsedUrl,
    locale: LocaleId,
    notFound: TopicNotFoundError,
  ): Promise<ResolvedTopic> {
    let own: ResolvedTopic;
    try {
      own = await this.resolveIn(parsed);
    } catch (error) {
      throw error instanceof TopicNotFoundError ? notFound : error;
    }

    const mapId = parsed.type === 'legacy'
      ? await this.registry.resolveFromBundleId(parsed.bundleId, locale)
      : await this.prettyMapId(parsed, locale);
    if (mapId === null || mapId === own.mapId) {
      return own;
    }

    const [ownIndex, index] = await Promise.all([this.getTopicIndex(own.mapId), this.getTopicIndex(mapId)]);
    const source = ownIndex.sources.get(own.contentId);
    if (source === undefined) {
      return own;
    }
    const editions = [...index.sources].filter(([, key]) => key === source);
    const edition = editions.length === 1 ? editions[0] : undefined;
    return edition !== undefined ? { mapId, contentId: edition[0], locale } : own;
  }

  private async resolveLegacy(
    parsed: ParsedLegacyUrl,
    localeOverride?: LocaleId,
  ): Promise<ResolvedTopic> {
    // A url that names no locale is looked up in the DEFAULT_LOCALE map, which
    // is where learn.jamf.com serves one from (see {@link parseLegacyUrl}).
    const locale = localeOverride
      ?? (parsed.locale !== undefined ? toValidLocale(parsed.locale) : DEFAULT_LOCALE);

    const mapId = await this.registry.resolveFromBundleId(parsed.bundleId, locale);
    if (mapId === null) {
      throw new TopicNotFoundError(`Cannot resolve bundleId: ${parsed.bundleId}`);
    }

    const index = await this.getTopicIndex(mapId);
    const contentId = index.pages.get(parsed.pageSlug);
    if (contentId === undefined) {
      throw new TopicNotFoundError(`Topic not found: ${parsed.pageSlug} in bundle ${parsed.bundleId}`);
    }

    return { mapId, contentId, locale };
  }

  private async resolvePretty(
    parsed: ParsedPrettyUrl,
    localeOverride?: LocaleId,
  ): Promise<ResolvedTopic> {
    const locale = localeOverride ?? toValidLocale(parsed.locale);
    const mapId = await this.prettyMapId(parsed, locale);
    if (mapId === null) {
      throw new TopicNotFoundError(`Cannot resolve product: ${parsed.productSlug}`);
    }

    const index = await this.getTopicIndex(mapId);
    const contentId = index.pages.get(parsed.topicSlug);
    if (contentId === undefined) {
      throw new TopicNotFoundError(`Topic not found: ${parsed.topicSlug} in ${parsed.productSlug}`);
    }

    return { mapId, contentId, locale };
  }

  /** The map of the publication a reader address names, in `locale`. */
  private async prettyMapId(parsed: ParsedPrettyUrl, locale: LocaleId): Promise<string | null> {
    // The slug in a pretty URL is a bundle id, not a bare stem — `toc-service`
    // builds these from Fluid Topics' own `node.prettyUrl`, so a versioned TOC
    // hands back `/r/en-US/jamf-pro-documentation-11.15.0/<Slug>`. Passing that
    // straight to `resolveMapId` only ever stripped `-current`, and
    // `bundleStem` is version-stripped, so the version stayed glued to the stem
    // and matched nothing: every versioned pretty URL threw, while the legacy
    // `/bundle/{bundleId}/page/{slug}.html` spelling of the same page resolved.
    // Split the version off and forward it, exactly as `resolveFromBundleId`
    // does for the legacy shape.
    //
    // Two things this deliberately does not do:
    //  - rewrite the slug to `-current`. A version with no map of its own is an
    //    error, not an invitation to serve current content under the requested
    //    version's name.
    //  - delegate to `resolveFromBundleId`. Its first branch matches a map by
    //    raw `bundle` metadata, and `{stem}-current` is not exclusive to the
    //    current map: every jamf-pro-release-notes map carries
    //    `jamf-pro-release-notes-current` in its bundle values, so that branch
    //    answers a `-current` slug with whatever map the API listed first
    //    (measured: 11.30.2, while `latestVersion=yes` is 11.30.0).
    //    `resolveMapId` picks by the `latestVersion` flag instead.
    const strippedSlug = stripCurrentSuffix(parsed.productSlug);
    const version = extractVersionFromBundleId(strippedSlug);
    return await this.registry.resolveMapId(
      version !== null ? stripVersionSuffix(strippedSlug) : strippedSlug,
      version ?? undefined,
      locale,
    );
  }
}

// ─── Display URL ────────────────────────────────────────────────

/**
 * Build a full display URL from a FT prettyUrl path.
 * Validates that absolute URLs point to known Jamf hostnames.
 */
export function buildDisplayUrl(prettyUrl: string): string {
  if (isAllowedHostname(prettyUrl)) {
    return prettyUrl;
  }
  return `${DOCS_BASE_URL}${prettyUrl.startsWith('/') ? '' : '/'}${prettyUrl}`;
}

/**
 * Build a display URL from a topic's `ft:prettyUrl` metadata value.
 *
 * Fluid Topics writes that value without the reader route —
 * `en-US/jamf-pro-documentation-current/Policies` — while the map TOC's
 * `prettyUrl` for the same topic is `/r/en-US/jamf-pro-documentation-current/Policies`.
 * Shared by search results and articles, so an article fetched by the
 * `mapId` + `contentId` a search result carries is labelled with that
 * result's url.
 */
export function buildDisplayUrlFromPrettyUrlMeta(value: string): string {
  return buildDisplayUrl(value.startsWith('/') ? value : `/r/${value}`);
}
