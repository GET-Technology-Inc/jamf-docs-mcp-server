/**
 * `jamf_docs_get_article` with a legacy bundle url that names no locale:
 * `/bundle/{bundle}/page/{page}.html`.
 *
 * That is Jamf's own legacy address for a topic. The Technical Articles topic
 * "Setting Up a File Share Distribution Point" carries
 * `legacy_url: /bundle/technical-articles/page/Setting_Up_a_File_Share_Distribution_Point.html`
 * in its `/topics` metadata, and live on 2026-12-07 that path answered 302 to
 * `/access?legacy_url=…` and then 303 to
 * `/r/ZlB_0jgM2084m7JxZgV1KQ/RJZVOK4_1DeUViUi~xjeFQ`, whose map is the en-US
 * "Technical Articles" — so the site reads a locale-less legacy url as en-US.
 * Jamf also writes the shape into the content it serves: the related-links
 * nav of the live Computer Configuration Profiles topic links
 * `https://learn.jamf.com/bundle/technical-articles/page/Deploying_Custom_Computer_Configuration_Profiles_Using_the_Application_and_Custom_Settings_Payload.html`
 * (fixture in get-article-addressing.test.ts), which this server hands back
 * in `relatedArticles`.
 *
 * `parseLegacyUrl` required the locale segment, so every one of those urls
 * came back `Error fetching article: Unrecognized URL format` — including the
 * ones this server had just printed. Measured by the eval case
 * file-share-distribution-point, where the agent called the url above.
 *
 * Over MCP against a whole server with a real MapsRegistry and TopicResolver,
 * only the http client stubbed, so the locale a locale-less url resolves in is
 * the registry's own answer and not a stub's.
 *
 * Fixtures are live payloads captured 2026-12-07 from `/api/khub/maps`,
 * `/api/khub/maps/{mapId}/topics` and `…/content`, trimmed to the fields the
 * code reads.
 */

import { describe, it, expect } from 'vitest';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { createMcpServer } from '../../../src/core/create-server.js';
import { MapsRegistry } from '../../../src/core/services/maps-registry.js';
import { TopicResolver } from '../../../src/core/services/topic-resolver.js';
import { versionedTopicOf } from '../../../src/core/services/search-result-versions.js';
import type { HttpClient } from '../../../src/core/http-client.js';
import { createMockCache, createMockContext } from '../../helpers/mock-context.js';
import type { FtMapInfo, FtMetadataEntry, FtTocNode, FtTopicInfo } from '../../../src/core/types.js';
import type { ServerContext } from '../../../src/core/types/context.js';

// ── Live identifiers (2026-12-07) ───────────────────────────────────────────

const MAPS_LIST = 'https://learn.jamf.com/api/khub/maps';

/** Technical Articles, en-US and ja-JP. Neither publication is versioned. */
const TA_MAP = 'ZlB_0jgM2084m7JxZgV1KQ';
const TA_MAP_JA = '4prlDqjYgcDbrTpLTJ15tg';

/** The page the eval case asked for. Published in en-US only. */
const FILE_SHARE = '_F0O9hce4SmFWTQFDRDbiQ';
const FILE_SHARE_PAGE = 'Setting_Up_a_File_Share_Distribution_Point';
/** A page Technical Articles publishes in both locales, under one page name. */
const SETTINGS = 'EoXYDZ262HQ7xU1Xy~124g';
const SETTINGS_JA = 'XKEYu8q24PIqaeHOmQIl9g';
const SETTINGS_PAGE = 'Jamf-Pro-Settings';

/** `/bundle/{bundle}/page/{page}.html`, the shape under repair. */
const localeLess = (page: string): string =>
  `https://learn.jamf.com/bundle/technical-articles/page/${page}.html`;
/** `/{locale}/bundle/{bundle}/page/{page}.html`, the shape that always worked. */
const withLocale = (locale: string, page: string): string =>
  `https://learn.jamf.com/${locale}/bundle/technical-articles/page/${page}.html`;
/** A topic's own address, which the site redirects either shape to. */
const readerUrl = (locale: string, page: string): string =>
  `https://learn.jamf.com/r/${locale}/technical-articles/${page}`;

