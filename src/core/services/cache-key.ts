/**
 * Cache key derivation.
 *
 * Every cached value in this server shares one `CacheProvider` instance (one
 * `FileCache` per process — see src/index.ts), so a key is only useful if it
 * satisfies two properties, and this module exists to make both of them the
 * compiler's job rather than the caller's.
 *
 * **Injective** — different data must never collide onto one key. `CacheKey`
 * is a branded string that only {@link cacheKey} can mint, and the payload is
 * canonical JSON, so no value can forge a neighbouring key by embedding a
 * delimiter. The hole this closes was real: `ft-search:{locale}:{query}:{k}={v}`
 * with nothing escaped let `{version: '11.5|zoominmetadata=product-pro'}`
 * produce the same key as `{product: 'jamf-pro', version: '11.5'}`.
 *
 * **Total** — everything the value depends on must be *in* the key.
 * {@link CacheKeySpaces} does NOT discover what a value depends on; nothing
 * can. What it does is make the answer explicit and then hold every call site
 * to it: once a namespace declares its parts, omitting one is a compile error
 * and misspelling one is a compile error. Deciding what belongs on that list
 * is still a human judgement, and getting it wrong is still a bug the compiler
 * cannot see — as it did not see glossary entries keyed on `{ locale }` while
 * the content was fetched per `mapId`, so two maps' glossaries in the same
 * locale overwrote each other. Reading the fetch is what found that; the types
 * are what stop it drifting back.
 *
 * Note what is deliberately NOT here: hashing, truncation, or any other
 * accommodation of a backend's key limits. Those are properties of the store,
 * not of the identity of the data, and the store is already injected —
 * `FileCache` sha256s whatever it is handed (src/platforms/node/cache.ts), and
 * a Workers KV implementation would do the same for its own 512-byte ceiling.
 * Keys here stay readable, which is what makes a cache directory debuggable.
 */

import type { LocaleId } from '../constants/index.js';

declare const CACHE_KEY_BRAND: unique symbol;

/** A key produced by {@link cacheKey}. Not constructible by concatenation. */
export type CacheKey = string & { readonly [CACHE_KEY_BRAND]: true };

type CacheKeyScalar = string | number | boolean | null;

/**
 * Key material: scalars and nested arrays only.
 *
 * Nested *objects* are deliberately excluded. Their property order is caller
 * controlled and `JSON.stringify` preserves it, so `{a:1,b:2}` and `{b:2,a:1}`
 * would key one value twice. Arrays are ordered data and serialize as given —
 * a caller holding an unordered collection sorts it first (see
 * `buildSearchCacheKey`), because sorting *here* would map `['a','b']` and
 * `['b','a']` onto one key and destroy the injectivity this exists for.
 */
export type CacheKeyValue = CacheKeyScalar | readonly CacheKeyValue[];

/**
 * `[filterKey, sortedValues]` pairs, the list itself sorted.
 *
 * A tuple rather than an object because {@link CacheKeyValue} excludes nested
 * objects; canonicalising into this shape is `buildSearchCacheKey`'s job.
 */
export type CanonicalSearchFilters = readonly (readonly [string, readonly string[]])[];

/**
 * Every cache this server keeps, mapped to the parts that identify ONE entry
 * in it. `null` means the cache holds a single entry and takes no parts.
 *
 * Adding a cache means adding a line here and a line to
 * {@link CACHE_NAMESPACE_REGISTRY}; there is no other way to address one. No
 * member may contain `:` — that is what keeps the `namespace:payload` split
 * unambiguous, and it is locked by a unit test.
 */
/* eslint-disable @typescript-eslint/naming-convention --
   These are cache namespaces, not code identifiers: the literal strings that
   prefix keys on disk. They are kebab-case for the same reason the config
   already allows snake_case on typeProperty for API response shapes — the
   format is dictated by what they name, not by TypeScript convention. */
