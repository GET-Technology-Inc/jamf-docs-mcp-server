/**
 * The whole loop a reader of an article's images goes through, end to end:
 * `jamf_docs_get_article` names each inline image, and `resources/read`
 * answers that name with the image.
 *
 * Driven through the registered tool and the registered resource on one
 * server — real article-service, parser, store and formatter, HTTP mocked
 * underneath — because the two halves are only worth anything together. Until
 * 6.2.1 the base64 went into the markdown whole (196 MB of it across one
 * scan); 6.2.1 wrote `(image)` and dropped the bytes, so a reader of the MCP
 * App saw no screenshots and had no way to ask for them.
 *
 * Fixtures are test/helpers/article-upstream.ts's live payloads, with an
 * image inlined into a topic body the way Fluid Topics inlines one.
 */

import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';

vi.mock('../../../src/core/http-client.js', async () => {
  const actual = await import('../../../src/core/http-client.js');
  return {
    ...actual,
    httpGetJson: vi.fn(),
    httpGetText: vi.fn(),
    httpPostJson: vi.fn(),
  };
});

import { McpServer } from '@modelcontextprotocol/server';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { httpGetJson, httpGetText } from '../../../src/core/http-client.js';
import { createMcpServer } from '../../../src/core/create-server.js';
import { registerGetArticleTool } from '../../../src/core/tools/get-article.js';
import { registerInlineImageResource } from '../../../src/core/resources/inline-image.js';
import { estimateTokens } from '../../../src/core/services/tokenizer.js';
import { createMockCache, createMockContext, createMockLogger } from '../../helpers/mock-context.js';
import type { CacheProvider, LoggerFactory } from '../../../src/core/services/interfaces/index.js';
import { CCP, CCP_URL, POLICIES, POLICIES_URL, PRO_MAP, articleUpstream, resolveFixtureUrl } from '../../helpers/article-upstream.js';
import type { ServerContext } from '../../../src/core/types/context.js';

const mockedGetJson = vi.mocked(httpGetJson);
const mockedGetText = vi.mocked(httpGetText);

/** A 1x1 PNG, as Fluid Topics inlines an icon, and the digest of its bytes. */
const PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const PNG_SHA = '497790947d4666760ce38f3c00e852c71fdb66cae849bae8e9ede352719e1581';
const REF = `jamf-docs://image/${PNG_SHA}.png`;

/** An SVG, which keeps the placeholder: markup, not bytes to hand a host. */
const SVG = 'data:image/svg+xml;base64,PHN2Zy8+';

/** A topic body with the icon inlined twice and an SVG beside it. */
const BODY = '<div class="content-locale-en-US"><div class="body conbody">'
  + `<p class="p">You must click Expand <img class="image" src="data:image/png;base64,${PNG_BASE64}" alt="Expand"> next to an item.</p>`
  + `<p class="p">Then Collapse <img class="image" src="data:image/png;base64,${PNG_BASE64}"> and <img src="${SVG}" alt="Logo">.</p>`
  + '</div></div>';

interface TextContent { type: 'text'; text: string }

let ctx: ServerContext;
let server: McpServer;
let client: Client;

