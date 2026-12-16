/**
 * `jamf-docs://image/{sha}.{ext}` — one image an article carries inline.
 *
 * An article's markdown names its images by this URI rather than carrying
 * their base64 (`services/inline-images.ts`), so this read is what turns a
 * name back into an image. The MCP App calls it through its host; any client
 * that reads resources can.
 *
 * The address is the SHA-256 of the image's own bytes, so it names one image
 * for good: the body is `blob`, base64, with the media type the extension
 * gives, and the read is cacheable for as long as a client likes.
 */

import { ResourceNotFoundError, ResourceTemplate, type McpServer } from '@modelcontextprotocol/server';
import type { ServerContext } from '../types/context.js';
import {
  IMAGE_URI_PREFIX,
  imageStoreFor,
  inlineImageMimeType,
  inlineImageUri,
  parseInlineImageUri,
  readInlineImage,
  storeInlineImages,
  type ImageStore,
  type InlineImage,
  type InlineImageExt,
} from '../services/inline-images.js';
import { fetchTopicContent } from '../services/ft-client.js';

/**
 * The template clients list this resource under.
 *
 * Spelled with both parts so a client can see the shape of an address it is
 * handed, rather than as one opaque variable. A read may carry a query as
 * well — see {@link recoveryHints} — which this template matches into `ext`
 * and nothing reads from there: the handler parses the URI itself, strictly,
 * because what it parses is used as a store key.
 */
const IMAGE_TEMPLATE = `${IMAGE_URI_PREFIX}{sha}.{ext}`;

/**
 * Where a miss can be recovered from: the Fluid Topics topic whose body
 * inlined the image, as `mapId` and `contentId`.
 *
 * The hints are on the read, not in the markdown's ref. A ref is read by a
 * model as well as by a client, and is charged against `maxTokens` wherever
 * it appears — a 64-digit digest is about 25 tokens, and a pair would be
 * another 30 on every image of every article. The client that reads an image
 * is showing an article it already holds, so it knows the pair without being
 * told it again.
 *
 * Only the pair: the recovery fetch asks Fluid Topics for the topic those two
 * ids name, and builds that request itself. No URL from the read is ever
 * fetched, so there is no address a caller can aim this at.
 */
interface RecoveryHints {
  mapId: string;
  contentId: string;
}

/**
 * The pair a read names, when it names a usable one. Held to the bounds the
 * article tools hold `mapId` and `contentId` to (`schemas/index.ts`): these
 * reach an upstream request, and a resource URI is validated nowhere else.
 */
function recoveryHints(uri: URL): RecoveryHints | null {
  const mapId = uri.searchParams.get('mapId') ?? '';
  const contentId = uri.searchParams.get('contentId') ?? '';
  const named = (id: string): boolean => id.length <= 200 && /^[a-zA-Z0-9_~-]+$/.test(id);
  return named(mapId) && named(contentId) ? { mapId, contentId } : null;
}

/**
 * Register the inline-image resource.
 *
 * `list: undefined` because the set of images is the set of articles anyone
 * has read: it is unbounded, changes with every fetch, and a client has no
 * use for it — it reads the refs out of the article it is showing.
 */
export function registerInlineImageResource(server: McpServer, ctx: ServerContext): void {
  server.registerResource(
    'inline-image',
    new ResourceTemplate(IMAGE_TEMPLATE, { list: undefined }),
    {
      title: 'Inline Article Image',
      description:
        'One image an article carries inline, by the SHA-256 of its bytes: the address '
        + 'jamf_docs_get_article writes in the markdown as `![alt](jamf-docs://image/{sha256}.{ext})`, '
        + 'where {ext} is png, jpeg, gif or webp. The body is the image itself, base64 in `blob`. '
        + 'Read it to show an article\'s screenshots and icons; there is nothing in an image for a model '
        + 'to read, so a text-only client can leave every one of them unread and lose nothing but the '
        + 'pictures. A read may carry `?mapId=…&contentId=…`, the article the ref was found in, which '
        + 'lets an image the server no longer holds be fetched again from that article.',
      mimeType: 'application/octet-stream',
    },
    async (uri) => {
      const address = parseInlineImageUri(uri.href);
      if (address === null) {
        // Not a resource of this server at all, rather than one it has lost:
        // the digest or the extension is not the shape every ref is written
        // in, so no image was ever stored under it.
        throw new ResourceNotFoundError(
          uri.href,
          'An inline image is addressed as jamf-docs://image/{64 lowercase hex digits}.{png|jpeg|gif|webp},'
          + ' as jamf_docs_get_article writes it in an article\'s markdown.',
        );
      }

      const store = imageStoreFor(ctx);
      const image = await readInlineImage(store, address.sha, address.ext)
        ?? await recover(ctx, store, uri, address);
      if (image === null) {
        throw new ResourceNotFoundError(
          uri.href,
          'This server no longer holds that image. Fetch the article again with jamf_docs_get_article:'
          + ' its reply names the images it holds now.',
        );
      }

      return {
        contents: [{
          uri: inlineImageUri(image.sha, image.ext),
          mimeType: inlineImageMimeType(image.ext),
          blob: image.base64,
        }],
      };
    },
  );
}

/**
 * The image a miss names, fetched again from the article the read says it
 * came from, and stored so the next read is a hit. `null` when the read names
 * no article, the fetch fails, or that article no longer holds the image.
 *
 * Worth doing because the two halves expire apart: an article is cached for
 * `cacheTtl.article` and its images for the longest TTL configured, and a host
 * application's own store can lose an entry for reasons core knows nothing
 * about. Without this a reader of a cached article would see the image vanish
 * and have no way to ask for it back.
 */
async function recover(
  ctx: ServerContext,
  store: ImageStore,
  uri: URL,
  address: { sha: string; ext: InlineImageExt },
): Promise<InlineImage | null> {
  const hints = recoveryHints(uri);
  if (hints === null) {
    return null;
  }
  const log = ctx.logger.createLogger('inline-images');
  try {
    // Storing is the point: `storeInlineImages` puts every image of that body
    // back, this one among them, and the read below then finds it. The
    // rewritten markup is thrown away — the article's own markdown is cached
    // apart from this and is not being rebuilt here.
    const html = await fetchTopicContent(ctx.http, hints.mapId, hints.contentId);
    await storeInlineImages(store, html);
  } catch (error) {
    log.warning(
      `Could not fetch ${hints.mapId}/${hints.contentId} to recover the image ${address.sha}.${address.ext}:`
      + ` ${String(error)}`,
    );
    return null;
  }
  return await readInlineImage(store, address.sha, address.ext);
}
