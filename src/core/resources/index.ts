/**
 * MCP Resources registration
 *
 * Exposes dynamic reference data for AI clients to read directly
 * without needing to call tools. Data is fetched from the API
 * with fallback to static constants.
 */

import type { McpServer } from '@modelcontextprotocol/server';
import { ProtocolError, ProtocolErrorCode, ResourceTemplate } from '@modelcontextprotocol/server';
import type { ServerContext } from '../types/context.js';
import { CONTENT_LIMITS, JAMF_PRODUCTS, type ProductId } from '../constants.js';
import {
  getProductsResourceData,
  getTopicsResourceData,
  getAvailableVersions
} from '../services/metadata.js';
import { completeProduct } from '../completions.js';
import { readProductToc, TOC_RESOURCE_MAX_TOKENS, type ProductTocBody } from './product-toc.js';
import { failureReason } from '../services/failure-reason.js';
import { registerInlineImageResource } from './inline-image.js';

/**
 * Cache fields for a `resources/read` result that must not be reused.
 *
 * The server configures `resources/read` with a one-hour public hint, which is
 * right for real documentation and wrong for an error body or for data that
 * only exists because the upstream registry was unreachable. A handler-supplied
 * `ttlMs` / `cacheScope` wins over the configured hint, so returning these
 * keeps a transient failure out of shared caches instead of freezing it there
 * for an hour.
 */
const NO_CACHE = { ttlMs: 0, cacheScope: 'private' } as const;

interface ResourceContents {
  // The SDK's read-result type carries an index signature so handlers can
  // supply protocol extras such as the cache fields; mirror it here.
  [key: string]: unknown;
  contents: { uri: string; mimeType: string; text: string }[];
  ttlMs?: number;
  cacheScope?: 'public' | 'private';
}

/**
 * The product a template's `{productId}` names, or the body that says it
 * names none.
 *
 * A `productId` longer than `CONTENT_LIMITS.MAX_PRODUCT_LENGTH` is refused as
 * invalid params, with an error that does not quote it: a body would, in its
 * `uri`, which is the uri read. Until 2026-09-28 it got that body, quoting it
 * twice, whatever its length. Until the same day a key every object has,
 * such as `constructor` or `toString`, was taken for a product too, being
 * `in` JAMF_PRODUCTS: offline, `jamf://products/constructor/versions`
 * answered `"product": "Object"` and versions `[null]`, and its `/toc` an
 * error reading `undefined`.
 */
function validateProductId(
  productId: string | string[] | number | undefined,
  uri: URL
): { valid: true; id: ProductId } | { valid: false; errorResponse: ResourceContents } {
  const productIdStr = String(productId);
  const validIds = Object.keys(JAMF_PRODUCTS).join(', ');
  if (productIdStr.length > CONTENT_LIMITS.MAX_PRODUCT_LENGTH) {
    throw new ProtocolError(
      ProtocolErrorCode.InvalidParams,
      `Product ID must not exceed ${String(CONTENT_LIMITS.MAX_PRODUCT_LENGTH)} characters. Valid products: ${validIds}`
    );
  }
  if (Object.hasOwn(JAMF_PRODUCTS, productIdStr)) {
    return { valid: true, id: productIdStr as ProductId };
  }
  return {
    valid: false,
    errorResponse: {
      contents: [{
        uri: uri.href,
        mimeType: 'text/plain',
        text: `Invalid product ID: "${productIdStr}". Valid products: ${validIds}`,
      }],
      ...NO_CACHE,
    },
  };
}

/**
 * Register all MCP resources
 */
