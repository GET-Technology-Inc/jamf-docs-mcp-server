/**
 * Live contract tests for support.jamf.com, the Intercom Help Center.
 *
 * This source shipped in 5.8.0 with no live coverage at all — only unit tests
 * against handcrafted fixtures. Those fixtures were written from a reading of
 * the payload that had missed three block types, so they reproduced the gap
 * instead of catching it, and `table`, `subheading3` and `video` were dropped
 * or flattened for months while every test passed. A fourth, `summary`
 * arriving as a block rather than a string, put "[object Object]" where 18
 * articles' section titles belonged.
 *
 * Nothing here asserts a count that Jamf publishing an article would move.
 * What it pins is structure: the payload is where the reader looks for it,
 * the fields the reader reads exist, and — the assertion this file is really
 * for — every block type in the live corpus is one the renderer handles.
 *
 * Cost, measured 2026-09-14: 1 home page (~1.2s), 9 collection pages (~2.6s
 * each), and SAMPLE_SIZE articles (~0.9s each), at CONCURRENCY at a time.
 * Roughly 40s wall clock against the job's 5-minute timeout. Since
 * 2026-09-28 the home page of each of the other five locales as well, for
 * the three assertions on what each locale lists, and the sitemap (~253 KB),
 * for the one on where the search index finds its articles' titles. The
 * `localeLinks` and `relatedArticles` assertions read pages fetched for the
 * others, and cost no request.
 */

import { describe, it, expect, beforeAll } from 'vitest';
import * as cheerio from 'cheerio';
import {
  parseNextData,
  renderBlock,
  renderBlocks,
  HANDLED_BLOCK_TYPES,
} from '../../src/core/services/intercom-service.js';
import { fetchStaticArticle } from '../../src/core/services/static-article-service.js';
import { parseSitemap } from '../../src/core/services/sitemap-service.js';
import { STATIC_DOC_SOURCES, canonicalStaticUrl } from '../../src/core/constants/sources.js';
import { createMockContext } from '../helpers/mock-context.js';

const SOURCE = STATIC_DOC_SOURCES['jamf-support'];
const SUPPORT_BASE = 'https://support.jamf.com';
const LOCALE = 'en';

/**
 * How many articles to open.
 *
 * Sampled by an even stride over every article the collections list, so all
 * nine are represented rather than whichever happens to sort first. `table`
 * appears in 33 of the 817 live articles and `video` in 2, so no affordable
 * sample sees every rare type every week — which is why the assertions are
 * written over "the types this run saw" rather than over an expected list.
 */
const SAMPLE_SIZE = 60;

/** The block types the reader renders as a Markdown heading. */
const HEADING_TYPES = new Set(['heading', 'subheading', 'subheading3']);

/** What `headingAnchors` accepts as an anchor, and the shape every live one has. */
const ANCHOR = /^[A-Za-z0-9_.:-]{1,64}$/;
const CONCURRENCY = 4;

interface Block {
  type?: string;
  text?: string;
  url?: string;
  id?: string;
  idAttribute?: string;
  items?: Block[];
  content?: Block[];
  rows?: { cells?: { content?: Block[] }[] }[];
  summary?: unknown;
}

interface Article {
  url: string;
  title?: unknown;
  blocks: Block[];
  localeLinks?: unknown;
  relatedArticles?: unknown;
}

/** A page the reader takes `localeLinks` from: an article, or a collection. */
interface ListedPage {
  url: string;
  localeLinks?: unknown;
}

async function getHtml(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: { 'user-agent': 'jamf-docs-mcp-server contract check' },
  });
  expect(response.status, `GET ${url}`).toBe(200);
  return await response.text();
}

/** `props.pageProps`, via the same parser the service uses. */
function pageProps(html: string, url: string): Record<string, unknown> {
  const data = parseNextData(html);
  expect(data, `__NEXT_DATA__ on ${url}`).not.toBeNull();
  const props = (data?.props as { pageProps?: Record<string, unknown> } | undefined)?.pageProps;
  expect(props, `props.pageProps on ${url}`).toBeTypeOf('object');
  return props ?? {};
}

