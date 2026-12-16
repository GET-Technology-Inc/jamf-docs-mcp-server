/**
 * Images a page carries inline, as a `data:` URI: their addresses, their
 * store, and the reads that resolve one.
 *
 * Fluid Topics inlines an article's screenshots and toolbar icons into the
 * body it serves, as `data:image/png;base64,…`. Scanned live on 2026-12-15,
 * 569 of the 7,198 topics of the latest edition of each of 83 en-US
 * publications held 1,014 of them, 196 MB of base64 in all. Written into the
 * markdown whole, that base64 is charged against `maxTokens` and says nothing
 * to a model: one 894-character icon was half of a 1,804-character article,
 * and one 107 KB screenshot made a page 27,203 tokens. So since 6.2.1 the
 * parser wrote `(image)` in its place and the bytes were dropped on every
 * fetch — which is also why a reader of the MCP App saw no screenshots.
 *
 * Here the bytes are kept instead, each image addressed by the SHA-256 of
 * its own bytes:
 *
 *     ![Gear](jamf-docs://image/<64 hex digits>.png)
 *
 * That URI is a resource of this server (`resources/index.ts`), so a client
 * that can read resources — the MCP App through its host — fetches the image
 * and shows it, while the markdown stays about as long as `(image)` was. The
 * address is the digest and nothing else, so one image inlined on five pages
 * is stored once and the same page fetched twice names it identically.
 *
 * **Only raster images, and only base64.** PNG, JPEG, GIF and WebP are
 * stored; an SVG, an unknown media type, or a `data:` URI that is not base64
 * keeps the `(image)` placeholder 6.2.1 introduced. An SVG is markup, not
 * bytes to hand a host under its image CSP, and a percent-encoded `data:`
 * image does not occur in this corpus: of the 1,014 measured, all were
 * base64, 98.5% PNG and the rest JPEG.
 */

import * as cheerio from 'cheerio';
import type { CacheProvider } from './interfaces/cache.js';
import type { ImageProvider } from './interfaces/providers.js';
import type { Logger } from './interfaces/logger.js';
import type { CacheTtlConfig } from '../config.js';
import type { ServerContext } from '../types/context.js';
import { cacheKey, type CacheKey } from './cache-key.js';

/** The raster formats an inline image is stored and served as. */
export type InlineImageExt = 'png' | 'jpeg' | 'gif' | 'webp';

/**
 * A raster image a page carries inline, addressed by the SHA-256 of its bytes.
 *
 * `base64` rather than a `Uint8Array` because that is the form the image
 * arrives in (a `data:…;base64,` URI), the form `resources/read` returns it
 * in (`blob`), and the only form a JSON-document cache can hold. Nothing
 * decodes it except the digest check.
 */
export interface InlineImage {
  /** The lowercase hex SHA-256 of the image's bytes: all 64 digits. */
  readonly sha: string;
  /** The extension the ref is written with, and the one a read must ask for. */
  readonly ext: InlineImageExt;
  /** The image itself, base64, with no `data:` prefix and no whitespace. */
  readonly base64: string;
}

/** Where an article's inline images are stored, and for how long. */
export interface ImageStore {
  /** The default store, used when `provider` is unset. */
  readonly cache: CacheProvider;
  /** TTL (ms) for an entry in the default store. */
  readonly ttl: number;
  /** A host application's own store, which replaces the cache when present. */
  readonly provider?: ImageProvider | undefined;
  /** Used to report an image that could not be stored or read back. */
  readonly logger?: Logger | undefined;
}

/** An `<img>` the parse holds on to, to rewrite its `src` once it is stored. */
type ImageElement = ReturnType<ReturnType<typeof cheerio.load>>;

/** The scheme and host every inline-image ref is written under. */
export const IMAGE_URI_PREFIX = 'jamf-docs://image/';