const FILE_SHARE_URL = localeLess(FILE_SHARE_PAGE);

// ── Fixtures ────────────────────────────────────────────────────────────────

const meta = (key: string, ...values: string[]): FtMetadataEntry => ({ key, label: key, values });

function taMap(id: string, locale: string, title: string): FtMapInfo {
  return {
    id,
    title,
    mapApiEndpoint: `/api/khub/maps/${id}`,
    metadata: [
      // No `version`, no `version_bundle_stem` and no `latestVersion`: the
      // live Technical Articles maps carry none, so the stem is read off
      // `bundle` alone.
      meta('bundle', 'technical-articles'),
      meta('ft:locale', locale),
      meta('ft:title', title),
      meta('ft:prettyUrl', `${locale}/technical-articles`),
      meta('jamf:contentType', 'Technical Documentation'),
    ],
  };
}

const MAPS: FtMapInfo[] = [
  taMap(TA_MAP, 'en-US', 'Technical Articles'),
  taMap(TA_MAP_JA, 'ja-JP', '技術に関する記事'),
];

function topicInfo(mapId: string, id: string, title: string, locale: string, page: string): FtTopicInfo {
  return {
    title,
    id,
    contentApiEndpoint: `/api/khub/maps/${mapId}/topics/${id}/content`,
    readerUrl: `/r/${locale}/technical-articles/${page}`,
    metadata: [
      meta('legacy_topicname', page),
      meta('legacy_bundle', 'technical-articles'),
      meta('legacy_url', `/bundle/technical-articles/page/${page}.html`),
      meta('ft:locale', locale),
      meta('ft:lastEdition', '2026-11-20'),
      meta('ft:prettyUrl', `${locale}/technical-articles/${page}`),
    ],
  };
}

/** Each map's topics, as `/api/khub/maps/{mapId}/topics` lists them. */
const TOPICS: Record<string, FtTopicInfo[]> = {
  [TA_MAP]: [
    topicInfo(TA_MAP, FILE_SHARE, 'Setting Up a File Share Distribution Point', 'en-US', FILE_SHARE_PAGE),
    topicInfo(TA_MAP, SETTINGS, 'Jamf Pro Settings', 'en-US', SETTINGS_PAGE),
  ],
  [TA_MAP_JA]: [
    topicInfo(TA_MAP_JA, SETTINGS_JA, 'Jamf Pro 設定', 'ja-JP', SETTINGS_PAGE),
  ],
};

const TOCS: Record<string, FtTocNode[]> = {
  [TA_MAP]: [{
    tocId: 'distribution-points',
    contentId: 'LOcqA5LHS0eE8vFu6nT1dQ',
    title: 'Distribution Points',
    prettyUrl: '/r/en-US/technical-articles/Distribution-Points',
    children: [{
      tocId: 'MWcqA5LHS0eE8vFu6nT1dQ',
      contentId: FILE_SHARE,
      title: 'Setting Up a File Share Distribution Point',
      prettyUrl: `/r/en-US/technical-articles/${FILE_SHARE_PAGE}`,
    }],
  }],
};

/** The first sentence of the live topic body, with its DITA wrappers. */
const BODIES: Record<string, string> = {
  [FILE_SHARE]: '<div class="content-locale-en-US content-locale-en"><div id="concept-5310">'
    + '<div class="body conbody"><div class="p">An SMB share can be used as a file share'
    + ' distribution point with <span class="ph">Jamf Pro</span>.</div></div></div></div>',
  [SETTINGS]: '<div class="content-locale-en-US content-locale-en"><div class="body conbody">'
    + '<p class="p">Settings for Jamf Pro.</p></div></div>',
  [SETTINGS_JA]: '<div class="content-locale-ja-JP content-locale-ja"><div class="body conbody">'
    + '<p class="p">Jamf Pro の設定。</p></div></div>',
};

// ── Harness ─────────────────────────────────────────────────────────────────