/** Every `articleSummaries[].url` anywhere in a collection page's payload, with its title. */
function listedArticles(props: unknown): { url: string; title: unknown }[] {
  const found: { url: string; title: unknown }[] = [];
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (typeof node !== 'object' || node === null) { return; }
    const record = node as Record<string, unknown>;
    if (Array.isArray(record.articleSummaries)) {
      for (const summary of record.articleSummaries) {
        const { url, title } = summary as { url?: unknown; title?: unknown };
        if (typeof url === 'string' && url !== '') { found.push({ url, title }); }
      }
    }
    Object.values(record).forEach(walk);
  };
  walk(props);
  return found;
}

/** Run `work` over `items`, at most CONCURRENCY at a time, keeping order. */
async function mapLimit<T, R>(items: T[], work: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(CONCURRENCY, items.length) }, async () => {
    for (let i = next++; i < items.length; i = next++) {
      results[i] = await work(items[i]);
    }
  });
  await Promise.all(workers);
  return results;
}

/**
 * Every block that reaches {@link renderBlock}, by the paths that reach it.
 *
 * List items and table cells hold block arrays of their own, and a type that
 * only ever appears nested is exactly as capable of being dropped as one at
 * the top level — `subheading3` occurs in all four positions.
 */
function reachableBlocks(blocks: Block[]): Block[] {
  const out: Block[] = [];
  const walk = (list: Block[]): void => {
    for (const block of list) {
      out.push(block);
      walk(block.content ?? []);
      for (const item of block.items ?? []) { walk(item.content ?? []); }
      for (const row of block.rows ?? []) {
        for (const cell of row.cells ?? []) { walk(cell.content ?? []); }
      }
    }
  };
  walk(blocks);
  return out;
}

/**
 * True when a block carries something a reader would miss.
 *
 * A paragraph whose text is only whitespace is a spacer — there are 4,478 of
 * them live — and rendering it to nothing is right. One whose text is only an
 * `<img>` is not a spacer: the image is the whole block.
 *
 * Parsed rather than regex-stripped. `text.replace(/<[^>]+>/g, '')` leaves
 * behind anything that does not close cleanly, so it answers "is there
 * visible text" wrongly for exactly the malformed markup worth noticing —
 * and this predicate decides whether a block is allowed to render to nothing.
 */
function hasContent(block: Block): boolean {
  const $ = cheerio.load(`<div>${block.text ?? ''}</div>`);
  return $('div').text().trim() !== ''
    || $('img[src], a[href]').length > 0
    || (block.url ?? '') !== ''
    || (block.id ?? '') !== ''
    || (block.items ?? []).length > 0
    || (block.content ?? []).length > 0
    || (block.rows ?? []).length > 0;
}

let collections: { url: string; name: unknown; id: unknown }[];
let collectionPages: ListedPage[];
let articles: Article[];
/** Every article the en collection pages list, with its title. */
let listedArticlesEn: { url: string; title: unknown }[];
/** Every en article the sitemap lists, as `canonicalStaticUrl` spells it. */
let sitemapArticles: string[];
/** Each locale's home collections, keyed by support.jamf.com's code for it. */
let homes: Map<string, { url: unknown; id: unknown }[]>;
/** What each locale's home page carries as `home.collections`, list or not. */
let homeLists: Map<string, unknown>;

