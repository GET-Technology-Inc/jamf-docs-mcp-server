/**
 * What a reply echoes of the caller's request is escaped as text; an entry
 * with nowhere to link to is written as text, not as a link to `#`; and a
 * compact glossary preview is cut where it leaves no half of a construct.
 *
 * Until 2026-12-15, offline over MCP:
 *
 * - `jamf_docs_search` echoed its `query` as given in the heading of its
 *   results, compact or full, in "No results found for …", and in the Query
 *   Note's phrases; the suggestions were put between single backticks, which
 *   a backtick of the query ended. `jamf_docs_glossary_lookup` echoed its
 *   `term` as given in its heading and in "No glossary entries found for …",
 *   and wrote an entry's product as given.
 * - A static source's table of contents listed a heading that has no page of
 *   its own (a sitemap path with pages under it but none at it) as
 *   `- [Title](#)`. concepts.jamf.com's 85 sitemap paths had no such gap that
 *   day. A GlossaryProvider's unfetched entry with no url was
 *   `[term](#)`.
 * - The compact glossary preview was the first 97 characters of the
 *   definition's markdown wherever they ended: in a `\*`, leaving a lone
 *   backslash before the "...", or inside a link.
 *
 * Every case drives the registered tool over MCP.
 */

import { vi, describe, it, expect, beforeEach } from 'vitest';

vi.mock('../../../src/core/services/ft-client.js', async (importOriginal) => ({
  ...await importOriginal<typeof FtClientModule>(),
  fetchMapToc: vi.fn(),
  fetchTopicContent: vi.fn(),
}));

import { McpServer } from '@modelcontextprotocol/server';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import type * as FtClientModule from '../../../src/core/services/ft-client.js';
import { fetchMapToc, fetchTopicContent } from '../../../src/core/services/ft-client.js';
import { registerGlossaryLookupTool } from '../../../src/core/tools/glossary-lookup.js';
import { registerGetTocTool } from '../../../src/core/tools/get-toc.js';
import { MapsRegistry } from '../../../src/core/services/maps-registry.js';
import { formatSearchSuggestions } from '../../../src/core/services/search-suggestions.js';
import { STATIC_DOC_SOURCES } from '../../../src/core/constants/sources.js';
import { HttpError, type HttpClient } from '../../../src/core/http-client.js';
import { PRESTAGE, callSearch, searchUpstream } from '../../helpers/search-upstream.js';
import { createMockCache, createMockContext, createStubMapsRegistry } from '../../helpers/mock-context.js';
import { GLOSSARY_MAP_ID, LIVE_GLOSSARY_TOC, serveGlossaryContent } from '../../helpers/glossary-upstream.js';
import type { FtMapInfo, GlossaryLookupResult } from '../../../src/core/types.js';
import type { ServerContext } from '../../../src/core/types/context.js';

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(fetchMapToc).mockResolvedValue(LIVE_GLOSSARY_TOC);
  vi.mocked(fetchTopicContent).mockImplementation(serveGlossaryContent(() => new Set()));
});

interface TextContent { type: 'text'; text: string }