export interface CacheKeySpaces {
  // v2 (#334): the cached results gained `classification`, every value Jamf
  // files a result under, which the `product` filter now reads — and lost
  // `bundleSlug`, the single value it read before. An entry of the old shape
  // has nothing there for the filter to read. Nothing validates a payload on
  // read, so rather than teach the filter a v1 fallback, the namespace moves
  // and no build reads a v1 entry; those expire on their search TTL
  // (CACHE_TTL_SEARCH, 30 minutes by default).
  //
  // v3 (2026-09-28): a cached result's `snippet` is its excerpt's text, each
  // character reference decoded once (`cleanSnippet`). A v2 entry holds it as
  // Fluid Topics sent it, "Devices &gt; Settings", which markdown now writes
  // as `\&gt;`, so it would read "&gt;" where it used to render ">", for as
  // long as CACHE_TTL_SEARCH keeps it: 30 minutes by default, up to 30 days.
  // The shape is unchanged, but nothing tells an encoded snippet from a
  // decoded one on read, so the namespace moves; v2 entries expire on their
  // TTL.
  //
  // v4 (2026-12-15): a cached result's `matchedTopics` are the topics whose
  // keywords its title and excerpt have as words (`matchTopics`), no longer
  // as any run of letters: a v3 entry files a result about Apple Business
  // Manager under `apps`. And a short excerpt that is a whole sentence is
  // its `snippet` (`cleanSnippet`), where a v3 entry holds the title and
  // product. The shape is unchanged, and nothing tells the two on read, so
  // the namespace moves; v3 entries expire on their TTL.
  'ft-search-v4': {
    query: string;
    contentLocale: string | null;
    sortId: string | null;
    perPage: number | null;
    page: number | null;
    filters: CanonicalSearchFilters;
  };
  // `articleUrl` is a determinant, not decoration. Fluid Topics' topic
  // metadata carries no `readerUrl` — the payload is `{contentApiEndpoint, id,
  // metadata, title}` — so `deriveDisplayUrl` always falls through to the
  // caller's URL, and that value is both stored as the article's `url` when
  // the url chose the topic (a pair's fetch is labelled with the topic's own
  // `ft:prettyUrl` instead; see `topicOwnUrl`) and used as the base
  // `parseArticle` resolves internal links against. Fetching
  // by `mapId`+`contentId` passes `''` for it, so without this part the first
  // such call would cache an article whose `url` is empty and serve it to
  // every later caller that asked by URL.
  //
  // v4 (2026-12-16): the cached markdown names each image the page carries
  // inline by a `jamf-docs://image/{sha256}.{ext}` ref, where a v3 entry
  // holds the `(image)` placeholder 6.2.1 wrote. Both are valid markdown and
  // nothing fails on a v3 entry — it shows a reader no images for as long as
  // CACHE_TTL_ARTICLE keeps it, 24 hours by default, with nothing saying why,
  // which is the silent stale answer these moves exist to prevent. The
  // namespace moves and v3 entries expire on their TTL.
  'ft-article-v4': { mapId: string; contentId: string; articleUrl: string };
  // `product` is a ProductId **or** a bundle family stem: `get_toc` addresses
  // both axes and they land in the same cache. The two id spaces overlap on
  // exactly one value — `jamf-app-catalog` is both a product id and its own
  // bundle stem — and there they name the same publication, so sharing the
  // namespace cannot serve one caller another's TOC. Kept as `product` rather
  // than renamed: the field name is part of the key material, so renaming it
  // would orphan every TOC entry on disk to buy nothing.
  //
  // v2 (2026-09-28): the value holds the tree with the `mapId` it was fetched
  // from and that map's `resolvedLocale` (`CachedToc` in toc-service.ts), not
  // the tree alone, which a hit had to name by asking the registry again and
  // could name with a newer map than its entries came from. Nothing validates
  // a payload on read, so the namespace moves and no build reads a v1 entry;
  // those expire on their TTL (CACHE_TTL_ARTICLE, 24 hours by default).
  'ft-toc-v2': { locale: LocaleId; product: string; version: string };
  'ft-tocindex-v3': { mapId: string };
  // v2 (2026-09-28): a map's index holds each topic's own address, the page
  // of its `readerUrl`, which is the page of the url a TOC entry lists it by
  // (`readOrBuildIndex` in topic-resolver.ts). A v1 entry holds none, and for
  // as long as CACHE_TTL_ARTICLE keeps it, 24 hours by default, would go on
  // answering "Topic not found" for the urls only an address names: 49 of
  // the 2,579 five en-US TOCs listed on 2026-09-28. The shape is unchanged,
  // so nothing tells the two apart on read; the namespace moves and v1
  // entries expire on their TTL.
  // v3 (2026-12-15): the value is an object, `{ pages, sources }`, not the
  // pages' entries alone: `sources` is each topic's `topicSourceKey`, which
  // finds its edition in another locale's map for a `language` that names no
  // page by the url's name (`TopicResolver.resolveEdition`). A v2 entry is an
  // array, which this build cannot read; the namespace moves and v2 entries
  // expire on their TTL.
  'ft-topic-index-v3': { mapId: string };
  // `mapId` and nothing else. `fetchGlossaryToc` calls `fetchMapToc(mapId)`
  // and `fetchGlossaryContent` calls `fetchTopicContent(mapId, contentId)`;
  // the `locale` both functions also take never reaches the fetch, and a
  // Fluid Topics mapId is already locale-specific (each language has its own
  // mapId for the same publication), so listing locale here would assert a
  // determinant that is not one. `mapId` was the part actually missing: these
  // were keyed on locale alone, so two maps' glossaries in one locale
  // overwrote each other.
  'glossary-toc': { mapId: string };
  'glossary-content': { mapId: string; contentId: string };
  /**
   * An article from a non-Fluid-Topics source, keyed on the URL it was
   * fetched from.
   *
   * Not folded into `ft-article-v4`: that space is `{mapId, contentId,
   * articleUrl}`, and a static page has neither of the first two. `source`
   * rides along so two sources cannot collide on a path, even though the URL
   * alone already carries the hostname — it keeps the namespace readable on
   * disk, which is the stated reason these keys are not just hashes.
   *
   * v2 (2026-09-28): a support.jamf.com entry holds the page's editions, which
   * `language` picks from, and is labelled with the page's own address. v1
   * entries hold neither, and would have served a support.jamf.com article
   * in the language its url names for 24 hours after an upgrade whatever
   * `language` said. A support.jamf.com collection page is an entry now too.
   *
   * v3 (2026-09-28): a support.jamf.com article's entry holds its related
   * articles, and a page that only redirects, as concepts.jamf.com answers a
   * url with no locale code, is held as where it redirects to
   * (`CachedStaticRedirect`). v2 entries hold no related articles and hold
   * such a page as an article titled "Redirecting...", and would have gone on
   * serving both for 24 hours. v2 was in no release (6.0.13 has v1), so from
   * 6.0.13 this is one move. `jamf_docs_get_toc` stores an entry here too,
   * for a collection page it reads (static-article-cache.ts). The `url` has
   * no fragment since the same day: one with a fragment was an entry of its
   * own, which is not read again, and one without holds what it held.
   *
   * v4 (2026-12-16): the cached markdown names an image the page carries
   * inline by a `jamf-docs://image/{sha256}.{ext}` ref, as `ft-article-v4`
   * does; v3 entries hold the `(image)` placeholder. One move for both, so
   * that the two article caches cannot answer for one upgrade two ways.
   */
  'static-article-v4': { source: string; url: string };
  /** A static source's sitemap, whole. One per source, so no per-locale part. */
  'static-sitemap': { source: string };
  /**
   * A static source's title index for one locale, derived from its sitemap.
   * v2 since #338: v1 entries hold each URL as the sitemap spells it, not as
   * the source serves it, and `cacheTtl.products` (7 days by default) would
   * have kept handing that spelling out after an upgrade. v3 because v1 and
   * v2 entries also hold every non-ASCII slug's title as its percent-escapes
   * (see `titleFromSlug`), all 13 ja and 16 zh-TW support.jamf.com titles,
   * and would go on serving them for the same 7 days. v2 was in no release,
   * so from 6.0.11 this is one move, not two. v4 because v3 entries hold
   * titles cased by `titleFromSlug`'s table as it was until 2026-09-28, when
   * 347 of the 1,638 live ones changed ("Apns Certificate and Jamf Now" is
   * now "APNs Certificate and Jamf Now"), and would go on showing the old
   * casing for the same 7 days. v5 because v4 entries hold every title as
   * its slug gives it, where since 2026-09-28 an entry holds the title the
   * source lists the page by (`loadListedTitles`), all 894 of
   * support.jamf.com's and concepts.jamf.com's in each locale, with the
   * slug's beside it, and v4 entries would go on showing theirs for the same
   * 7 days. v4 was in no release either (6.0.13 has v3), so from 6.0.13 this
   * too is one move, not two.
   */
  'static-search-index-v5': { source: string; locale: string };
  /**
   * The titles one section of a static source lists for its pages on its
   * index page, in one locale (`loadListedTitles`), in the order the page
   * gives them, or why that page could not be read, for a minute.
   */
  'static-section-titles': { source: string; section: string; locale: string };
  /** An Intercom Help Center's top-level collections, per locale. */
  'intercom-collections': { source: string; locale: string };
  /**
   * A listing `intercom-collections` could not be read into, remembered for
   * a minute for a caller that asks (`listIntercomCollections`'
   * `rememberFailure`): the failure's message and code. `list_products` asks,
   * so that with support.jamf.com down each call does not wait again on the
   * five pages it reads only for its rows' `locales`, and so does a search
   * title index, which reads a listing only for its articles' titles.
   */
  'intercom-collections-failure': { source: string; locale: string };
  /**
   * One Intercom collection's article tree, keyed on the page it is read
   * from. That page names the locale, `/ja/collections/12369024-jamf-pro`,
   * and the collection's id does not: Intercom gives a collection one id in
   * every locale it is published in, so Jamf Pro is 12369024 in all six.
   * v2 was keyed on the id, on the reading that a collection is
   * locale-specific, so whichever language asked for a collection first was
   * served to every other one for `cacheTtl.products`: live, ja-JP after
   * en-US got the 384 English entries. v3 so that no build reads those
   * entries again; they expire on their TTL. (v2 since #338: v1 entries hold
   * URLs as Intercom spells them, raw where a slug is not ASCII, rather than
   * as `get_article` reports them.)
   *
   * The URL rather than a `locale` part beside the id, because the URL is
   * what the tree is read from: a key cannot then name one locale while the
   * page it holds is another's. `jamf_docs_get_article` stores an entry here
   * too, for a collection page it reads, under the address the page gives as
   * its own, which is the one its locale's home page lists it by (22 of 22,
   * 2026-09-28).
   */
  'intercom-collection-toc-v3': { source: string; url: string };
  /**
   * learn.jamf.com's maps list, with when it was fetched (`CachedMaps` in
   * maps-registry.ts). v4 since 2026-09-28, when the time was added, and v5
   * since later that day, when each map kept its docType labels and
   * `jamf:contentType`: see the note on the key there.
   */
  'maps-registry-v5': null;
  'metadata-products-v2': null;
  'metadata-topics': null;
  'metadata-product-availability-v2': null;
  /**
   * One image a page carries inline, addressed by the SHA-256 of its own
   * bytes (`inline-images.ts`). The default store, used when no
   * `ImageProvider` is configured.
   *
   * The digest is the whole identity, so this needs no version: an entry can
   * never be stale, and two builds that disagree about everything else still
   * agree which bytes hash to a given digest. `ext` rides along because it is
   * part of the ref the markdown carries and of the address a read asks for,
   * so a key cannot name one media type while the entry it keys is another's.
   */
  'inline-image': { sha: string; ext: string };
}