/**
 * The largest image stored, in bytes of the image itself.
 *
 * Of the 1,014 measured on 2026-12-15 the median was 1.6 KB, the 90th
 * percentile 146 KB and the largest 299 KB, so this refuses nothing that
 * corpus holds while bounding one cache entry — base64 of 4 MiB is 5.6 MB of
 * JSON — and bounding what one `resources/read` returns. An image over it
 * keeps the `(image)` placeholder, which is what every image got until now.
 */
export const MAX_INLINE_IMAGE_BYTES = 4 * 1024 * 1024;

/** Media type per extension, and the extension per media type the pages use. */
const EXT_MIME: Readonly<Record<InlineImageExt, string>> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
};

/**
 * The extension each media type is stored under. `image/jpg` is not a
 * registered type but pages write it, and it is the same format.
 */
const MIME_EXT = new Map<string, InlineImageExt>([
  ['image/png', 'png'],
  ['image/jpeg', 'jpeg'],
  ['image/jpg', 'jpeg'],
  ['image/gif', 'gif'],
  ['image/webp', 'webp'],
]);

/** The media type an image of this extension is served as. */
export function inlineImageMimeType(ext: InlineImageExt): string {
  return EXT_MIME[ext];
}

/** The ref an image is written as in markdown, and read back by. */
export function inlineImageUri(sha: string, ext: InlineImageExt): string {
  return `${IMAGE_URI_PREFIX}${sha}.${ext}`;
}

/**
 * A `jamf-docs://image/…` URI taken apart, or `null` when it is not one.
 *
 * Strict on both halves: the digest is exactly 64 lowercase hex digits and
 * the extension is one this server serves. Everything a read is answered
 * with is addressed by these two, so a lenient parse here is what would let a
 * caller's string reach the store as a key.
 */