export function registerResources(server: McpServer, ctx: ServerContext): void {
  const log = ctx.logger.createLogger('resources');

  // Products resource - dynamic with fallback
  server.registerResource(
    'products',
    'jamf://products',
    {
      title: 'Jamf Products List',
      // It named four products here, as though they were the list, over a
      // body with every product in JAMF_PRODUCTS.
      description: 'List of all available Jamf products with their IDs and latest versions. Data is fetched dynamically from the API.',
      mimeType: 'application/json'
    },
    async () => {
      const status = { degraded: false };
      const data = await getProductsResourceData(ctx, status);
      return {
        contents: [{
          uri: 'jamf://products',
          mimeType: 'application/json',
          text: JSON.stringify(data, null, 2)
        }],
        // MapsRegistry was unreachable and this is the compiled-in catalogue
        // standing in for it. Let the next read try again rather than freezing
        // the outage into shared caches for an hour.
        ...(status.degraded ? NO_CACHE : {})
      };
    }
  );

  // Topics resource - dynamic with fallback
  server.registerResource(
    'topics',
    'jamf://topics',
    {
      title: 'Jamf Documentation Topics',
      description: 'Topic categories for filtering documentation searches. Combines official TOC structure with curated categories.',
      mimeType: 'application/json'
    },
    // No degradation sink: the topic list is built from compiled-in constants
    // with no upstream call behind it, so it has no fallback to report. The
    // configured one-hour public hint is always the right answer here.
    async () => {
      const data = await getTopicsResourceData(ctx);
      return {
        contents: [{
          uri: 'jamf://topics',
          mimeType: 'application/json',
          text: JSON.stringify(data, null, 2)
        }]
      };
    }
  );

  // Resource template: Product-specific TOC
  server.registerResource(
    'product-toc',
    new ResourceTemplate('jamf://products/{productId}/toc', {
      list: undefined,
      complete: { productId: completeProduct },
    }),
    {
      title: 'Product Table of Contents',
      description: 'The whole table of contents of a Jamf product\'s current documentation (en-US), nested as '
        + `jamf_docs_get_toc returns it in JSON. It holds up to ${String(TOC_RESOURCE_MAX_TOKENS)} tokens of it, counted `
        + 'from entry titles as jamf_docs_get_toc counts maxTokens. That bound is not the size of this body: the JSON, '
        + 'with each entry\'s url and ids, is several times larger. `complete` says whether `toc` is the whole tree; '
        + 'when it is not, `missing` says what is left out and, where jamf_docs_get_toc can return it, which call does. '
        + '`mapId` is the map the entries were read from: with an entry\'s `contentId` it is the pair '
        + 'jamf_docs_get_article fetches that entry by, and a map is one version in one language, so the pair needs '
        + 'nothing else. `mapId` is absent when no one map is known for the entries; each entry\'s `url` still fetches it.',
      mimeType: 'application/json',
    },
    async (uri, { productId }) => {
      const validation = validateProductId(productId, uri);
      if (!validation.valid) {
        return validation.errorResponse;
      }

      // Every page, not the first: see `readProductToc`. A body that is not
      // the whole tree is still what this resource gives for that product
      // until the documentation changes, so it keeps the configured hint.
      let body: ProductTocBody;
      try {
        body = await readProductToc(ctx, validation.id);
      } catch (error) {
        // Worded as jamf_docs_get_toc words it (see failureReason), and
        // thrown as an Error of this server's own. Until 2026-09-28 what
        // readProductToc threw went out as thrown: a provider's message
        // whole, file paths and stack lines included. A TocProvider that
        // rejected with `undefined` or `null` got no answer at all, the read
        // waiting until the client gave up, and one that rejected with an
        // object carrying a numeric `code` got that as the JSON-RPC error
        // code, and its `data`, if it had one, as the error's `data`.
        throw new Error(`Error fetching table of contents: ${failureReason(error)}`, { cause: error });
      }
      return {
        contents: [{
          uri: uri.href,
          mimeType: 'application/json',
          text: JSON.stringify(body, null, 2),
        }],
      };
    }
  );

  // Resource template: Product-specific versions
  server.registerResource(
    'product-versions',
    new ResourceTemplate('jamf://products/{productId}/versions', {
      list: undefined,
      complete: { productId: completeProduct },
    }),
    {
      title: 'Product Documentation Versions',
      description: 'Available documentation versions for a specific Jamf product',
      mimeType: 'application/json',
    },
    async (uri, { productId }) => {
      const validation = validateProductId(productId, uri);
      if (!validation.valid) {
        return validation.errorResponse;
      }

      const status = { degraded: false };
      const versions = await getAvailableVersions(ctx, validation.id, status);
      return {
        contents: [{
          uri: uri.href,
          mimeType: 'application/json',
          text: JSON.stringify({
            product: JAMF_PRODUCTS[validation.id].name,
            productId: validation.id,
            versions,
            latestVersion: JAMF_PRODUCTS[validation.id].latestVersion,
          }, null, 2),
        }],
        // The registry was unreachable and this is the compiled-in fallback,
        // not the real version list. Let the next read try again.
        ...(status.degraded ? NO_CACHE : {}),
      };
    }
  );

  // The images the articles name: see inline-image.ts.
  registerInlineImageResource(server, ctx);

  log.info('Registered resources: jamf://products, jamf://topics, jamf://products/{productId}/toc, jamf://products/{productId}/versions, jamf-docs://image/{sha}.{ext}');
}
