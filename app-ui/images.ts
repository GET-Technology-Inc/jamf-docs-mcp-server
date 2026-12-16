/**
 * The images an article carries inline, fetched and shown.
 *
 * The server writes each one into the markdown as a
 * `jamf-docs://image/{sha256}.{ext}` ref and keeps the bytes
 * (`services/inline-images.ts`), so the renderer emits an `<img>` with no
 * `src` and the address on `data-image`, and this reads that address back
 * through the host (`app.readServerResource`) and sets the `src` to a `data:`
 * url.
 *
 * **A `data:` url, and no `_meta.ui.csp`**, because the MCP Apps
 * specification fixes the policy for a UI resource that declares none
 * (`specification/2026-01-26/apps.mdx`, Resource Format → Host Behavior:
 * "If `ui.csp` is omitted, Host MUST use: … `img-src 'self' data:`; …").
 * `data:` is in that policy and `blob:` is not, so a `data:` url is the one
 * form of the bytes a host is required to render, and declaring a policy of
 * our own would buy nothing.
 *
 * An image read once is held by its ref (see {@link loaded}) and shown again
 * on the next paint without a second read.
 *
 * Written as a module of its own, taking the read as an argument, for the
 * reason escape.ts gives: `app.ts` cannot be imported outside a browser, and
 * this is worth asserting on.
 */

/**
 * What this module needs of an element and of the view it is in.
 *
 * Spelled out rather than taken from the DOM lib because the test program
 * covers src/ as well, where that lib must not be added: it redefines
 * `BufferSource` and `Buffer` in ways the server's own code does not hold to.
 * A real `Element` and a real `NodeList` satisfy these as they stand, and the
 * five members below are all of the document this touches.
 */
export interface ImageElement {
  readonly isConnected: boolean;
  getAttribute: (name: string) => string | null;
  setAttribute: (name: string, value: string) => void;
  removeAttribute: (name: string) => void;
}

/** The painted view, asked once for the images it holds. */
export interface ImageRoot {
  querySelectorAll: (selector: string) => ArrayLike<ImageElement>;
}

/**
 * The part of `IntersectionObserver` this uses, reached through `globalThis`
 * so that a runtime without one is a value check rather than a `typeof` guard
 * against a global the type program may not know.
 */
interface Watcher {
  observe: (target: ImageElement) => void;
  unobserve: (target: ImageElement) => void;
  disconnect: () => void;
}
type WatcherConstructor = new (
  callback: (entries: { isIntersecting: boolean; target: ImageElement }[]) => void,
  options: { rootMargin: string },
) => Watcher;

/** One image, as `resources/read` answers for it. */
export interface ImageBytes {
  mimeType: string;
  /** The image itself, base64. */
  blob: string;
}

/** Read one image by its `jamf-docs://image/…` uri, or answer `null`. */
export type ReadImage = (uri: string) => Promise<ImageBytes | null>;

/**
 * Where the article being shown came from, which a read passes on so that an
 * image the server no longer holds can be fetched again from it
 * (`resources/inline-image.ts`). Omitted when the article names no pair, as
 * a concepts.jamf.com or support.jamf.com page does not.
 */
export interface ImageSource {
  mapId?: string | undefined;
  contentId?: string | undefined;
}

/**
 * How many reads are in flight at once.
 *
 * An article's images are small — a median of 1.6 KB, mostly toolbar icons —
 * but a long procedure can hold dozens, and each read is a round trip through
 * the host to the server. A handful at a time fills the visible ones quickly
 * without queueing the host behind a page's worth of requests.
 */
const CONCURRENCY = 4;

/**
 * How much of the images read so far is held, in characters of their `data:`
 * urls — about three quarters of that in bytes.
 *
 * A count of images would not bound anything: of the 1,014 inline images
 * measured on 2026-12-15 the median was 1.6 KB and the largest 299 KB, so
 * twenty of them is anything from 32 KB to 6 MB. 8 MB of urls is every image
 * of any article this corpus holds, and a panel left open on article after
 * article drops the ones its reader has moved away from.
 */
const MAX_HELD_CHARS = 8 * 1024 * 1024;

/**
 * Each image read in this panel, by its ref, as the `data:` url it was set
 * as.
 *
 * `paint()` replaces the whole view (`app.ts`), and the renderer emits every
 * `<img>` with no `src`, so without this each repaint blanked every image
 * back to its alt text and read all of them through the host again. The host
 * repaints on a theme change, a container resize and a display-mode change,
 * and the panel repaints on every Back — so a reader with a 20-image
 * procedure open paid 20 round trips for switching to dark mode.
 *
 * Least-recently-shown first: a `Map` iterates in insertion order and a hit
 * is re-inserted, so what is dropped is an article the reader has left rather
 * than the one on screen.
 */
const loaded = new Map<string, string>();
let heldChars = 0;

/** The url `uri` was read as, if it is still held, and the most recent again. */
function recall(uri: string): string | undefined {
  const held = loaded.get(uri);
  if (held !== undefined) {
    loaded.delete(uri);
    loaded.set(uri, held);
  }
  return held;
}

