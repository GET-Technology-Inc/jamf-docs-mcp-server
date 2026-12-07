/**
 * `query` as a client sees it, over MCP, on both article tools.
 *
 * The tools are driven end to end — real article service, parser, selector
 * and formatter, the Fluid Topics fixtures underneath — because the parts
 * that can drift are the wiring: a `query` the schema takes but the service
 * never receives, passages chosen but not published, or the formatter
 * printing its own "Available Sections" list under the one the reply already
 * carries.
 *
 * The fixture is Computer Configuration Profiles, four paragraphs and no
 * heading, which is the shape 29 of 30 sampled Jamf Pro topics have. Passages
 * are capped at half the budget, so `maxTokens: 300` makes each paragraph its
 * own passage.
 */

import { describe, it, expect, vi } from 'vitest';
import { McpServer } from '@modelcontextprotocol/server';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { registerGetArticleTool } from '../../../src/core/tools/get-article.js';
import { registerBatchGetArticlesTool } from '../../../src/core/tools/batch-get-articles.js';
import { createMockContext } from '../../helpers/mock-context.js';
import { CCP, CCP_URL, PRO_MAP, articleUpstream, resolveFixtureUrl } from '../../helpers/article-upstream.js';
import type { HttpClient } from '../../../src/core/http-client.js';
import type { ServerContext } from '../../../src/core/types/context.js';

interface TextContent { type: 'text'; text: string }
type Row = Record<string, unknown>;

function context(): ServerContext {
  const upstream = articleUpstream();
  const http: HttpClient = {
    getJson: async <T>(url: string) => await upstream.getJson(url) as T,
    getText: upstream.getText,
    postJson: async url => await Promise.reject(new Error(`offline: no fixture for ${url}`)),
  };
  const ctx = createMockContext({ http });
  ctx.topicResolver.resolve = vi.fn(resolveFixtureUrl);
  return ctx;
}

async function callTool(name: string, args: Row): Promise<{ text: string; sc: Row }> {
  const server = new McpServer({ name: 'test-server', version: '0.0.1' });
  registerGetArticleTool(server, context());
  registerBatchGetArticlesTool(server, context());
  const client = new Client({ name: 'test-client', version: '0.0.1' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  try {
    // Listed first, so the client checks structuredContent against the
    // published outputSchema and rejects a reply that does not match it.
    await client.listTools();
    const result = await client.callTool({ name, arguments: args });
    const { text } = result.content[0] as TextContent;
    expect(result.isError, text).not.toBe(true);
    return { text, sc: (result.structuredContent ?? {}) as Row };
  } finally {
    await client.close();
    await server.close();
  }
}

const SELF_SERVICE = 'make it available in Self Service';
const FIRST_PARAGRAPH = 'XML files';

describe('jamf_docs_get_article with a query', () => {
  it('answers with the passage that matches, not the top of the article', async () => {
    const { text, sc } = await callTool('jamf_docs_get_article', {
      url: CCP_URL,
      query: 'distribute a profile in Self Service',
      maxTokens: 200,
    });

    expect(text).toContain(SELF_SERVICE);
    expect(text).not.toContain(FIRST_PARAGRAPH);
    expect(text).toContain('*Passages matching "distribute a profile in Self Service":*');
    expect(sc.passages).toEqual([
      { title: 'Computer Configuration Profiles', tokenCount: expect.any(Number) },
    ]);
  });

  it('publishes the passages on the JSON channel too', async () => {
    const { text, sc } = await callTool('jamf_docs_get_article', {
      mapId: PRO_MAP,
      contentId: CCP,
      query: 'distribute in Self Service',
      maxTokens: 300,
      responseFormat: 'json',
    });

    const json = JSON.parse(text) as { content: string; passages: Row[] };
    expect(json.content).toContain(SELF_SERVICE);
    expect(json.passages).toHaveLength(1);
    expect(sc.passages).toEqual(json.passages);
  });

  it('does not print the sections list twice', async () => {
    const { text } = await callTool('jamf_docs_get_article', {
      url: CCP_URL,
      query: 'distribute in Self Service',
      maxTokens: 300,
    });

    expect(text).not.toContain('## Available Sections');
  });

  it('says so, and returns the article, when nothing matches', async () => {
    const { text, sc } = await callTool('jamf_docs_get_article', {
      url: CCP_URL,
      query: 'FileVault recovery key escrow',
    });

    expect(text).toContain('*Nothing in this article matches "FileVault recovery key escrow"');
    expect(text).toContain(FIRST_PARAGRAPH);
    expect(sc.passages).toEqual([]);
  });

  it('keeps `section` in charge, and says the query was not used', async () => {
    const { text, sc } = await callTool('jamf_docs_get_article', {
      url: CCP_URL,
      section: 'Nonexistent Zzz',
      query: 'distribute in Self Service',
    });

    expect(text).toContain('*Section "Nonexistent Zzz" not found.*');
    expect(text).toContain('`query` was not used: `section` already names what to return.');
    expect(sc.passages).toBeUndefined();
  });

  it('refuses a query longer than the bound', async () => {
    const server = new McpServer({ name: 'test-server', version: '0.0.1' });
    registerGetArticleTool(server, context());
    const client = new Client({ name: 'test-client', version: '0.0.1' });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
    try {
      const result = await client.callTool({
        name: 'jamf_docs_get_article',
        arguments: { url: CCP_URL, query: 'a'.repeat(201) },
      });
      expect(result.isError).toBe(true);
      expect((result.content[0] as TextContent).text).toContain('200 characters');
    } finally {
      await client.close();
      await server.close();
    }
  });
});

describe('jamf_docs_batch_get_articles with a query', () => {
  it('answers each article with the passages that match', async () => {
    const { text } = await callTool('jamf_docs_batch_get_articles', {
      urls: [CCP_URL],
      query: 'distribute in Self Service',
      maxTokens: 400,
    });

    expect(text).toContain('*Passages matching "distribute in Self Service":*');
    expect(text).toContain(SELF_SERVICE);
    expect(text).not.toContain(FIRST_PARAGRAPH);
  });
});