/** The fixtures served offline: the maps list, each map's topics, TOC and bodies. */
function upstream(): ServerContext {
  const http: HttpClient = {
    getJson: async <T>(url: string) => {
      await Promise.resolve();
      if (url === MAPS_LIST) { return MAPS as T; }
      const path = decodeURIComponent(new URL(url).pathname);
      const match = /^\/api\/khub\/maps\/([^/]+)(\/.*)?$/.exec(path);
      const mapId = match?.[1];
      if (mapId !== undefined && Object.hasOwn(TOPICS, mapId)) {
        const rest = match?.[2];
        if (rest === '/toc') { return (TOCS[mapId] ?? []) as T; }
        if (rest === '/topics') { return TOPICS[mapId] as T; }
        const topic = TOPICS[mapId].find(entry => rest === `/topics/${entry.id}`);
        if (topic !== undefined) { return topic as T; }
      }
      throw new Error(`offline: no fixture for ${url}`);
    },
    getText: async (url) => {
      await Promise.resolve();
      const id = /\/topics\/([^/]+)\/content$/.exec(decodeURIComponent(new URL(url).pathname))?.[1];
      if (id !== undefined && Object.hasOwn(BODIES, id)) { return BODIES[id]; }
      throw new Error(`offline: no fixture for ${url}`);
    },
    postJson: async (url) => await Promise.reject(new Error(`offline: no fixture for ${url}`)),
  };
  const cache = createMockCache();
  const mapsRegistry = new MapsRegistry(cache, undefined, undefined, undefined, http);
  const topicResolver = new TopicResolver(mapsRegistry, cache, undefined, undefined, http);
  return createMockContext({ cache, http, mapsRegistry, topicResolver });
}

interface Reply { isError?: boolean; text: string; structured: Record<string, unknown> }