/** Hold `url` for `uri`, dropping the images shown longest ago until it fits. */
function remember(uri: string, url: string): void {
  heldChars -= loaded.get(uri)?.length ?? 0;
  loaded.delete(uri);
  loaded.set(uri, url);
  heldChars += url.length;
  for (const [oldest, oldestUrl] of loaded) {
    // Never the one just read: it is what is on screen, and an image larger
    // than the whole budget is still worth not reading twice in a row.
    if (heldChars <= MAX_HELD_CHARS || oldest === uri) {
      break;
    }
    loaded.delete(oldest);
    heldChars -= oldestUrl.length;
  }
}

/**
 * Whether `element` is still in the document.
 *
 * Read through a function rather than as `element.isConnected` twice: the
 * property is live — a repaint takes an element out of the document while a
 * read for it is in flight — and a second direct test of it would be narrowed
 * by the first, which the type checker then reads as a constant.
 */
function shown(element: ImageElement): boolean {
  return element.isConnected;
}

/** The observer watching the images of the view on screen, if any. */
let watching: Watcher | undefined;

/**
 * Fetch and show every image of `root` the server holds.
 *
 * An image already read in this panel is shown straight away, from
 * {@link loaded}, and is not read again. The rest are read as they come into
 * view where the browser has an `IntersectionObserver`, and all of them
 * otherwise: an article's screenshots are mostly below the fold, and an inline
 * panel shows the first few blocks of one. Each is read once — the attribute
 * is taken off before the read — and an image that cannot be read keeps its
 * alt text, which is what every inline image showed before any of them were
 * kept.
 *
 * Call it after each paint. The previous view's watch is dropped first: its
 * elements are gone from the document, and a read that finishes for one is
 * discarded because the element is no longer connected.
 */
export function showImages(root: ImageRoot, read: ReadImage, source?: ImageSource): void {
  watching?.disconnect();
  watching = undefined;

  const pending: ImageElement[] = [];
  for (const element of Array.from(root.querySelectorAll('img[data-image]'))) {
    // Set before anything awaits, so an image this panel has already read is
    // never blank: a repaint is a new element for the same ref.
    const url = recall(element.getAttribute('data-image') ?? '');
    if (url === undefined) {
      pending.push(element);
      continue;
    }
    element.removeAttribute('data-image');
    element.setAttribute('src', url);
  }
  if (pending.length === 0) {
    return;
  }

  const queue: ImageElement[] = [];
  let running = 0;

  const pump = (): void => {
    while (running < CONCURRENCY && queue.length > 0) {
      const element = queue.shift();
      if (element === undefined) {
        return;
      }
      running++;
      void fetchOne(element, read, source).finally(() => {
        running--;
        pump();
      });
    }
  };

  const enqueue = (element: ImageElement): void => {
    queue.push(element);
    pump();
  };

  const Observer = (globalThis as unknown as { IntersectionObserver?: WatcherConstructor }).IntersectionObserver;
  if (Observer === undefined) {
    for (const element of pending) {
      enqueue(element);
    }
    return;
  }

  // A generous margin: an image that enters view only after its bytes have
  // arrived has been a blank line in the meantime, so the read starts a
  // screenful early.
  const observer = new Observer(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          observer.unobserve(entry.target);
          enqueue(entry.target);
        }
      }
    },
    { rootMargin: '600px' },
  );
  watching = observer;
  for (const element of pending) {
    observer.observe(element);
  }
}

/**
 * Read one image and set it as the element's `src`.
 *
 * The attribute is removed before the read, so a second call for the same
 * view — a resize, say — does not ask again, and a failed read is not
 * retried: it would fail the same way, and the alt text is already what a
 * reader sees.
 *
 * An element the view no longer holds is dropped **before** the read rather
 * than after it: the request is the expensive half, and a queue draining
 * across a repaint would otherwise send one round trip per element of a view
 * nobody is looking at. The bytes of a read already out are kept all the
 * same — they are what the next paint shows.
 */
async function fetchOne(element: ImageElement, read: ReadImage, source?: ImageSource): Promise<void> {
  if (!shown(element)) {
    return;
  }
  const uri = element.getAttribute('data-image') ?? '';
  element.removeAttribute('data-image');
  if (uri === '') {
    return;
  }
  let bytes: ImageBytes | null;
  try {
    bytes = await read(readUri(uri, source));
  } catch {
    // A host that refuses the read, a server that no longer holds the image,
    // a timeout: all of them leave the alt text where the image would be.
    return;
  }
  if (bytes === null) {
    return;
  }
  const url = `data:${bytes.mimeType};base64,${bytes.blob}`;
  remember(uri, url);
  // The view may have been replaced while the read was out. The url is held
  // either way, so the next paint shows it without reading it again.
  if (shown(element)) {
    element.setAttribute('src', url);
  }
}

/**
 * The uri to read: the ref, with the article it was found in when that is a
 * Fluid Topics pair. The ids are encoded, so nothing a reply carries can add
 * a parameter of its own.
 */
export function readUri(uri: string, source?: ImageSource): string {
  const { mapId, contentId } = source ?? {};
  if (typeof mapId !== 'string' || typeof contentId !== 'string' || mapId === '' || contentId === '') {
    return uri;
  }
  return `${uri}?mapId=${encodeURIComponent(mapId)}&contentId=${encodeURIComponent(contentId)}`;
}
