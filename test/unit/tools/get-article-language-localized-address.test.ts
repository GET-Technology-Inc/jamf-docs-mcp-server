/**
 * `jamf_docs_get_article` with a url and a `language` naming another locale,
 * for a topic Jamf publishes at a localized address.
 *
 * `language` moved the url's page to the other locale's map and looked it up
 * there by name. That finds a topic whose editions share a page name — a
 * `legacy_topicname`, as Policies has — and nothing else: a topic with none
 * is published at an address in its own language in each locale. Live on
 * 2026-12-15, `url: …/r/en-US/jamf-pro-documentation-current/Configuring-the-Branding-Settings`
 * with `language: "ja-JP"` answered "Topic not found:
 * Configuring-the-Branding-Settings in jamf-pro-documentation-current", whose
 * ja-JP edition is ブランディング設定の構成 at `…/フランティンク設定の構成`. Of
 * the 778 pages of Jamf Pro Documentation 11.34.0 in en-US, 12 failed so in
 * each of ja-JP, de-DE, fr-FR, es-ES and zh-TW, and 3 of Jamf Connect's 250
 * in ja-JP and zh-TW; the reverse, a ja-JP url with `language: "en-US"`,
 * failed alike. The MCP App asks this way for every result in another
 * language than its host's.
 *
 * Now the url is resolved in its own locale and its topic's edition found by
 * the DITA source both editions are built from (`topicSourceKey`). Measured
 * the same day after the change: all 778 Jamf Pro pages in each of the five
 * locales open their edition, and 249 of Jamf Connect's 250, the last being a
 * heading with no source, which is served in en-US with the note that says so.
 *
 * Over MCP against a whole server with a real MapsRegistry and TopicResolver,
 * only the http client stubbed. Fixtures are live payloads captured
 * 2026-12-15 from `/api/khub/maps` and `/api/khub/maps/{mapId}/topics`,
 * trimmed to the fields the code reads.
 */

import { describe, it, expect } from 'vitest';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { createMcpServer } from '../../../src/core/create-server.js';
import { MapsRegistry } from '../../../src/core/services/maps-registry.js';
import { TopicResolver, topicSourceKey } from '../../../src/core/services/topic-resolver.js';
import type { HttpClient } from '../../../src/core/http-client.js';
import { createMockCache, createMockContext } from '../../helpers/mock-context.js';
import type { FtMapInfo, FtMetadataEntry, FtTopicInfo } from '../../../src/core/types.js';
import type { ServerContext } from '../../../src/core/types/context.js';

// ── Live identifiers (2026-12-15) ───────────────────────────────────────────

const MAPS_LIST = 'https://learn.jamf.com/api/khub/maps';

/** Jamf Pro Documentation 11.34.0. */
const PRO_MAP = '7d~UBKTT6yixcPs3DZYYWA';
const PRO_MAP_JA = 'PPEZTNz1tdgFmPncFk20PA';

const TOPICS_DIR = 'JamfPro/Documentation/Topics';

interface Edition {
  id: string;
  title: string;
  page: string;
  /** `dita:topicPath`, absent on a heading. */
  source?: string;
  legacyName?: string;
}

/** One topic, in en-US and ja-JP. */
interface Topic { en: Edition; ja: Edition }

/** No `legacy_topicname`; an address of its own in each locale. */
const BRANDING: Topic = {
  en: {
    id: 'KB_miAKqRjBYytfPahnZQA',
    title: 'Configuring the Branding Settings',
    page: 'Configuring-the-Branding-Settings',
    source: `${TOPICS_DIR}/t_Configuring_the_Branding_Settings_2.dita`,
  },
  ja: {
    id: 'wg2cFd3cqgYvMLSLnv4reQ',
    title: 'ブランディング設定の構成',
    page: 'フランティンク設定の構成',
    source: `${TOPICS_DIR}/ja-jp_t_Configuring_the_Branding_Settings_2.dita`,
  },
};

/**
 * Published twice at one address, from two sources, as live: the url opens
 * the second (see `readOrBuildIndex`), whose edition is the second's.
 */
const BRANDING_FIRST: Topic = {
  en: { ...BRANDING.en, id: '0nogkohSmN7SEAGQHhFTbw', source: `${TOPICS_DIR}/t_Configuring_the_Branding_Settings.dita` },
  ja: { ...BRANDING.ja, id: 'YcZlItE6OyhXtNa9miwDfQ', source: `${TOPICS_DIR}/ja-jp_t_Configuring_the_Branding_Settings.dita` },
};