beforeAll(async () => {
  const home = pageProps(await getHtml(`${SUPPORT_BASE}/${LOCALE}/`), 'home');
  collections = ((home.home as { collections?: typeof collections } | undefined)?.collections) ?? [];
  expect(collections.length, 'home.collections').toBeGreaterThan(0);

  const perCollection = await mapLimit(collections, async (collection) => {
    const props = pageProps(await getHtml(collection.url), collection.url);
    return { listed: listedArticles(props), page: { url: collection.url, localeLinks: props.localeLinks } };
  });
  collectionPages = perCollection.map(({ page }) => page);
  listedArticlesEn = perCollection.flatMap(({ listed }) => listed);
  sitemapArticles = parseSitemap(SOURCE, await getHtml(`${SUPPORT_BASE}/sitemap.xml`))
    .filter(entry => entry.segments[0] === LOCALE && entry.segments[1] === 'articles' && entry.segments.length > 2)
    .map(entry => entry.url);

  const all = [...new Set(listedArticlesEn.map(({ url }) => url))];
  expect(all.length, 'articles listed across all collections').toBeGreaterThan(SAMPLE_SIZE);

  const stride = Math.max(1, Math.floor(all.length / SAMPLE_SIZE));
  const sample = all.filter((_, i) => i % stride === 0).slice(0, SAMPLE_SIZE);

  articles = await mapLimit(sample, async (url) => {
    const props = pageProps(await getHtml(url), url);
    const content = props.articleContent as { blocks?: Block[]; title?: unknown; relatedArticles?: unknown } | undefined;
    return {
      url,
      title: content?.title,
      blocks: content?.blocks ?? [],
      localeLinks: props.localeLinks,
      relatedArticles: content?.relatedArticles,
    };
  });

  const others = Object.values(SOURCE.locales).filter(code => code !== LOCALE);
  homeLists = new Map([[LOCALE, (home.home as { collections?: unknown } | undefined)?.collections], ...await mapLimit(others, async (code) => {
    const props = pageProps(await getHtml(`${SUPPORT_BASE}/${code}/`), `${code} home`);
    return [code, (props.home as { collections?: unknown } | undefined)?.collections] as const;
  })]);
  homes = new Map([...homeLists].map(([code, listed]) =>
    [code, Array.isArray(listed) ? listed as { url: unknown; id: unknown }[] : []]));
}, 300_000);

