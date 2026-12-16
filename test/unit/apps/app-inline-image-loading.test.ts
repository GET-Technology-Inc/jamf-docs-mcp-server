/**
 * How the MCP App fills in the images an article names: one read each, at
 * most a handful at a time, and alt text wherever a read does not answer.
 *
 * The browser pieces are stood in for rather than emulated — the suite runs on
 * node, and what is worth asserting is which reads are made, with what uri, and
 * what is set on the element. `IntersectionObserver` is absent here, which is
 * the eager path this takes in any browser without one.
 */

import { describe, it, expect } from 'vitest';

import {
  readUri,
  showImages,
  type ImageBytes,
  type ImageElement,
  type ImageRoot,
} from '../../../app-ui/images.js';
import { APP_HTML } from '../../../src/core/apps/generated/app-html.js';

const SHA = 'a'.repeat(64);
const REF = `jamf-docs://image/${SHA}.png`;
const BYTES: ImageBytes = { mimeType: 'image/png', blob: 'iVBORw0KGgo=' };
/** The `data:` url an answer is set as. */
function urlOf(bytes: ImageBytes = BYTES): string {
  return `data:${bytes.mimeType};base64,${bytes.blob}`;
}

/**
 * A ref of its own per case. The loader holds every image it has read, by
 * ref, for the life of the panel — which is the life of the module here — so
 * a case that reused one ref would be measuring the case before it.
 */
let refs = 0;
function freshRef(): string {
  refs++;
  return `jamf-docs://image/${String(refs).padStart(64, 'b')}.png`;
}

/**
 * An `<img>` as the renderer emits one, with only what this code touches.
 * `detach` is a repaint: the element stays reachable here and is out of the
 * document, as one of a replaced view is.
 */
type Shown = ImageElement & { readonly src: string | undefined; detach: () => void };

function image(uri: string | null, connected = true): Shown {
  const attributes = new Map<string, string>(uri === null ? [] : [['data-image', uri]]);
  let live = connected;
  return {
    get isConnected() { return live; },
    getAttribute: (name: string) => attributes.get(name) ?? null,
    setAttribute: (name: string, value: string) => { attributes.set(name, value); },
    removeAttribute: (name: string) => { attributes.delete(name); },
    get src() { return attributes.get('src'); },
    detach: () => { live = false; },
  };
}

/** A root holding `elements`, answering the one query `showImages` makes. */
function root(elements: Shown[]): ImageRoot {
  return {
    querySelectorAll: (selector: string) =>
      (selector === 'img[data-image]' ? elements.filter(e => e.getAttribute('data-image') !== null) : []),
  };
}

/** Lets the queue drain: each read is a microtask chain, not a timer. */
async function settle(): Promise<void> {
  for (let turn = 0; turn < 50; turn++) {
    await Promise.resolve();
  }
}

describe('an article\'s images', () => {
  it('are each read once and set as the element\'s source', async () => {
    const ref = freshRef();
    const elements = [image(ref), image(ref)];
    const asked: string[] = [];

    showImages(root(elements), async (uri) => { asked.push(uri); await Promise.resolve(); return BYTES; });
    await settle();

    expect(asked).toEqual([ref, ref]);
    expect(elements.map(e => e.src)).toEqual([urlOf(), urlOf()]);
    // The attribute is gone, so a second call for the same view asks again for
    // nothing.
    showImages(root(elements), async (uri) => { asked.push(uri); await Promise.resolve(); return BYTES; });
    await settle();
    expect(asked).toHaveLength(2);
  });

  it('are read a few at a time, not a page at once', async () => {
    const elements = Array.from({ length: 12 }, () => image(freshRef()));
    let running = 0;
    let most = 0;

    showImages(root(elements), async () => {
      running++;
      most = Math.max(most, running);
      await Promise.resolve();
      running--;
      return BYTES;
    });
    await settle();

    expect(most).toBe(4);
    expect(elements.every(e => e.src !== undefined)).toBe(true);
  });

  it('keep their alt text when a read fails or answers with no image', async () => {
    const refused = image(freshRef());
    const empty = image(freshRef());

    showImages(root([refused]), () => { throw new Error('the host said no'); });
    showImages(root([empty]), async () => { await Promise.resolve(); return null; });
    await settle();

    expect([refused, empty].map(e => e.src)).toEqual([undefined, undefined]);
  });

  it('are not read at all for a view that is already gone', async () => {
    // The request is the expensive half. A queue draining across a repaint
    // used to send one round trip per element of the view just replaced and
    // throw every answer away.
    const replaced = image(freshRef(), false);
    const asked: string[] = [];

    showImages(root([replaced]), async (uri) => { asked.push(uri); await Promise.resolve(); return BYTES; });
    await settle();

    expect(asked).toEqual([]);
    expect(replaced.src).toBeUndefined();
  });

  it('ask for nothing when the article names none', async () => {
    const asked: string[] = [];

    showImages(root([image(null)]), async (uri) => { asked.push(uri); await Promise.resolve(); return BYTES; });
    await settle();

    expect(asked).toEqual([]);
  });
});

