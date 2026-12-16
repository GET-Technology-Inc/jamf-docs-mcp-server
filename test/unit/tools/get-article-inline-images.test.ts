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
import { registerGetArticleTool } from '../../../src/core/tools/get-article.js';
import { registerInlineImageResource } from '../../../src/core/resources/inline-image.js';
import { estimateTokens } from '../../../src/core/services/tokenizer.js';
import { createMockContext } from '../../helpers/mock-context.js';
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