/* eslint-enable @typescript-eslint/naming-convention */

export type CacheNamespace = keyof CacheKeySpaces;

type CacheKeyMaterial = Readonly<Record<string, CacheKeyValue | undefined>>;

/** The keys of `T` whose value type is not usable as key material. */
type NonMaterialKeys<T> = {
  [K in keyof T]-?: T[K] extends CacheKeyValue | undefined ? never : K;
}[keyof T];

/**
 * Whether a space can be turned into a key.
 *
 * Written as a per-property check rather than `T extends CacheKeyMaterial`,
 * because that form silently rejects a space declared as a named `interface`:
 * TypeScript gives implicit index signatures to type *aliases* and anonymous
 * object types but never to interfaces, so an interface failed the constraint
 * and reported `Type 'true' is not assignable to type 'never'` against the
 * registry — a line that says nothing about the declaration that caused it.
 *
 * `null extends T` rejects a union like `{ mapId: string } | null`. That form
 * satisfied the old constraint (both arms were assignable) but makes
 * `CacheKeyArgs` distribute to `[] | [parts]`, so `cacheKey(ns, null)` type
 * checked and then threw on `Object.keys(null)` at runtime.
 */
type IsKeyMaterial<T> =
  [T] extends [null] ? true
  : null extends T ? never
  : T extends object ? ([NonMaterialKeys<T>] extends [never] ? true : never)
  : never;