describe('support.jamf.com contracts', () => {
  it('serves the home page collections the reader starts from', () => {
    for (const collection of collections) {
      expect(collection.url, JSON.stringify(collection)).toMatch(/^https:\/\/support\.jamf\.com\//);
      expect(typeof collection.name === 'string' && collection.name !== '').toBe(true);
    }
  });

  /**
   * A search title index lists every article the sitemap does, under the
   * title a collection page gives it (static-titles.ts), found by the URL
   * both spell the same once `canonicalStaticUrl` has had them. An article
   * no collection page titles falls back to a title made from its slug,
   * without a word: so this pins that the two still name the same pages.
   * Live, the collection pages title all 820 en articles the sitemap lists,
   * and list no other (2026-09-28). A floor, not a count: an article can be
   * in the sitemap a while before a collection lists it.
   */
  it('titles, on its collection pages, nearly every en article the sitemap lists, by the same URL', () => {
    const titled = new Set(listedArticlesEn
      .filter(({ title }) => typeof title === 'string' && title.trim() !== '')
      .map(({ url }) => canonicalStaticUrl(SOURCE, url)));
    const untitled = sitemapArticles.filter(url => !titled.has(url));

    expect(sitemapArticles.length, 'en articles in the sitemap').toBeGreaterThan(0);
    expect(
      untitled.length / sitemapArticles.length,
      `en articles in the sitemap that no collection page titles: ${untitled.slice(0, 10).join(', ')}`,
    ).toBeLessThanOrEqual(0.1);
  });

  it('carries every article body in articleContent.blocks', () => {
    const empty = articles.filter(a => a.blocks.length === 0).map(a => a.url);
    expect(empty, 'articles whose blocks array is empty').toEqual([]);
    for (const article of articles) {
      expect(typeof article.title === 'string' && article.title !== '', article.url).toBe(true);
    }
  });

  /**
   * support.jamf.com 301s an article's slashed URL to the slashless one, the
   * mirror image of concepts.jamf.com. Until #338 `fetchStaticArticle` added
   * the slash here as well, so every uncached article paid that redirect, and
   * nothing in this file could see it: everything above fetches
   * `articleSummaries[].url` itself rather than the URL the service builds.
   *
   * So this asks the service, with redirects not followed, and hands it the
   * slashed spelling a caller may well pass. Whatever it requests must be the
   * 200 — otherwise every article costs a round trip, and a client that does
   * not follow redirects gets nothing.
   */
  it('has fetchStaticArticle request the form the site serves, not the redirect', async () => {
    const requested: { url: string; status: number }[] = [];
    const live = createMockContext().http;
    const ctx = createMockContext({
      http: {
        ...live,
        getText: async (url) => {
          const response = await fetch(url, {
            redirect: 'manual',
            headers: { 'user-agent': 'jamf-docs-mcp-server contract check' },
          });
          requested.push({ url, status: response.status });
          return await response.text();
        },
      },
    });

    const sample = articles.slice(0, 3).map(a => a.url);
    for (const url of sample) {
      // A 301 carries no `__NEXT_DATA__`, so the parse fails as well; the
      // statuses below are the message worth reading.
      await fetchStaticArticle(ctx, SOURCE, `${url.replace(/\/$/, '')}/`).catch(() => undefined);
    }

    expect(requested, 'one request per article').toHaveLength(sample.length);
    expect(
      requested.filter(r => r.status !== 200).map(r => `${String(r.status)} ${r.url}`),
      'requests fetchStaticArticle made that the site answered with something other than the page',
    ).toEqual([]);
  });

  /**
   * The assertion this file exists for.
   *
   * A new block type costs content silently: `table` rendered to nothing,
   * `subheading3` rendered to an ordinary paragraph. Neither left a trace to
   * notice, so the inventory is checked rather than reviewed.
   */
  it('publishes no block type the renderer has no case for', () => {
    const seen = new Map<string, string>();
    for (const article of articles) {
      for (const block of reachableBlocks(article.blocks)) {
        if (block.type !== undefined && !seen.has(block.type)) {
          seen.set(block.type, article.url);
        }
      }
    }
    expect(seen.size, 'distinct block types in the sample').toBeGreaterThan(5);

    const unhandled = [...seen].filter(([type]) => !HANDLED_BLOCK_TYPES.has(type));
    expect(
      unhandled.map(([type, url]) => `${type} (first seen: ${url})`),
      'block types with no case in renderBlock — add one before this ships',
    ).toEqual([]);
  });

  /**
   * The other half: a type can be handled and still render to nothing if the
   * case reads a field the payload does not carry. `video` had no `text` and
   * no `url`, so the fallback returned '' for a block that was entirely there.
   */
  it('renders every block that carries content to something', () => {
    const lost: string[] = [];
    for (const article of articles) {
      for (const block of reachableBlocks(article.blocks)) {
        if (hasContent(block) && renderBlock(block as never).trim() === '') {
          lost.push(`${block.type ?? '(untyped)'} in ${article.url}`);
        }
      }
    }
    expect([...new Set(lost)], 'blocks that carry content and render to nothing').toEqual([]);
  });

  it('renders every sampled article to a non-empty document', () => {
    const blank = articles
      .filter(a => renderBlocks(a.blocks as never).trim() === '')
      .map(a => a.url);
    expect(blank, 'articles that render blank').toEqual([]);
  });

  /**
   * Code blocks arrive as HTML — 826 `<br>` tags and `&lt;`/`&gt;`/`&amp;`
   * across the live corpus. Copied into a fence verbatim they became one
   * unusable line, which is the worst place for it: a code sample is what a
   * reader came to copy.
   */
  it('leaves no markup inside a rendered code fence', () => {
    const offenders: string[] = [];
    let codeBlocks = 0;
    for (const article of articles) {
      for (const block of reachableBlocks(article.blocks)) {
        if (block.type !== 'code') { continue; }
        codeBlocks++;
        const fenced = renderBlock(block as never);
        if (/<\s*br\s*\/?\s*>/i.test(fenced) || /&(lt|gt|amp);/.test(fenced)) {
          offenders.push(article.url);
        }
      }
    }
    expect(codeBlocks, 'code blocks in the sample').toBeGreaterThan(0);
    expect([...new Set(offenders)], 'articles whose code still carries HTML').toEqual([]);
  });

  /**
   * `summary` is declared as a string and is a block on every live section.
   * Interpolating it produced "**[object Object]**" — the section's title,
   * the one line saying what is folded away.
   */
  it('never renders a stringified object', () => {
    const offenders = articles
      .filter(a => renderBlocks(a.blocks as never).includes('[object Object]'))
      .map(a => a.url);
    expect(offenders, 'articles rendering [object Object]').toEqual([]);
  });

  /**
   * The one deep link this server can offer. A `query` passage of a
   * support.jamf.com article is cited as `url#idAttribute`
   * (`headingAnchors` in intercom-service.ts), which holds only while the
   * payload carries the anchor and the page renders it as the heading's `id`.
   * Both are asserted, the second against the served HTML, because a
   * citation to a fragment the page does not have sends a reader to the top
   * of the article with no sign that anything went wrong.
   *
   * A floor, not a count: a heading Jamf adds without an anchor costs that
   * one section its link and nothing else.
   */
  it('carries an anchor on its headings, in the payload and in the page', async () => {
    const headings = articles.flatMap(article =>
      reachableBlocks(article.blocks)
        .filter(block => HEADING_TYPES.has(block.type ?? ''))
        .map(block => ({ url: article.url, anchor: block.idAttribute })));
    const anchored = headings.filter(({ anchor }) => typeof anchor === 'string' && ANCHOR.test(anchor));

    expect(headings.length, 'heading blocks in the sample').toBeGreaterThan(0);
    expect(
      anchored.length / headings.length,
      `heading blocks with no usable idAttribute: ${JSON.stringify(headings.filter(h => !anchored.includes(h)).slice(0, 5))}`,
    ).toBeGreaterThan(0.9);

    const withAnchors = [...new Set(anchored.map(({ url }) => url))].slice(0, 3);
    for (const url of withAnchors) {
      const html = await getHtml(url);
      const ids = anchored.filter(heading => heading.url === url).map(({ anchor }) => anchor);
      const missing = ids.filter(id => !html.includes(`id="${String(id)}"`));
      expect(missing, `anchors the page at ${url} does not render`).toEqual([]);
    }
  }, 60_000);

  it('keeps a collapsible summary shaped the way the renderer reads it', () => {
    const sections = articles.flatMap(a =>
      reachableBlocks(a.blocks)
        .filter(b => b.type === 'collapsibleSection')
        .map(b => ({ url: a.url, summary: b.summary })));
    for (const { url, summary } of sections) {
      const shape = typeof summary === 'string'
        || (typeof summary === 'object' && summary !== null
          && typeof (summary as { text?: unknown }).text === 'string');
      expect(shape, `collapsibleSection summary in ${url}: ${JSON.stringify(summary)}`).toBe(true);
    }
  });

  /**
   * `jamf_docs_list_products` names each collection by its en slug, and
   * `jamf_docs_get_toc` finds it in another locale by Intercom's id, because
   * a slug is the locale's own: Jamf Pro is `jamf-pro-相關` in zh-TW. That
   * reaches a collection only while its translations keep its id. One that a
   * locale lists under an id en does not have is out of reach of every id
   * list_products gives.
   */
  it('lists each locale\'s collections under ids the en listing has', () => {
    expect([...homes.keys()].sort()).toEqual(Object.values(SOURCE.locales).sort());
    const en = new Set((homes.get(LOCALE) ?? []).map(c => c.id));
    for (const [code, listed] of homes) {
      expect(
        listed.filter(c => !en.has(c.id)).map(c => JSON.stringify(c)),
        `${code} collections under an id the en home page does not list`,
      ).toEqual([]);
    }
  });

  /**
   * The reader takes a home page without `home.collections` for one it
   * could not read: nothing is cached, and on every call the locale costs
   * its place in each row's `locales` (en: every `jamf-support-*` row), with
   * `incomplete` saying so, and `get_toc` in that locale is an error. So the
   * list has to be there in every declared locale. An empty one is an answer,
   * the locale publishing nothing, as `nl` and `th` answer, except in en,
   * whose listing the publication ids come from: that is read as unreadable
   * too, so en's has to list some.
   */
  it('carries a collection list in every locale the source declares, and some in en', () => {
    for (const code of Object.values(SOURCE.locales)) {
      expect(Array.isArray(homeLists.get(code)), `${code} home.collections is a list`).toBe(true);
    }
    expect(homes.get(LOCALE)?.length ?? 0, `${LOCALE} home page collections`).toBeGreaterThan(0);
  });

  /**
   * The collection TOC cache is keyed on the collection page's URL, since
   * Intercom's id is the same in every locale. That keeps one locale's tree
   * from being served to another only while the URL a locale lists names
   * that locale.
   */
  it('names the locale in the path of every collection URL a locale lists', () => {
    for (const [code, listed] of homes) {
      for (const collection of listed) {
        const path = typeof collection.url === 'string' ? new URL(collection.url).pathname : '';
        expect(path, `${code}: ${JSON.stringify(collection)}`).toMatch(new RegExp(`^/${code}/collections/`));
      }
    }
  });

  /**
   * `includeRelated` lists an article's related articles from
   * `articleContent.relatedArticles`, each by its `title` and `url`, and an
   * article without that list lists none, without a word. So this pins that
   * each article page carries the list there, each entry with a title and a
   * url the reader can resolve against the page. Live, every one of 40
   * articles sampled across en, ja and zh-TW listed 2 to 5, each at an
   * absolute support.jamf.com url in the article's own locale (2026-09-28).
   * Neither how many nor which host is pinned: an empty list is an answer,
   * and the reader resolves a relative url and keeps one on another host.
   */
  it('lists each article\'s related articles where includeRelated reads them', () => {
    for (const article of articles) {
      expect(Array.isArray(article.relatedArticles), `${article.url} relatedArticles`).toBe(true);
      for (const related of article.relatedArticles as { title?: unknown; url?: unknown }[]) {
        const what = `${article.url}: ${JSON.stringify(related)}`;
        expect(typeof related.title === 'string' && related.title.trim() !== '', what).toBe(true);
        expect(typeof related.url === 'string' && related.url.trim() !== '', what).toBe(true);
        expect(() => new URL(String(related.url), article.url), what).not.toThrow();
      }
    }
  });

  /**
   * `jamf_docs_get_article` serves a page in another language from the
   * edition its `localeLinks` lists for that locale's code, and labels a page
   * with the address its selected entry gives. So each page it reads, an
   * article or a collection, has to list every locale the source declares
   * under that code, mark the one it is, at its own address, and give each
   * edition it has an address in that edition's locale. A code spelled
   * otherwise would read as a locale with no edition, and every page would
   * be served in the language its url names, with a note saying Jamf does
   * not publish it in the one asked for.
   */
  it('lists each page\'s editions under the codes the source declares, and marks its own', () => {
    const declared = Object.values(SOURCE.locales);
    for (const page of [...articles, ...collectionPages]) {
      const links = (Array.isArray(page.localeLinks) ? page.localeLinks : []) as {
        id?: unknown; absoluteUrl?: unknown; available?: unknown; selected?: unknown;
      }[];
      expect(links.map(link => link.id), `${page.url} localeLinks`).toEqual(expect.arrayContaining(declared));
      const selected = links.filter(link => link.selected === true);
      expect(selected.map(link => link.id), `${page.url} selected`).toEqual([LOCALE]);
      expect(canonicalStaticUrl(SOURCE, String(selected[0]?.absoluteUrl)), `${page.url} own address`)
        .toBe(canonicalStaticUrl(SOURCE, page.url));
      for (const link of links.filter(l => l.available === true)) {
        const path = typeof link.absoluteUrl === 'string' ? new URL(link.absoluteUrl).pathname : '';
        expect(path, `${page.url}: ${JSON.stringify(link)}`).toMatch(new RegExp(`^/${String(link.id)}/`));
      }
    }
  });
});
