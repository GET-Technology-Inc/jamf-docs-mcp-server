/**
 * The images an article carries inline, fetched and shown.
 *
 * The server writes each one into the markdown as a
 * `jamf-docs://image/{sha256}.{ext}` ref and keeps the bytes
 * (`services/inline-images.ts`), so the renderer emits an `<img>` with no
 * `src` and the address on `data-image`, and this reads that address back
 * through the host (`app.readServerResource`) and sets the `src` to a `data:`
 * url. The host's mandated sandbox policy allows `img-src 'self' data:` and
 * not `blob:`, so a `data:` url is the one form that renders; it is also why
 * nothing here needs `_meta.ui.csp`.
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

/** The observer watching the images of the view on screen, if any. */
let watching: Watcher | undefined;

/**
 * Fetch and show every image of `root` the server holds.
 *
 * Images are read as they come into view where the browser has an
 * `IntersectionObserver`, and all of them otherwise: an article's screenshots
 * are mostly below the fold, and an inline panel shows the first few blocks
 * of one. Each is read once — the attribute is taken off before the read —
 * and an image that cannot be read keeps its alt text, which is what every
 * inline image showed before any of them were kept.
 *
 * Call it after each paint. The previous view's watch is dropped first: its
 * elements are gone from the document, and a read that finishes for one is
 * discarded because the element is no longer connected.
 */
export function showImages(root: ImageRoot, read: ReadImage, source?: ImageSource): void {
  watching?.disconnect();
  watching = undefined;

  const pending = Array.from(root.querySelectorAll('img[data-image]'));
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
 */
async function fetchOne(element: ImageElement, read: ReadImage, source?: ImageSource): Promise<void> {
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
  // The view may have been replaced while the read was out.
  if (bytes !== null && element.isConnected) {
    element.setAttribute('src', `data:${bytes.mimeType};base64,${bytes.blob}`);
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