/**
 * One entry per namespace. The annotation carries two proofs the compiler
 * checks: the list is complete and typo-free (a missing namespace is TS2741,
 * an unknown one TS2353), and every space is usable as key material — a space
 * holding a `Date`, a function or a nested object maps to `never`, and `true`
 * is not assignable to `never`.
 */
const CACHE_NAMESPACE_REGISTRY: {
  readonly [N in CacheNamespace]: IsKeyMaterial<CacheKeySpaces[N]>;
} = {
  'ft-search-v4': true,
  'ft-article-v4': true,
  'ft-toc-v2': true,
  'ft-tocindex-v3': true,
  'ft-topic-index-v3': true,
  'glossary-toc': true,
  'glossary-content': true,
  'static-article-v4': true,
  'static-sitemap': true,
  'static-search-index-v5': true,
  'static-section-titles': true,
  'intercom-collections': true,
  'intercom-collections-failure': true,
  'intercom-collection-toc-v3': true,
  'maps-registry-v5': true,
  'metadata-products-v2': true,
  'metadata-topics': true,
  'metadata-product-availability-v2': true,
  'inline-image': true,
};

/** Every namespace, at runtime. The only enumerable list of this server's caches. */
export const CACHE_NAMESPACES: readonly CacheNamespace[] =
  Object.keys(CACHE_NAMESPACE_REGISTRY) as CacheNamespace[];

