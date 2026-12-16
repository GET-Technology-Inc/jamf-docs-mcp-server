/**
 * The store behind an inline image: what is kept, under what address, and
 * what happens to an image that is not.
 *
 * The rule every case here turns on is that a ref in the markdown must be one
 * a read can answer. A dead ref shows a reader an empty space and tells them
 * nothing, where the `(image)` placeholder of 6.2.1 at least names the image —
 * so an image that is not stored is not named, and the markdown says what it
 * always said.
 */

import { describe, it, expect, vi } from 'vitest';

import {
  IMAGE_URI_PREFIX,
  MAX_INLINE_IMAGE_BYTES,
  inlineImageMimeType,
  inlineImageTtl,
  inlineImageUri,
  parseInlineImageUri,
  readInlineImage,
  storeInlineImages,
  type ImageStore,
  type InlineImage,
} from '../../../src/core/services/inline-images.js';
import type { ImageProvider } from '../../../src/core/services/interfaces/index.js';
import { htmlToMarkdown, parseArticle } from '../../../src/core/services/content-parser.js';
import { createMockCache, createMockLogger } from '../../helpers/mock-context.js';

/** A 1x1 PNG, as Fluid Topics inlines an icon, and its digest. */
const PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const PNG = `data:image/png;base64,${PNG_BASE64}`;
const PNG_SHA = '497790947d4666760ce38f3c00e852c71fdb66cae849bae8e9ede352719e1581';

/** A second image, so a page can carry two. */
const GIF_BASE64 = 'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const GIF = `data:image/gif;base64,${GIF_BASE64}`;

/** A store over the shared mock cache, with a logger whose warnings are read. */
function memoryStore(overrides: Partial<ImageStore> = {}): ImageStore {
  return { cache: createMockCache(), ttl: 60_000, logger: createMockLogger(), ...overrides };
}

/** The keys written to a store's cache, and the keys read from it. */
function cacheCalls(store: ImageStore): { writes: string[]; reads: string[] } {
  return {
    writes: vi.mocked(store.cache.set).mock.calls.map(call => String(call[0])),
    reads: vi.mocked(store.cache.get).mock.calls.map(call => String(call[0])),
  };
}

/** Everything a store's logger was warned about. */
function warnings(store: ImageStore): string[] {
  return vi.mocked(store.logger?.warning ?? (() => undefined)).mock.calls.map(call => String(call[0]));
}

/** A page with `images` inlined, as the body of a topic. */
function page(...images: string[]): string {
  return `<div class="content-locale-en-US"><p>${
    images.map((src, index) => `Step ${String(index)} <img src="${src}" alt="Icon ${String(index)}">.`).join(' ')
  }</p></div>`;
}