beforeAll(async () => {
  ctx = createMockContext();
  ctx.topicResolver.resolve = vi.fn(resolveFixtureUrl);
  server = new McpServer({ name: 'test-server', version: '0.0.1' });
  registerGetArticleTool(server, ctx);
  registerInlineImageResource(server, ctx);

  client = new Client({ name: 'test-client', version: '0.0.1' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  // Listing the tools first is what makes the client check every
  // `structuredContent` against the published outputSchema.
  await client.listTools();
});

afterAll(async () => {
  await client.close();
  await server.close();
});

beforeEach(async () => {
  vi.clearAllMocks();
  await ctx.cache.clear();
  const upstream = articleUpstream({ [POLICIES]: BODY });
  mockedGetJson.mockImplementation(upstream.getJson);
  mockedGetText.mockImplementation(upstream.getText);
});

/** The markdown channel of a `jamf_docs_get_article` call. */
async function getArticle(args: Record<string, unknown>): Promise<string> {
  const result = await client.callTool({ name: 'jamf_docs_get_article', arguments: args });
  return (result.content[0] as TextContent).text;
}

describe('an article that carries images inline', () => {
  it('names each one, and the name is the image', async () => {
    const markdown = await getArticle({ url: POLICIES_URL });

    expect(markdown).toContain(`You must click Expand ![Expand](${REF}) next to an item.`);
    // No alt text, as the second copy has none, and still the same image.
    expect(markdown).toContain(`Then Collapse ![](${REF})`);
    expect(markdown).not.toContain('base64');

    const image = await client.readResource({ uri: `${REF}?mapId=${PRO_MAP}&contentId=${POLICIES}` });
    expect(image.contents).toEqual([{ uri: REF, mimeType: 'image/png', blob: PNG_BASE64 }]);
  });

  it('keeps the placeholder for an image it does not hold', async () => {
    const markdown = await getArticle({ url: POLICIES_URL });

    expect(markdown).toContain('(image: Logo)');
    expect(markdown).not.toContain('svg');
  });

  it('serves the images of an article answered from the cache', async () => {
    await getArticle({ url: POLICIES_URL });
    const fetches = mockedGetText.mock.calls.length;

    const again = await getArticle({ url: POLICIES_URL });

    expect(again).toContain(`![Expand](${REF})`);
    expect(mockedGetText.mock.calls).toHaveLength(fetches);
    const image = await client.readResource({ uri: REF });
    expect(image.contents).toEqual([{ uri: REF, mimeType: 'image/png', blob: PNG_BASE64 }]);
  });

  it('charges the refs against maxTokens, as it charged the placeholders', async () => {
    // A ref is about 25 tokens where `(image)` was 3. What must hold is that
    // the count describes the reply that was sent and the reply keeps to its
    // budget — `tokenInfo` is what a caller lowers `maxTokens` by.
    const result = await client.callTool({
      name: 'jamf_docs_get_article',
      arguments: { url: POLICIES_URL, maxTokens: 100, responseFormat: 'json' },
    });
    const body = JSON.parse((result.content[0] as TextContent).text) as {
      content: string;
      tokenInfo: { tokenCount: number; maxTokens: number; truncated: boolean };
    };

    expect(body.content).toContain(`![Expand](${REF})`);
    expect(body.content).not.toContain('base64');
    expect(body.tokenInfo.maxTokens).toBe(100);
    expect(body.tokenInfo.tokenCount).toBeLessThanOrEqual(100);
    expect(body.tokenInfo.tokenCount).toBeGreaterThanOrEqual(estimateTokens(body.content));
  });
});

/**
 * A store that takes every write and keeps nothing: the failure a `try/catch`
 * cannot see at all, and the one a cache full to its own ceiling shows.
 */
function forgetful(): CacheProvider {
  const cache = createMockCache();
  vi.mocked(cache.get).mockResolvedValue(null);
  return cache;
}

/** A store whose writes fail: a full disk, a quota, a read-only volume. */
function failing(): CacheProvider {
  const cache = createMockCache();
  vi.mocked(cache.set).mockRejectedValue(new Error('ENOSPC: no space left on device'));
  return cache;
}

describe('an article whose images the store will not keep', () => {
  /**
   * Driven through `createMcpServer`, because that is the only place
   * `ctx.cache` is guarded (`services/cache-guard.ts`) and the guard is what
   * makes this worth a test of its own: its `set` never throws — it logs and
   * returns, so that nothing a cache does can fail a reply — so on the path
   * every server with no `imageProvider` takes, a write that never landed is
   * invisible to the code that writes the ref. A ref written anyway names an
   * image `resources/read` answers `ResourceNotFoundError` for, for a whole
   * article TTL, and there is no recovering from it: the next parse writes
   * through the same store.
   */
  async function serve(cache: CacheProvider): Promise<{
    markdown: (url: string) => Promise<string>;
    read: (uri: string) => Promise<unknown>;
    warnings: string[];
    close: () => Promise<void>;
  }> {
    const warnings: string[] = [];
    const logger: LoggerFactory = {
      createLogger: (name: string) => ({
        ...createMockLogger(),
        warning: (message: unknown) => { warnings.push(`${name}: ${String(message)}`); },
      }),
    };
    const storeCtx = createMockContext({ cache, logger });
    storeCtx.topicResolver.resolve = vi.fn(resolveFixtureUrl);
    const storeServer = createMcpServer(storeCtx);
    const storeClient = new Client({ name: 'test-client', version: '0.0.1' });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([storeServer.connect(serverTransport), storeClient.connect(clientTransport)]);
    return {
      markdown: async (url: string) => {
        const result = await storeClient.callTool({ name: 'jamf_docs_get_article', arguments: { url } });
        return (result.content[0] as TextContent).text;
      },
      read: async (uri: string) => await storeClient.readResource({ uri }),
      warnings,
      close: async () => { await storeClient.close(); await storeServer.close(); },
    };
  }

  it.each([
    // The two reach the ref-writing code identically, which is the whole
    // point: the guard turns a rejected write into a logged one, so what keeps
    // the placeholder is the read-back, not a `catch`.
    ['refuses the write', failing, [expect.stringContaining('Cache write failed (inline-image)')]],
    ['takes the write and keeps nothing', forgetful, []],
  ])('keeps the placeholder when the store %s', async (_label, cache, cacheSaid) => {
    const { markdown, read, warnings, close } = await serve(cache());
    try {
      const article = await markdown(POLICIES_URL);

      // What a reader gets is what every inline image got in 6.2.1: named,
      // not shown. Five tokens of honest placeholder rather than 25 of a
      // digest nothing can resolve.
      expect(article).toContain('You must click Expand (image: Expand) next to an item.');
      expect(article).toContain('Then Collapse (image)');
      expect(article).not.toContain('jamf-docs://image/');
      expect(article).not.toContain('base64');
      await expect(read(REF)).rejects.toThrow(/no longer holds that image/);
      expect(warnings.filter(line => line.startsWith('inline-images: ')))
        .toEqual([expect.stringContaining(`The store did not keep the inline image ${PNG_SHA}.png`)]);
      // Each layer says its own half: the guard that the write failed, this
      // that the image is named rather than shown.
      expect(warnings.filter(line => line.startsWith('cache: ') && line.includes('(inline-image)')))
        .toEqual(cacheSaid);
    } finally {
      await close();
    }
  });

  it('shows them, and says nothing, when the store does keep them', async () => {
    // The control: the same server over a cache that behaves answers with refs
    // and warns about nothing, so the two cases above are the store's doing.
    const { markdown, read, warnings, close } = await serve(createMockCache());
    try {
      expect(await markdown(POLICIES_URL)).toContain(`![Expand](${REF})`);
      await expect(read(REF)).resolves.toMatchObject({
        contents: [{ uri: REF, mimeType: 'image/png', blob: PNG_BASE64 }],
      });
      expect(warnings).toEqual([]);
    } finally {
      await close();
    }
  });
});

describe('an article that carries none', () => {
  it('is returned exactly as it was before images were kept', async () => {
    const markdown = await getArticle({ url: CCP_URL });

    expect(markdown).not.toContain('jamf-docs://image/');
    expect(markdown).toContain('Configuration profiles are XML files');
    // Nothing was stored for it: the parse was not even run over the body.
    await expect(client.readResource({ uri: `jamf-docs://image/${'b'.repeat(64)}.png` }))
      .rejects.toThrow(/no longer holds that image/);
    expect(mockedGetText.mock.calls.map(call => call[0])).toEqual([
      expect.stringContaining(`${PRO_MAP}/topics/${CCP}/content`),
    ]);
  });
});