async function call(register: (server: McpServer) => void, name: string, args: Record<string, unknown>): Promise<string> {
  const server = new McpServer({ name: 'test-server', version: '0.0.1' });
  register(server);
  const client = new Client({ name: 'test-client', version: '0.0.1' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  try {
    await client.listTools();
    const result = await client.callTool({ name, arguments: args });
    const { text } = result.content[0] as TextContent;
    expect(result.isError, text).not.toBe(true);
    return text;
  } finally {
    await client.close();
    await server.close();
  }
}

// ── jamf_docs_search ────────────────────────────────────────────────────────

describe('jamf_docs_search', () => {
  it('escapes the query it echoes above its results, full and compact', async () => {
    const { ctx } = searchUpstream({ clusteredSearch: () => [PRESTAGE] });

    const full = await callSearch(ctx, { query: 'prestage <b>_x_</b>' });
    const compact = await callSearch(ctx, { query: 'prestage <b>_x_</b>', outputMode: 'compact' });

    expect(full.text).toContain('# Search Results for "prestage \\<b\\>\\_x\\_\\</b\\>"\n');
    expect(compact.text).toContain('## "prestage \\<b\\>\\_x\\_\\</b\\>" (');
  });

  it('escapes the query it found nothing for', async () => {
    const { ctx } = searchUpstream();

    const reply = await callSearch(ctx, { query: 'zzqx <img src=x> [y](https://evil.example)' });

    expect(reply.text).toContain('No results found for "zzqx \\<img src=x\\> \\[y\\]\\(https://evil.example\\)"');
  });

  it('escapes the phrases its Query Note quotes', async () => {
    const { ctx } = searchUpstream({
      clusteredSearch: request => request.query === '「pre_stage*」' ? [PRESTAGE] : [],
    });

    const reply = await callSearch(ctx, { query: '「pre_stage*」', language: 'ja-JP' });

    expect(reply.text).toContain('> **Query Note:** No page has 「pre\\_stage\\*」 as written');
  });

  it('writes each suggestion as a code span a backtick in it cannot end', () => {
    const markdown = formatSearchSuggestions('a `b` <c>', {
      simplifiedQuery: 'a `b`',
      alternativeKeywords: ['x`y'],
      suggestedTopics: [],
      tips: [],
    });

    expect(markdown).toContain('No results found for "a \\`b\\` \\<c\\>"');
    expect(markdown).toContain('**Try simpler query**: `` a `b` ``');
    expect(markdown).toContain('**Alternative keywords**: ``x`y``');
  });
});

// ── jamf_docs_glossary_lookup ───────────────────────────────────────────────

const GLOSSARY_MAP: FtMapInfo = {
  id: GLOSSARY_MAP_ID,
  title: 'Jamf Platform Technical Glossary',
  mapApiEndpoint: `/api/khub/maps/${GLOSSARY_MAP_ID}`,
  metadata: [
    { key: 'version_bundle_stem', label: 'version_bundle_stem', values: ['jamf-technical-glossary'] },
    { key: 'ft:locale', label: 'ft:locale', values: ['en-US'] },
  ],
};

const URL_BASE = 'https://learn.jamf.com/r/en-US/jamf-technical-glossary';

/** 96 characters, then an escaped star: the 97th character is its backslash. */
const CUT_IN_ESCAPE = `${'a'.repeat(96)}\\*star\\* and the rest of the definition.`;
/** A link whose destination runs past the 97th character. */
const CUT_IN_LINK = `${'Word '.repeat(16)}[Policies](${URL_BASE}/Policies) and the rest of the definition.`;

function glossary(provided: GlossaryLookupResult | null): ServerContext {
  const cache = createMockCache();
  return createMockContext({
    cache,
    mapsRegistry: new MapsRegistry(cache, async () => await Promise.resolve([GLOSSARY_MAP])),
    glossaryProvider: { lookup: async () => await Promise.resolve(provided) },
  });
}

async function lookup(ctx: ServerContext, args: Record<string, unknown>): Promise<string> {
  return await call(server => { registerGlossaryLookupTool(server, ctx); }, 'jamf_docs_glossary_lookup', args);
}

describe('jamf_docs_glossary_lookup', () => {
  const ANSWER: GlossaryLookupResult = {
    entries: [
      { term: 'MDM', definition: CUT_IN_ESCAPE, url: `${URL_BASE}/MDM`, product: 'Jamf <b>Pro</b>' },
      { term: 'Policy', definition: CUT_IN_LINK, url: `${URL_BASE}/Policy` },
    ],
    totalMatches: 2,
    tokenInfo: { tokenCount: 100, truncated: false, maxTokens: 5000 },
    incomplete: { unfetched: [{ term: 'device_enrollment', url: '' }], message: 'One entry could not be fetched.' },
  };

  it('escapes the term it echoes and an entry\'s product, and writes an entry with no url as text', async () => {
    const text = await lookup(glossary(ANSWER), { term: 'MDM <b>_x_</b>' });

    expect(text).toContain('# Glossary Lookup: "MDM \\<b\\>\\_x\\_\\</b\\>"\n');
    expect(text).toContain('**Product**: Jamf \\<b\\>Pro\\</b\\> | ');
    expect(text).toContain('> Not fetched: device\\_enrollment\n');
    expect(text).not.toContain('](#)');
  });

  it('cuts a compact preview before a construct it would split', async () => {
    const text = await lookup(glossary(ANSWER), { term: 'MDM <b>_x_</b>', outputMode: 'compact' });

    expect(text).toContain('## Glossary: "MDM \\<b\\>\\_x\\_\\</b\\>" (2 matches)');
    expect(text).toContain(`1. **MDM** - ${'a'.repeat(96)}...\n`);
    expect(text).toContain(`2. **Policy** - ${'Word '.repeat(16).trimEnd()}...\n`);
  });

  it('cuts before a link whose label is an image, wherever in it the cut falls', async () => {
    const lead = 'Word '.repeat(12);
    const linkedImage = `[![Gear](https://a.io/g.png)](${URL_BASE}/Settings) and the rest of the definition.`;
    const answer: GlossaryLookupResult = {
      entries: [
        // The 97th character falls in the link's destination, after the image.
        { term: 'Gear', definition: `${lead}${linkedImage}`, url: `${URL_BASE}/Gear` },
        // And in the image's own destination.
        { term: 'Cog', definition: `${'Word '.repeat(15)}${linkedImage}`, url: `${URL_BASE}/Cog` },
      ],
      totalMatches: 2,
      tokenInfo: { tokenCount: 100, truncated: false, maxTokens: 5000 },
    };

    const text = await lookup(glossary(answer), { term: 'gear', outputMode: 'compact' });

    expect(text).toContain(`1. **Gear** - ${lead.trimEnd()}...\n`);
    expect(text).toContain(`2. **Cog** - ${'Word '.repeat(15).trimEnd()}...\n`);
  });

  it('escapes the term it found nothing for', async () => {
    const text = await lookup(glossary(null), { term: 'zzqx <b>_y_</b>' });

    expect(text).toContain('No glossary entries found for "zzqx \\<b\\>\\_y\\_\\</b\\>".');
  });
});

// ── jamf_docs_get_toc ───────────────────────────────────────────────────────

describe('jamf_docs_get_toc on a static source', () => {
  it('lists a heading that has no page of its own as text, and its pages as links', async () => {
    const origin = STATIC_DOC_SOURCES['jamf-concepts'].baseUrl;
    const child = `${origin}/en/guides/ai-governance/enforcement-with-jamf-extender`;
    const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset>${
      [`${origin}/en`, `${origin}/en/guides`, child]
        .map(loc => `<url><loc>${loc}</loc></url>`).join('')
    }</urlset>`;
    const http: HttpClient = {
      getText: async (url) => {
        if (url === `${origin}/sitemap.xml`) { return await Promise.resolve(sitemap); }
        throw new HttpError(404, 'Not Found', url);
      },
      getJson: async (url) => await Promise.reject(new HttpError(404, 'Not Found', url)),
      postJson: async (url) => await Promise.reject(new HttpError(404, 'Not Found', url)),
    };
    const ctx = createMockContext({ http, mapsRegistry: createStubMapsRegistry([]) });

    const text = await call(server => { registerGetTocTool(server, ctx); }, 'jamf_docs_get_toc', {
      publication: 'jamf-concepts-guides',
    });

    expect(text).not.toContain('](#)');
    expect(text).toMatch(/^- AI Governance$/m);
    expect(text).toContain(`  - [Enforcement with Jamf Extender](${child}/)`);
  });
});