describe('an inline image', () => {
  it('is stored under the digest of its own bytes, and named by it', async () => {
    const store = memoryStore();

    const html = await storeInlineImages(store, page(PNG));

    expect(html).toContain(`${IMAGE_URI_PREFIX}${PNG_SHA}.png`);
    expect(html).not.toContain('base64');
    // The digest is of the image, not of the data: URI or of the base64:
    // `shasum -a 256` of the decoded bytes gives the same 64 digits.
    const stored = await readInlineImage(store, PNG_SHA, 'png');
    expect(stored).toEqual({ sha: PNG_SHA, ext: 'png', base64: PNG_BASE64 });
  });

  it('is written into the markdown as a ref, with its alt text', async () => {
    const html = await storeInlineImages(memoryStore(), page(PNG));

    const { content } = parseArticle(html, 'https://learn.jamf.com/r/en-US/x');

    expect(content).toBe(`Step 0 ![Icon 0](${IMAGE_URI_PREFIX}${PNG_SHA}.png).`);
  });

  it('escapes its alt text as the placeholder did', async () => {
    const html = await storeInlineImages(
      memoryStore(),
      `<p><img src="${PNG}" alt="Sample *dashboard*\n with <widgets>"></p>`,
    );

    expect(htmlToMarkdown(html))
      .toBe(`![Sample \\*dashboard\\* with \\<widgets>](${IMAGE_URI_PREFIX}${PNG_SHA}.png)`);
  });

  it('is stored once however many times one page inlines it', async () => {
    const store = memoryStore();

    const html = await storeInlineImages(store, page(PNG, PNG, ` ${PNG}`, GIF));

    expect(html.match(new RegExp(`${IMAGE_URI_PREFIX}${PNG_SHA}\\.png`, 'g'))).toHaveLength(3);
    expect(cacheCalls(store).writes.filter(key => key.includes(PNG_SHA))).toHaveLength(1);
    expect(cacheCalls(store).writes).toHaveLength(2);
  });

  it('is stored under each media type the page declares it as', async () => {
    // One digest, two addresses: `(sha, png)` and `(sha, gif)` are two keys and
    // two refs. Deduping on the digest alone stored the first and rewrote
    // both, and the second ref then named a key nothing had been written to —
    // dead for the life of the article entry, and dead again after a recovery
    // fetch, which repeats the same skip. Rare (of 1,014 images measured,
    // 98.5% were PNG and the rest JPEG) and silent.
    const store = memoryStore();
    const sameBytes = `data:image/gif;base64,${PNG_BASE64}`;

    const html = await storeInlineImages(store, page(PNG, sameBytes));

    expect(cacheCalls(store).writes).toEqual([
      expect.stringContaining('inline-image'),
      expect.stringContaining('inline-image'),
    ]);
    expect(html).toContain(`${IMAGE_URI_PREFIX}${PNG_SHA}.png`);
    expect(html).toContain(`${IMAGE_URI_PREFIX}${PNG_SHA}.gif`);
    // Both refs answer, and each with the media type its own address names.
    expect(await readInlineImage(store, PNG_SHA, 'png')).toEqual({ sha: PNG_SHA, ext: 'png', base64: PNG_BASE64 });
    expect(await readInlineImage(store, PNG_SHA, 'gif')).toEqual({ sha: PNG_SHA, ext: 'gif', base64: PNG_BASE64 });
  });

  it('is kept for the longest configured TTL, so a cached article outlives none of its images', () => {
    expect(inlineImageTtl({ search: 1, article: 4, products: 3, toc: 2 })).toBe(4);
    expect(inlineImageTtl({ search: 1, article: 2, products: 9, toc: 2 })).toBe(9);
  });
});

describe('an image the store will not take', () => {
  it('keeps the placeholder when the put fails, rather than a ref nothing answers', async () => {
    // Stubs for an async interface, so each awaits an already-resolved promise
    // rather than being a sync function in an async signature's clothing — the
    // reason test/helpers/mock-context.ts gives for its own.
    const full: ImageProvider = {
      get: async () => { await Promise.resolve(); return null; },
      put: async () => { await Promise.resolve(); throw new Error('store is full'); },
    };
    const store = memoryStore({ provider: full });

    const html = await storeInlineImages(store, page(PNG));

    expect(htmlToMarkdown(html)).toBe('Step 0 (image: Icon 0).');
    expect(warnings(store)).toEqual([expect.stringContaining(`${PNG_SHA}.png: Error: store is full`)]);
  });

  it('keeps the placeholder when the default store keeps nothing it was given', async () => {
    // The failure a `try/catch` cannot see: `ctx.cache` is a guarded cache
    // (`cache-guard.ts`) whose `set` never throws, so a write that failed, and
    // one a store silently dropped, both look like a write that worked. The
    // put is therefore confirmed by making the read the ref promises.
    const store = memoryStore();
    vi.mocked(store.cache.get).mockResolvedValue(null);

    const html = await storeInlineImages(store, page(PNG));

    expect(htmlToMarkdown(html)).toBe('Step 0 (image: Icon 0).');
    expect(warnings(store)).toEqual([expect.stringContaining(`did not keep the inline image ${PNG_SHA}.png`)]);
  });

  it('is an SVG, which keeps the placeholder and is handed on byte-identical', async () => {
    const svg = '<p>a <img src="data:image/svg+xml;base64,PHN2Zy8+" alt="Gear"> b</p>';

    expect(await storeInlineImages(memoryStore(), svg)).toBe(svg);
    expect(htmlToMarkdown(svg)).toBe('a (image: Gear) b');
  });

  it('is a data: URI that is not base64, or an unregistered media type', async () => {
    const store = memoryStore();
    const html = '<p><img src="data:image/png,%89PNG" alt="a">'
      + '<img src="data:image/tiff;base64,SUkqAA==" alt="b"></p>';

    expect(await storeInlineImages(store, html)).toBe(html);
    expect(cacheCalls(store).writes).toEqual([]);
  });

  it('is larger than the ceiling', async () => {
    const store = memoryStore();
    // Four base64 characters per three bytes, one character over the ceiling.
    const huge = `data:image/png;base64,${'A'.repeat(Math.ceil((MAX_INLINE_IMAGE_BYTES + 1) * 4 / 3))}`;

    const html = await storeInlineImages(store, `<p><img src="${huge}" alt="Big"></p>`);

    expect(htmlToMarkdown(html)).toBe('(image: Big)');
    expect(cacheCalls(store).writes).toEqual([]);
  });
});