const PURCHASING: Topic = {
  en: {
    id: 'TepakeNUd9K8VKlVHxsgTQ',
    title: 'Purchasing Category',
    page: 'Purchasing-Category',
    source: `${TOPICS_DIR}/r_Purchasing_Category.dita`,
  },
  ja: {
    id: '5HVMXLYncdUuhSx1jVujYw',
    title: '購入カテゴリ',
    page: '購入カテコリ',
    source: `${TOPICS_DIR}/ja-jp_r_Purchasing_Category.dita`,
  },
};

/** Shares its `legacy_topicname`, so the name alone always found it. */
const POLICIES: Topic = {
  en: { id: '0Kv7TU1RQ7Sd8J2yMYv8Ew', title: 'Policies', page: 'Policies', source: `${TOPICS_DIR}/c_Policies.dita`, legacyName: 'Policies' },
  ja: { id: '5j4iXKsKVvDiCZ055Zr_xA', title: 'ポリシー', page: 'Policies', source: `${TOPICS_DIR}/ja-jp_c_Policies.dita`, legacyName: 'Policies' },
};

/**
 * A heading: no source, so no edition can be told. Jamf Connect's "Getting
 * Started" (はじめに in ja-JP) is one, set in Jamf Pro's map here.
 */
const HEADING: Topic = {
  en: { id: 'OBw7onvwMST3UmyynYjl~A', title: 'Getting Started', page: 'Getting-Started' },
  ja: { id: 'DIVb_MsY2EEDliSsR92pUA', title: 'はじめに', page: 'はしめに' },
};

/**
 * A source two ja-JP topics are built from, so the key names no one edition.
 * Made up: live on 2026-12-15 each en-US topic's key named exactly one topic
 * of each other locale's map. It stands for a map where that stops holding,
 * whose url is then served in its own language rather than as either.
 */
const TWICE: Topic = {
  en: {
    id: 'twice-en',
    title: 'Configuring Twice',
    page: 'Configuring-Twice',
    source: `${TOPICS_DIR}/t_Configuring_Twice.dita`,
  },
  ja: {
    id: 'twice-ja-1',
    title: '二度の構成',
    page: '二度の構成',
    source: `${TOPICS_DIR}/ja-jp_t_Configuring_Twice.dita`,
  },
};
const TWICE_JA_SECOND: Edition = { ...TWICE.ja, id: 'twice-ja-2', page: '二度の構成-2' };

const ALL = [BRANDING_FIRST, BRANDING, PURCHASING, POLICIES, HEADING, TWICE];

const readerUrl = (locale: string, page: string): string =>
  `https://learn.jamf.com/r/${locale}/jamf-pro-documentation-current/${page}`;

// ── Fixtures ────────────────────────────────────────────────────────────────

const meta = (key: string, ...values: string[]): FtMetadataEntry => ({ key, label: key, values });

function proMap(id: string, locale: string, title: string): FtMapInfo {
  return {
    id,
    title,
    mapApiEndpoint: `/api/khub/maps/${id}`,
    metadata: [
      meta('version_bundle_stem', 'jamf-pro-documentation'),
      meta('version', '11.34.0'),
      meta('bundle', 'jamf-pro-documentation-11.34.0', 'jamf-pro-documentation-current'),
      meta('latestVersion', 'yes'),
      meta('ft:locale', locale),
      meta('jamf:portal', 'Jamf Pro'),
    ],
  };
}

const MAPS: FtMapInfo[] = [
  proMap(PRO_MAP, 'en-US', 'Jamf Pro Documentation 11.34.0'),
  proMap(PRO_MAP_JA, 'ja-JP', 'Jamf Pro ドキュメント 11.34.0'),
];

function topicInfo(mapId: string, locale: string, edition: Edition): FtTopicInfo {
  return {
    title: edition.title,
    id: edition.id,
    contentApiEndpoint: `/api/khub/maps/${mapId}/topics/${edition.id}/content`,
    readerUrl: `/r/${locale}/jamf-pro-documentation-current/${edition.page}`,
    metadata: [
      ...(edition.source !== undefined ? [meta('dita:topicPath', edition.source)] : []),
      ...(edition.legacyName !== undefined ? [meta('legacy_topicname', edition.legacyName)] : []),
      meta('ft:locale', locale),
      meta('version', '11.34.0'),
      meta('ft:prettyUrl', `${locale}/jamf-pro-documentation-current/${edition.page}`),
    ],
  };
}