describe('an image already read in this panel', () => {
  it('is shown again on the next paint, with no second read', async () => {
    // `paint()` replaces the whole view, and every `<img>` it renders has no
    // `src` — so without this a theme change, a resize, going fullscreen or a
    // Back blanked every image back to its alt text and read all of them
    // through the host again.
    const ref = freshRef();
    const asked: string[] = [];
    const read = async (uri: string): Promise<ImageBytes> => { asked.push(uri); await Promise.resolve(); return BYTES; };

    showImages(root([image(ref)]), read);
    await settle();
    expect(asked).toHaveLength(1);

    const repainted = image(ref);
    showImages(root([repainted]), read);

    // Set before anything awaits: a repaint shows no blank where an image was.
    expect(repainted.src).toBe(urlOf());
    expect(repainted.getAttribute('data-image')).toBeNull();
    await settle();
    expect(asked).toHaveLength(1);
  });

  it('is kept even when the view went away while its read was out', async () => {
    const ref = freshRef();
    const asked: string[] = [];
    const gone = image(ref);
    const read = async (uri: string): Promise<ImageBytes> => {
      asked.push(uri);
      await Promise.resolve();
      // The repaint lands between the request and its answer.
      gone.detach();
      return BYTES;
    };

    showImages(root([gone]), read);
    await settle();
    expect(gone.src).toBeUndefined();

    const repainted = image(ref);
    showImages(root([repainted]), read);

    expect(repainted.src).toBe(urlOf());
    expect(asked).toHaveLength(1);
  });

  it('gives way to newer ones once they outweigh the budget', async () => {
    // Bounded by the bytes held, not by a count: an article's images are a
    // median 1.6 KB but a screenshot runs to hundreds of KB, so a count bounds
    // nothing. Two images of 5 MB each are over the 8 MB budget, so the first
    // is dropped and read again while the second is still shown from memory.
    const [first, second] = [freshRef(), freshRef()];
    const huge: ImageBytes = { mimeType: 'image/png', blob: 'A'.repeat(5 * 1024 * 1024) };
    const asked: string[] = [];
    const read = async (uri: string): Promise<ImageBytes> => { asked.push(uri); await Promise.resolve(); return huge; };

    showImages(root([image(first)]), read);
    await settle();
    showImages(root([image(second)]), read);
    await settle();

    const repainted = [image(first), image(second)];
    showImages(root(repainted), read);
    expect(repainted.map(e => e.src)).toEqual([undefined, urlOf(huge)]);
    await settle();

    expect(asked).toEqual([first, second, first]);
    expect(repainted.map(e => e.src)).toEqual([urlOf(huge), urlOf(huge)]);
  });
});

describe('the uri a read is made with', () => {
  it('carries the article the ref was found in, so a lost image can be fetched again', () => {
    expect(readUri(REF, { mapId: 'FtEg_28Zh', contentId: 'Smart_Groups' }))
      .toBe(`${REF}?mapId=FtEg_28Zh&contentId=Smart_Groups`);
  });

  it('is the ref alone when the article has no pair, as a static page has none', () => {
    expect(readUri(REF)).toBe(REF);
    expect(readUri(REF, {})).toBe(REF);
    expect(readUri(REF, { mapId: 'A' })).toBe(REF);
    expect(readUri(REF, { mapId: '', contentId: 'B' })).toBe(REF);
  });

  it('encodes the pair, so nothing a reply carries adds a parameter of its own', () => {
    expect(readUri(REF, { mapId: 'A&contentId=B', contentId: 'C D' }))
      .toBe(`${REF}?mapId=A%26contentId%3DB&contentId=C%20D`);
  });
});

describe('the built bundle', () => {
  // Asserted on the compiled bundle, as the other app wiring checks are: the
  // loader is reachable here, but what paints is not. esbuild renames
  // identifiers and keeps everything else, so each shape below is the wiring
  // with its names loosened.

  it('reads the host capability the renderer gates on', () => {
    // app.ts, once connected: `env.canReadResources =
    // app.getHostCapabilities()?.serverResources !== undefined`.
    expect(APP_HTML).toMatch(/[\w$]+\.canReadResources=[\w$]+\.getHostCapabilities\(\)\?\.serverResources!==void 0/);
  });

  it('fills in an article\'s images after each paint, with the article\'s own pair', () => {
    // app.ts `paint()`: `showImages(root, readImage, { mapId: current.data.mapId,
    // contentId: current.data.contentId })`. The pair is what lets an image the
    // server no longer holds be fetched again, so a call that lost it would
    // still show every image until one expired.
    expect(APP_HTML).toMatch(
      /[\w$]+\([\w$]+,[\w$]+,\{mapId:([\w$]+)\.data\.mapId,contentId:\1\.data\.contentId\}\)/,
    );
  });

  it('ships the read itself: the elements it looks for, and the host call', () => {
    expect(APP_HTML).toContain('querySelectorAll("img[data-image]")');
    expect(APP_HTML).toMatch(/readServerResource\(\{uri:[\w$]+\}\)/);
    expect(APP_HTML).toMatch(/=`data:\$\{[\w$]+\.mimeType\};base64,\$\{[\w$]+\.blob\}`/);
    expect(APP_HTML).toMatch(/setAttribute\("src",[\w$]+\)/);
  });

  it('ships the memo an image already read is shown from, and its budget', () => {
    // The src is set from the memo in the loop over the view's images, before
    // anything awaits, so a repaint shows no blank where an image was; and the
    // 8 MB budget is what bounds the memo, since a count of images would not.
    expect(APP_HTML).toMatch(/removeAttribute\("data-image"\),[\w$]+\.setAttribute\("src",[\w$]+\)/);
    expect(APP_HTML).toContain(String(8 * 1024 * 1024));
  });

  it('ships the check that drops an element of a replaced view before reading it', () => {
    // The first statement of the read, so no round trip is made for a view
    // nobody is looking at.
    expect(APP_HTML).toMatch(/async function [\w$]+\([\w$]+,[\w$]+,[\w$]+\)\{if\(![\w$]+\([\w$]+\)\)return/);
  });
});