describe('a page with no inline image', () => {
  it('is handed on exactly as it arrived, and nothing is stored', async () => {
    const store = memoryStore();
    const html = '<div class="content-locale-en-US"><p>Click <img src="https://learn.jamf.com/a.png" alt="Gear">'
      + ' and read <a href="/r/en-US/y">Policies</a>.</p><table><tr><td>x</td></tr></table></div>';

    expect(await storeInlineImages(store, html)).toBe(html);
    expect(cacheCalls(store)).toEqual({ writes: [], reads: [] });
  });

  it('parses to the same markdown it did before images were kept', async () => {
    const html = '<p>See <img src="https://learn.jamf.com/x.png" alt="Gear"> there</p>';

    expect(htmlToMarkdown(await storeInlineImages(memoryStore(), html)))
      .toBe('See ![Gear](https://learn.jamf.com/x.png) there');
  });
});

describe('a host application\'s own store', () => {
  it('takes the put and answers the read in the cache\'s place', async () => {
    const kept = new Map<string, InlineImage>();
    const provider: ImageProvider = {
      get: async (sha, ext) => { await Promise.resolve(); return kept.get(`${sha}.${ext}`) ?? null; },
      put: async (image) => { await Promise.resolve(); kept.set(`${image.sha}.${image.ext}`, image); },
    };
    const store = memoryStore({ provider });

    await storeInlineImages(store, page(PNG));

    expect([...kept.keys()]).toEqual([`${PNG_SHA}.png`]);
    expect(cacheCalls(store).writes).toEqual([]);
    expect(await readInlineImage(store, PNG_SHA, 'png')).toEqual({ sha: PNG_SHA, ext: 'png', base64: PNG_BASE64 });
    expect(cacheCalls(store).reads).toEqual([]);
  });

  it('is not believed when it answers one address with another image', async () => {
    const muddled: ImageProvider = {
      get: async (sha) => { await Promise.resolve(); return { sha, ext: 'png', base64: GIF_BASE64 }; },
      put: async () => { await Promise.resolve(); },
    };
    const store = memoryStore({ provider: muddled });

    expect(await readInlineImage(store, PNG_SHA, 'png')).toBeNull();
    expect(warnings(store)).toEqual([expect.stringContaining('is not the image that digest names')]);
  });

  it('is asked for nothing when a read is for an image it never held', async () => {
    const empty: ImageProvider = {
      get: async () => { await Promise.resolve(); return null; },
      put: async () => { await Promise.resolve(); },
    };
    const store = memoryStore({ provider: empty });

    expect(await readInlineImage(store, PNG_SHA, 'png')).toBeNull();
  });
});

describe('an image ref', () => {
  it('is read apart strictly, and a query is no part of the address', () => {
    expect(parseInlineImageUri(inlineImageUri(PNG_SHA, 'png'))).toEqual({ sha: PNG_SHA, ext: 'png' });
    expect(parseInlineImageUri(`${IMAGE_URI_PREFIX}${PNG_SHA}.png?mapId=A&contentId=B`))
      .toEqual({ sha: PNG_SHA, ext: 'png' });
  });

  it('is nothing of this server when either half is not one it writes', () => {
    for (const uri of [
      `${IMAGE_URI_PREFIX}${PNG_SHA.toUpperCase()}.png`,
      `${IMAGE_URI_PREFIX}${PNG_SHA.slice(0, 63)}.png`,
      `${IMAGE_URI_PREFIX}${PNG_SHA}.svg`,
      `${IMAGE_URI_PREFIX}../${PNG_SHA}.png`,
      `${IMAGE_URI_PREFIX}${PNG_SHA}`,
      `https://learn.jamf.com/image/${PNG_SHA}.png`,
    ]) {
      expect({ uri, parsed: parseInlineImageUri(uri) }).toEqual({ uri, parsed: null });
    }
  });

  it('names the media type its bytes are served as', () => {
    expect(['png', 'jpeg', 'gif', 'webp'].map(ext => inlineImageMimeType(ext as 'png')))
      .toEqual(['image/png', 'image/jpeg', 'image/gif', 'image/webp']);
  });
});