const TOPICS: Record<string, FtTopicInfo[]> = {
  [PRO_MAP]: ALL.map(topic => topicInfo(PRO_MAP, 'en-US', topic.en)),
  [PRO_MAP_JA]: [
    ...ALL.map(topic => topicInfo(PRO_MAP_JA, 'ja-JP', topic.ja)),
    topicInfo(PRO_MAP_JA, 'ja-JP', TWICE_JA_SECOND),
  ],
};

const body = (locale: string, text: string): string =>
  `<div class="content-locale-${locale}"><div class="body conbody"><p class="p">${text}</p></div></div>`;

const BODIES: Record<string, string> = Object.fromEntries(ALL.flatMap(topic => [
  [topic.en.id, body('en-US', `${topic.en.title} (${topic.en.id}).`)],
  [topic.ja.id, body('ja-JP', `${topic.ja.title} (${topic.ja.id})。`)],
]));

// ── Harness ─────────────────────────────────────────────────────────────────

function upstream(requests: string[] = []): ServerContext {
  const http: HttpClient = {
    getJson: async <T>(url: string) => {
      await Promise.resolve();
      requests.push(url);
      if (url === MAPS_LIST) { return MAPS as T; }
      const path = decodeURIComponent(new URL(url).pathname);
      const match = /^\/api\/khub\/maps\/([^/]+)(\/.*)?$/.exec(path);
      const mapId = match?.[1];
      if (mapId !== undefined && Object.hasOwn(TOPICS, mapId)) {
        const rest = match?.[2];
        if (rest === '/toc') { return [] as T; }
        if (rest === '/topics') { return TOPICS[mapId] as T; }
        const topic = TOPICS[mapId].find(entry => rest === `/topics/${entry.id}`);
        if (topic !== undefined) { return topic as T; }
      }
      throw new Error(`offline: no fixture for ${url}`);
    },
    getText: async (url) => {
      await Promise.resolve();
      requests.push(url);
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

async function call(args: Record<string, unknown>, ctx: ServerContext = upstream()): Promise<Reply> {
  const server = createMcpServer(ctx);
  const client = new Client({ name: 'test-client', version: '0.0.1' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  try {
    await client.listTools();
    const result = await client.callTool({ name: 'jamf_docs_get_article', arguments: args });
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

/** What a client reads off one article. */
async function served(args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const reply = await call(args);
  expect(reply.isError, reply.text).toBeUndefined();
  return {
    title: reply.structured.title,
    url: reply.structured.url,
    contentLocale: reply.structured.contentLocale,
    contentId: reply.structured.contentId,
  };
}

// ── The failure ─────────────────────────────────────────────────────────────

describe('jamf_docs_get_article: a url and a `language` for a topic at a localized address', () => {
  it.each([
    ['Configuring the Branding Settings', BRANDING],
    ['Purchasing Category', PURCHASING],
  ])('serves the ja-JP edition of the en-US %s', async (_name, topic) => {
    expect(await served({ url: readerUrl('en-US', topic.en.page), language: 'ja-JP' })).toEqual({
      title: topic.ja.title,
      url: readerUrl('ja-JP', topic.ja.page),
      contentLocale: 'ja-JP',
      contentId: topic.ja.id,
    });
  });

  it('serves the en-US edition of a ja-JP url', async () => {
    expect(await served({ url: readerUrl('ja-JP', PURCHASING.ja.page), language: 'en-US' })).toEqual({
      title: PURCHASING.en.title,
      url: readerUrl('en-US', PURCHASING.en.page),
      contentLocale: 'en-US',
      contentId: PURCHASING.en.id,
    });
  });

  it('finds the edition of the topic the url opens, of two at one address', async () => {
    // The url alone opens the second Branding topic; its edition is the
    // second ja-JP one, not the first that shares its title and address.
    expect(await served({ url: readerUrl('en-US', BRANDING.en.page) }))
      .toMatchObject({ contentId: BRANDING.en.id });
    expect(await served({ url: readerUrl('en-US', BRANDING.en.page), language: 'ja-JP' }))
      .toMatchObject({ contentId: BRANDING.ja.id });
  });

  it('says the edition was the one `language` asked for', async () => {
    const reply = await call({ url: readerUrl('en-US', BRANDING.en.page), language: 'ja-JP' });

    expect(reply.text).toContain('Showing the ja-JP edition of this article, as `language` asked');
    expect(reply.text).not.toContain('Topic not found');
  });

  it('agrees with the url of the edition itself', async () => {
    expect(await served({ url: readerUrl('en-US', BRANDING.en.page), language: 'ja-JP' }))
      .toEqual(await served({ url: readerUrl('ja-JP', BRANDING.ja.page) }));
  });
});

// ── Where no edition can be told ────────────────────────────────────────────

describe('jamf_docs_get_article: a topic whose edition cannot be told', () => {
  it('serves the url\'s own page, and says it is not in the language asked for', async () => {
    const reply = await call({ url: readerUrl('en-US', HEADING.en.page), language: 'ja-JP' });

    expect(reply.isError).toBeUndefined();
    expect(reply.structured.title).toBe(HEADING.en.title);
    expect(reply.structured.contentLocale).toBe('en-US');
    expect(reply.text).toContain('Jamf does not publish this article in ja-JP. Showing the en-US edition instead.');
  });

  it('serves the url\'s own page when its source names two topics in the language asked for', async () => {
    const reply = await call({ url: readerUrl('en-US', TWICE.en.page), language: 'ja-JP' });

    expect(reply.isError).toBeUndefined();
    expect(reply.structured.contentId).toBe(TWICE.en.id);
    expect(reply.structured.contentLocale).toBe('en-US');
    expect(reply.text).toContain('Jamf does not publish this article in ja-JP. Showing the en-US edition instead.');
  });

  it('still answers "Topic not found" for a page in neither locale', async () => {
    const reply = await call({ url: readerUrl('en-US', 'No-Such-Page'), language: 'ja-JP' });

    expect(reply.isError).toBe(true);
    expect(reply.text).toContain('Topic not found: No-Such-Page');
  });
});

// ── A legacy url ────────────────────────────────────────────────────────────

describe('jamf_docs_get_article: a legacy url and a `language` for a topic at a localized address', () => {
  // The legacy shape is looked up by the same index, so its page can be a
  // reader address's; the edition's map is then the bundle's in `language`.
  it.each([
    ['with a locale', 'https://learn.jamf.com/en-US/bundle/jamf-pro-documentation-current/page/Purchasing-Category.html'],
    ['with none, which is en-US', 'https://learn.jamf.com/bundle/jamf-pro-documentation-current/page/Purchasing-Category.html'],
  ])('serves the ja-JP edition of one %s', async (_name, url) => {
    expect(await served({ url, language: 'ja-JP' })).toMatchObject({
      title: PURCHASING.ja.title,
      contentLocale: 'ja-JP',
      contentId: PURCHASING.ja.id,
    });
  });
});

// ── What does not move ──────────────────────────────────────────────────────

describe('jamf_docs_get_article: lookups the page name answers', () => {
  it('finds a topic by its shared legacy name, as before', async () => {
    expect(await served({ url: readerUrl('en-US', 'Policies'), language: 'ja-JP' }))
      .toMatchObject({ title: POLICIES.ja.title, contentId: POLICIES.ja.id });
  });

  it('reads no other map for a url without `language`', async () => {
    const requests: string[] = [];
    await call({ url: readerUrl('en-US', BRANDING.en.page) }, upstream(requests));

    expect(requests.some(url => url.includes(PRO_MAP_JA))).toBe(false);
  });

  it('answers a url in no locale with no `language` "Topic not found", as before', async () => {
    const reply = await call({ url: readerUrl('ja-JP', BRANDING.en.page) });

    expect(reply.isError).toBe(true);
    expect(reply.text).toContain('Topic not found');
  });
});

// ── The key ─────────────────────────────────────────────────────────────────

describe('topicSourceKey', () => {
  it.each([
    ['an en-US source', `${TOPICS_DIR}/t_Configuring_the_Branding_Settings.dita`],
    ['a ja-JP one', `${TOPICS_DIR}/ja-jp_t_Configuring_the_Branding_Settings.dita`],
    ['a zh-TW one', `${TOPICS_DIR}/zh-tw_t_Configuring_the_Branding_Settings.dita`],
  ])('reads %s as the topic it translates', (_name, path) => {
    expect(topicSourceKey(path)).toBe(`${TOPICS_DIR}/t_Configuring_the_Branding_Settings.dita`);
  });

  it('takes the prefix off the file only, not a directory', () => {
    expect(topicSourceKey('ja-jp_Topics/c_Policies.dita')).toBe('ja-jp_Topics/c_Policies.dita');
  });

  it('reads a file with no directory', () => {
    expect(topicSourceKey('ja-jp_c_Policies.dita')).toBe('c_Policies.dita');
  });

  it('is empty for a topic with no source', () => {
    expect(topicSourceKey('')).toBe('');
  });
});
