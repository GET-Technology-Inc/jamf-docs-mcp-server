/**
 * Reading one of an article's inline images back:
 * `jamf-docs://image/{sha}.{ext}`.
 *
 * Driven through a real `McpServer` and client rather than by calling the
 * handler, because half of what is asserted here belongs to the registration:
 * the template has to match a uri that carries recovery hints as a query, and
 * an address this server never writes has to come back as an error a client
 * can tell from an empty image.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { McpServer } from '@modelcontextprotocol/server';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';

import { registerInlineImageResource } from '../../../src/core/resources/inline-image.js';
import {
  IMAGE_URI_PREFIX,
  imageStoreFor,
  storeInlineImages,
} from '../../../src/core/services/inline-images.js';
import type { ServerContext } from '../../../src/core/types/context.js';
import { createMockContext } from '../../helpers/mock-context.js';

/** A 1x1 PNG, as Fluid Topics inlines an icon, and its digest. */
const PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const PNG_SHA = '497790947d4666760ce38f3c00e852c71fdb66cae849bae8e9ede352719e1581';
const URI = `${IMAGE_URI_PREFIX}${PNG_SHA}.png`;

/** The topic the image was inlined on, as the recovery fetch asks for it. */
const MAP_ID = 'FtEgPHSd28ZhPyLlTkrYTA';
const CONTENT_ID = 'Smart_Groups';
const BODY = `<div class="content-locale-en-US"><p>Click <img src="data:image/png;base64,${PNG_BASE64}" alt="Gear"></p></div>`;

let ctx: ServerContext;
let server: McpServer;
let client: Client;
/** Every url the recovery fetch asked for. */
let fetched: string[];

beforeAll(async () => {
  ctx = createMockContext();
  fetched = [];
  ctx.http = {
    ...ctx.http,
    getText: async (url: string) => {
      fetched.push(url);
      await Promise.resolve();
      if (!url.includes(MAP_ID) || !url.includes(CONTENT_ID)) {
        throw new Error(`HTTP 404 Not Found: ${url}`);
      }
      return BODY;
    },
  };

  server = new McpServer({ name: 'test', version: '0.0.1' });
  registerInlineImageResource(server, ctx);

  client = new Client({ name: 'test-client', version: '0.0.1' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
});

afterAll(async () => {
  await client.close();
  await server.close();
});

beforeEach(async () => {
  await ctx.cache.clear();
  fetched = [];
});

/** The first content of a read, as a plain object. */
async function read(uri: string): Promise<Record<string, unknown>> {
  const result = await client.readResource({ uri });
  return { ...result.contents.at(0) };
}

describe('an image the server holds', () => {
  beforeEach(async () => {
    await storeInlineImages(imageStoreFor(ctx), BODY);
  });

  it('is served as its own bytes, under the address the markdown names', async () => {
    expect(await read(URI)).toEqual({
      uri: URI,
      mimeType: 'image/png',
      blob: PNG_BASE64,
    });
    expect(fetched).toEqual([]);
  });

  it('is served for a read that carries the article it was found in', async () => {
    // The template must match a uri with a query, and the answer must be
    // addressed by the ref alone: the hints are for recovery, not identity.
    expect(await read(`${URI}?mapId=${MAP_ID}&contentId=${CONTENT_ID}`)).toEqual({
      uri: URI,
      mimeType: 'image/png',
      blob: PNG_BASE64,
    });
    expect(fetched).toEqual([]);
  });
});

describe('an image the server no longer holds', () => {
  it('is fetched again from the article a read names, and then kept', async () => {
    const recovered = await read(`${URI}?mapId=${MAP_ID}&contentId=${CONTENT_ID}`);

    expect(recovered).toEqual({ uri: URI, mimeType: 'image/png', blob: PNG_BASE64 });
    expect(fetched).toEqual([expect.stringContaining(`${MAP_ID}/topics/${CONTENT_ID}/content`)]);

    // Kept, so the next read of the same image asks the upstream for nothing.
    fetched = [];
    expect(await read(URI)).toEqual({ uri: URI, mimeType: 'image/png', blob: PNG_BASE64 });
    expect(fetched).toEqual([]);
  });

  it('is an error naming the tool that would name it again, when a read carries no article', async () => {
    await expect(read(URI)).rejects.toThrow(/jamf_docs_get_article/);
    expect(fetched).toEqual([]);
  });

  it('is an error when the article a read names does not hold it either', async () => {
    const other = `${IMAGE_URI_PREFIX}${'a'.repeat(64)}.png`;

    await expect(read(`${other}?mapId=${MAP_ID}&contentId=${CONTENT_ID}`))
      .rejects.toThrow(/no longer holds that image/);
    expect(fetched).toHaveLength(1);
  });

  it('is an error when the article cannot be fetched at all', async () => {
    await expect(read(`${URI}?mapId=Missing&contentId=Gone`)).rejects.toThrow(/no longer holds that image/);
    expect(fetched).toHaveLength(1);
  });
});

describe('an address this server never writes', () => {
  it('is an error that spells the shape of one it does, and fetches nothing', async () => {
    for (const uri of [
      `${IMAGE_URI_PREFIX}${PNG_SHA.toUpperCase()}.png`,
      `${IMAGE_URI_PREFIX}${PNG_SHA}.svg`,
      `${IMAGE_URI_PREFIX}${PNG_SHA.slice(0, 10)}.png`,
    ]) {
      await expect(read(uri)).rejects.toThrow(/64 lowercase hex digits/);
    }
    expect(fetched).toEqual([]);
  });

  it('is not recovered from, however the read is addressed', async () => {
    // An invalid address is answered before the hints are so much as read: it
    // names no image, so there is nothing a fetch could be looking for.
    await expect(read(`${IMAGE_URI_PREFIX}${PNG_SHA}.svg?mapId=${MAP_ID}&contentId=${CONTENT_ID}`))
      .rejects.toThrow(/64 lowercase hex digits/);
    expect(fetched).toEqual([]);
  });
});