export function parseInlineImageUri(uri: string): { sha: string; ext: InlineImageExt } | null {
  if (!uri.startsWith(IMAGE_URI_PREFIX)) {
    return null;
  }
  // The query, if any, carries only recovery hints (`resources/index.ts`) and
  // is no part of the address.
  const address = uri.slice(IMAGE_URI_PREFIX.length).split(/[?#]/)[0] ?? '';
  const match = /^([0-9a-f]{64})\.([a-z]+)$/.exec(address);
  const sha = match?.[1];
  const ext = match?.[2];
  if (sha === undefined || ext === undefined || !Object.hasOwn(EXT_MIME, ext)) {
    return null;
  }
  return { sha, ext: ext as InlineImageExt };
}

/**
 * The TTL an inline image is kept for: the longest of the configured TTLs.
 *
 * An entry is addressed by the digest of its own bytes, so it cannot go
 * stale — the only reason to expire one at all is to bound a store nothing
 * else prunes. The floor matters more than the ceiling: an article is cached
 * for `cacheTtl.article` and its markdown names these images, so an image
 * that expired first would leave a cached article with refs nothing answers.
 * Taking the longest keeps that true for any configuration, including one
 * that sets `CACHE_TTL_ARTICLE` above every other TTL.
 */
export function inlineImageTtl(cacheTtl: CacheTtlConfig): number {
  return Math.max(cacheTtl.search, cacheTtl.article, cacheTtl.products, cacheTtl.toc);
}

/**
 * Where this context keeps the images an article carries inline: the host
 * application's `imageProvider` when it set one, and `ctx.cache` otherwise.
 *
 * One function so that every path that parses an article — Fluid Topics,
 * concepts.jamf.com and support.jamf.com — reads the store the same way and
 * keeps its images where the resource that serves them looks.
 */
export function imageStoreFor(ctx: ServerContext): ImageStore {
  return {
    cache: ctx.cache,
    ttl: inlineImageTtl(ctx.config.cacheTtl),
    provider: ctx.imageProvider,
    logger: ctx.logger.createLogger('inline-images'),
  };
}

/**
 * Store every raster `data:` image of `html` and return `html` with each
 * one's `src` rewritten to its `jamf-docs://image/…` ref.
 *
 * Only an image that was stored is rewritten. A ref the markdown carries has
 * to be one a read can answer — a dead ref shows a reader nothing and tells
 * them nothing, where the `(image)` placeholder at least names the image — so
 * an image the store refuses, or does not keep, keeps that placeholder and
 * the bytes are dropped as they were before (see {@link putImage}, which
 * reads back what it wrote to the default store). Each failure is logged as a
 * warning.
 *
 * Distinct images are stored once each, however many times a page inlines
 * them: the same toolbar icon repeats inside one article, and two inlined
 * copies of one image have one digest.
 *
 * `html` is returned untouched, and no parser is run, when it holds no
 * `data:` src at all — which is 92% of topics, and every page of every other
 * source. So an article with no inline image is parsed exactly as it was
 * before this existed.
 */
export async function storeInlineImages(store: ImageStore, html: string): Promise<string> {
  if (!/<img\b[^>]*\bsrc\s*=\s*["']?\s*data:/is.test(html)) {
    return html;
  }

  const $ = cheerio.load(html);
  // Each distinct `src`, with the elements that carry it: one digest per
  // image rather than per occurrence. Matched on the attribute's value, as
  // the parser hands it over and as the Turndown rule reads it, rather than
  // with a `data:` attribute selector, so a leading space counts the same way
  // in both places.
  const found = new Map<string, { image: InlineImage; elements: ImageElement[] }>();

  for (const element of $('img[src]').toArray()) {
    const node = $(element);
    const src = (node.attr('src') ?? '').trim();
    if (!/^data:/i.test(src)) {
      continue;
    }
    const seen = found.get(src);
    if (seen !== undefined) {
      seen.elements.push(node);
      continue;
    }
    const image = await readDataUri(src);
    if (image !== null) {
      found.set(src, { image, elements: [node] });
    }
  }

  // Stored by the whole address a ref is written at, not by `src`: two
  // spellings of one image's base64 are one entry and one `put` answers for
  // both, while the same bytes declared under two media types are one digest
  // under two addresses — `(sha, png)` and `(sha, gif)` are two keys, so a
  // `put` under one of them stores nothing under the other.
  const stored = new Map<string, boolean>();
  let rewrote = false;
  for (const { image, elements } of found.values()) {
    const uri = inlineImageUri(image.sha, image.ext);
    let resolvable = stored.get(uri);
    if (resolvable === undefined) {
      resolvable = await putImage(store, image);
      stored.set(uri, resolvable);
    }
    if (resolvable) {
      for (const node of elements) {
        node.attr('src', uri);
      }
      rewrote = true;
    }
  }

  // Serialized only when something changed. A page whose every inline image
  // is an SVG, or whose store refused them all, is handed on exactly as it
  // arrived rather than as this parser would re-spell it.
  return rewrote ? $.html() : html;
}

/**
 * The image `sha`.`ext` names, or `null` when the store does not hold it.
 *
 * Every answer is checked against its own address before it is returned: the
 * digest of the bytes must be `sha`. These entries are content-addressed, so
 * the check is exact and costs one digest on a path that has just read from a
 * cache or a store — and the two failures it rules out are a store that
 * answers one key with another key's value and a provider that answers with
 * something else entirely, neither of which shows as anything but the wrong
 * screenshot.
 */
export async function readInlineImage(
  store: ImageStore,
  sha: string,
  ext: InlineImageExt,
): Promise<InlineImage | null> {
  // `?? null` because a `CacheProvider` may answer a miss with `undefined`
  // (see that interface), and so may a provider written in JavaScript.
  const answer = (store.provider !== undefined
    ? await store.provider.get(sha, ext)
    : await store.cache.get<InlineImage>(imageCacheKey(sha, ext))) ?? null;
  if (answer === null) {
    return null;
  }
  const base64 = typeof answer.base64 === 'string' ? answer.base64 : '';
  const bytes = base64 !== '' && base64Bytes(base64) <= MAX_INLINE_IMAGE_BYTES
    ? decodeBase64(base64)
    : null;
  if (bytes === null || await sha256Hex(bytes) !== sha) {
    store.logger?.warning(
      `The image stored for ${sha}.${ext} is not the image that digest names; serving none.`,
    );
    return null;
  }
  return { sha, ext, base64 };
}

/**
 * Store one image, answering whether a ref to it can now be resolved.
 *
 * **The default store is read back, not taken at its word.** `ctx.cache` is a
 * guarded cache (`cache-guard.ts`): its `set` never throws, by design, so that
 * nothing a cache does can fail a reply — it logs the failure and returns. On
 * that path, which is every server that configures no `imageProvider`, the
 * `catch` below cannot fire, so a write that never landed used to answer
 * `true` and the markdown named an image `resources/read` then could not
 * answer, for a whole article TTL. So the write is confirmed by making the
 * read the ref promises: a store that refused it — a full disk, a quota, an
 * entry over the store's own size ceiling, one it simply did not keep — keeps
 * the `(image)` placeholder instead.
 *
 * A provider is core's own object and is not guarded, so a `put` that throws
 * or rejects is seen here and is the answer. It is not read back as well: a
 * `put` that resolves is a host application saying it stored the image, and a
 * read per image is a round trip to a store core knows nothing about.
 */
async function putImage(store: ImageStore, image: InlineImage): Promise<boolean> {
  try {
    if (store.provider !== undefined) {
      await store.provider.put(image);
      return true;
    }
    await store.cache.set(imageCacheKey(image.sha, image.ext), image, store.ttl);
    if (await readInlineImage(store, image.sha, image.ext) !== null) {
      return true;
    }
    store.logger?.warning(
      `The store did not keep the inline image ${image.sha}.${image.ext}.`
      + ' It is named in the article instead of shown.',
    );
    return false;
  } catch (error) {
    store.logger?.warning(
      `Could not store the inline image ${image.sha}.${image.ext}: ${String(error)}.`
      + ' It is named in the article instead of shown.',
    );
    return false;
  }
}

function imageCacheKey(sha: string, ext: InlineImageExt): CacheKey {
  return cacheKey('inline-image', { sha, ext });
}

/**
 * The image a `data:` URI holds, or `null` when it holds none this server
 * stores: an SVG or another media type, a URI that is not base64, one whose
 * base64 does not decode, or an image over {@link MAX_INLINE_IMAGE_BYTES}.
 */
async function readDataUri(src: string): Promise<InlineImage | null> {
  const match = /^data:([^,;]*)((?:;[^,;]*)*),([\s\S]*)$/i.exec(src);
  if (match === null) {
    return null;
  }
  const ext = MIME_EXT.get((match[1] ?? '').trim().toLowerCase());
  const parameters = (match[2] ?? '').toLowerCase();
  if (ext === undefined || !parameters.split(';').includes('base64')) {
    return null;
  }
  // An attribute's value can be wrapped over lines, and base64 carries no
  // whitespace, so the whitespace is the markup's and not the image's.
  const base64 = (match[3] ?? '').replace(/\s+/g, '');
  if (base64 === '' || base64Bytes(base64) > MAX_INLINE_IMAGE_BYTES) {
    return null;
  }
  const bytes = decodeBase64(base64);
  if (bytes === null) {
    return null;
  }
  return { sha: await sha256Hex(bytes), ext, base64 };
}

/**
 * How many bytes `base64` decodes to, read off its length so that an
 * oversized image is refused before it is decoded.
 */
function base64Bytes(base64: string): number {
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

/** The bytes of `base64`, or `null` when it is not base64. */
function decodeBase64(base64: string): Uint8Array | null {
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index++) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  } catch {
    return null;
  }
}

/**
 * The lowercase hex SHA-256 of `bytes`, through the Web Crypto API rather
 * than `node:crypto`: this core runs wherever its host runs it, and a global
 * `crypto.subtle` is there in Node 24, in a browser and in every serverless
 * JavaScript runtime, where a `node:` import may not resolve at all.
 */
async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