/** No parts for a single-entry cache; the declared parts, required, for any other. */
export type CacheKeyArgs<N extends CacheNamespace> =
  CacheKeySpaces[N] extends null ? [] : [parts: CacheKeySpaces[N]];

/**
 * Drop `undefined` parts and sort by property name, so a part list assembled
 * with the codebase's `...(x !== undefined ? { x } : {})` idiom keys the same
 * as one written out in full.
 */
function canonicalise(parts: CacheKeyMaterial): Record<string, CacheKeyValue> {
  const canonical: Record<string, CacheKeyValue> = {};
  for (const name of Object.keys(parts).sort()) {
    const value = parts[name];
    if (value !== undefined) {
      assertFinite(value, name);
      canonical[name] = value;
    }
  }
  return canonical;
}

/**
 * Reject non-finite numbers, which `JSON.stringify` maps to `null` — so `NaN`,
 * `Infinity` and a genuine `null` would all key the same entry, which is
 * exactly the collision this module exists to prevent. No caller passes one
 * today; this is here so that if one ever does it fails loudly at the call
 * site instead of quietly serving another entry's value.
 */
function assertFinite(value: CacheKeyValue, name: string): void {
  if (typeof value === 'number' && !Number.isFinite(value)) {
    throw new TypeError(
      `Cache key part '${name}' is ${String(value)}; only finite numbers can be part of a key.`
    );
  }
  if (Array.isArray(value)) {
    for (const item of value) { assertFinite(item as CacheKeyValue, name); }
  }
}

/**
 * Derive a cache key from a namespace and the parts {@link CacheKeySpaces}
 * declares for it.
 */
export function cacheKey<N extends CacheNamespace>(
  namespace: N,
  ...args: CacheKeyArgs<N>
): CacheKey {
  // `CacheKeyArgs<N>` does not narrow while `N` is still generic. The registry
  // above is what makes this assertion sound: every space is key material.
  const [parts] = args as readonly [CacheKeyMaterial?];
  const payload = parts === undefined ? '' : `:${JSON.stringify(canonicalise(parts))}`;
  return `${namespace}${payload}` as CacheKey;
}