async function call(name: string, args: Record<string, unknown>): Promise<Reply> {
  const server = createMcpServer(upstream());
  const client = new Client({ name: 'test-client', version: '0.0.1' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  try {
    await client.listTools();
    const result = await client.callTool({ name, arguments: args });
    return {
      ...(result.isError !== undefined ? { isError: result.isError } : {}),
      text: (result.content as { type: string; text?: string }[]).map(c => c.text ?? '').join('\n\n'),
      structured: (result.structuredContent ?? {}) as Record<string, unknown>,
    };
  } finally {
    await client.close();
    await server.close();
  }
}

/** One article as a client reads it. */
interface Served { title: unknown; url: unknown; content: string; contentLocale: unknown }

async function article(args: Record<string, unknown>): Promise<Served> {
  const reply = await call('jamf_docs_get_article', args);
  expect(reply.isError).toBeUndefined();
  return {
    title: reply.structured.title,
    url: reply.structured.url,
    content: String(reply.structured.content),
    contentLocale: reply.structured.contentLocale,
  };
}

// ── The eval case ───────────────────────────────────────────────────────────

describe('jamf_docs_get_article: a legacy bundle url that names no locale', () => {
  it('serves the en-US topic the site resolves it to', async () => {
    const served = await article({ url: FILE_SHARE_URL });

    expect(served.title).toBe('Setting Up a File Share Distribution Point');
    expect(served.content).toContain('An SMB share can be used as a file share distribution point');
    expect(served.contentLocale).toBe('en-US');
    expect(served.url).toBe(readerUrl('en-US', FILE_SHARE_PAGE));
  });

  it('never answers it "Unrecognized URL format"', async () => {
    const reply = await call('jamf_docs_get_article', { url: FILE_SHARE_URL });

    expect(reply.text).not.toContain('Unrecognized URL format');
  });

  it('serves it in a batch beside the spelling with a locale', async () => {
    const reply = await call('jamf_docs_batch_get_articles', {
      urls: [FILE_SHARE_URL, withLocale('en-US', FILE_SHARE_PAGE)],
      responseFormat: 'json',
    });

    const results = reply.structured.results as { status: string; title?: string }[];
    expect(results.map(result => [result.status, result.title])).toEqual([
      ['success', 'Setting Up a File Share Distribution Point'],
      ['success', 'Setting Up a File Share Distribution Point'],
    ]);
  });
});

// ── The other spellings of one page ─────────────────────────────────────────

describe('jamf_docs_get_article: every spelling of one locale-less page', () => {
  it.each([
    ['as it is', FILE_SHARE_URL],
    ['with a trailing slash', `${FILE_SHARE_URL}/`],
    ['with a query string', `${FILE_SHARE_URL}?ft:clusterId=technical-articles`],
    ['with a fragment', `${FILE_SHARE_URL}#Procedure`],
    // The locale-prefixed shape has always resolved without `.html`
    // (topic-resolver.test.ts); the two shapes stay symmetric.
    ['without .html', `https://learn.jamf.com/bundle/technical-articles/page/${FILE_SHARE_PAGE}`],
  ])('serves the same article %s', async (_name, url) => {
    expect(await article({ url })).toEqual(await article({ url: FILE_SHARE_URL }));
  });

  it('agrees with the spelling that names the locale', async () => {
    expect(await article({ url: FILE_SHARE_URL }))
      .toEqual(await article({ url: withLocale('en-US', FILE_SHARE_PAGE) }));
  });
});

// ── What the locale segment still decides ───────────────────────────────────

describe('jamf_docs_get_article: the locale a legacy bundle url names still decides', () => {
  it('serves the ja-JP topic for a ja-JP url, not the en-US one', async () => {
    const served = await article({ url: withLocale('ja-JP', SETTINGS_PAGE) });

    expect(served.title).toBe('Jamf Pro 設定');
    expect(served.contentLocale).toBe('ja-JP');
    expect(served.url).toBe(readerUrl('ja-JP', SETTINGS_PAGE));
  });

  it('serves the en-US topic for the same page with no locale in the url', async () => {
    const served = await article({ url: localeLess(SETTINGS_PAGE) });

    expect(served.title).toBe('Jamf Pro Settings');
    expect(served.contentLocale).toBe('en-US');
    expect(served.url).toBe(readerUrl('en-US', SETTINGS_PAGE));
  });

  it('serves the edition `language` asks for, and says nothing of a url that named none', async () => {
    const reply = await call('jamf_docs_get_article', { url: localeLess(SETTINGS_PAGE), language: 'ja-JP' });

    expect(reply.structured.title).toBe('Jamf Pro 設定');
    expect(reply.structured.contentLocale).toBe('ja-JP');
    // A url in no locale asks for no language, so there is nothing to report:
    // the note that says `the url passed is in <locale>` would name a locale
    // the url does not carry.
    expect(reply.text).not.toContain('the url passed is in');
  });

  it('still cannot resolve a url in a locale no map publishes the page in', async () => {
    const reply = await call('jamf_docs_get_article', { url: withLocale('ja-JP', FILE_SHARE_PAGE) });

    expect(reply.isError).toBe(true);
    expect(reply.text).toContain('Topic not found');
  });
});

// ── The search result grouping this does not move ───────────────────────────

describe('versionedTopicOf: a locale-less legacy url is still no topic key', () => {
  // One such path is shared by every locale's copy of a topic, so keying it as
  // en-US would let `dedupeToLatestVersions` collapse a ja-JP result into an
  // en-US one. A result in this shape is passed through, as before.
  it.each([
    ['with a version of its own', '11.32.0'],
    ['with none', undefined],
  ])('reads no topic off one %s', (_name, version) => {
    expect(versionedTopicOf({
      title: 'Setting Up a File Share Distribution Point',
      url: FILE_SHARE_URL,
      snippet: '',
      product: 'Jamf Pro',
      ...(version !== undefined ? { version } : {}),
    })).toBeNull();
  });

  it('still reads one off the spelling that names a locale', () => {
    expect(versionedTopicOf({
      title: 'Policies',
      url: 'https://learn.jamf.com/en-US/bundle/jamf-pro-documentation-11.32.0/page/Policies.html',
      snippet: '',
      product: 'Jamf Pro',
      version: '11.32.0',
    })).toEqual({ topic: 'learn.jamf.com|en-US|jamf-pro-documentation|Policies', version: '11.32.0' });
  });
});
