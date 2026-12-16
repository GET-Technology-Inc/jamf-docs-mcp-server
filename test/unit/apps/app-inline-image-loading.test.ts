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

/** An `<img>` as the renderer emits one, with only what this code touches. */
type Shown = ImageElement & { readonly src: string | undefined };

function image(uri: string | null, connected = true): Shown {
  const attributes = new Map<string, string>(uri === null ? [] : [['data-image', uri]]);
  return {
    isConnected: connected,
    getAttribute: (name: string) => attributes.get(name) ?? null,
    setAttribute: (name: string, value: string) => { attributes.set(name, value); },
    removeAttribute: (name: string) => { attributes.delete(name); },
    get src() { return attributes.get('src'); },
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
    const elements = [image(REF), image(REF)];
    const asked: string[] = [];

    showImages(root(elements), async (uri) => { asked.push(uri); await Promise.resolve(); return BYTES; });
    await settle();

    expect(asked).toEqual([REF, REF]);
    expect(elements.map(e => e.src))
      .toEqual([`data:${BYTES.mimeType};base64,${BYTES.blob}`, `data:${BYTES.mimeType};base64,${BYTES.blob}`]);
    // The attribute is gone, so a second call for the same view asks again for
    // nothing.
    showImages(root(elements), async (uri) => { asked.push(uri); await Promise.resolve(); return BYTES; });
    await settle();
    expect(asked).toHaveLength(2);
  });

  it('are read a few at a time, not a page at once', async () => {
    const elements = Array.from({ length: 12 }, () => image(REF));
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
    const refused = image(REF);
    const empty = image(REF);

    showImages(root([refused]), () => { throw new Error('the host said no'); });
    showImages(root([empty]), async () => { await Promise.resolve(); return null; });
    await settle();

    expect([refused, empty].map(e => e.src)).toEqual([undefined, undefined]);
  });

  it('are dropped when the view they were read for is gone', async () => {
    const replaced = image(REF, false);

    showImages(root([replaced]), async () => { await Promise.resolve(); return BYTES; });
    await settle();

    expect(replaced.src).toBeUndefined();
  });

  it('ask for nothing when the article names none', async () => {
    const asked: string[] = [];

    showImages(root([image(null)]), async (uri) => { asked.push(uri); await Promise.resolve(); return BYTES; });
    await settle();

    expect(asked).toEqual([]);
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
    expect(APP_HTML).toMatch(/"src",`data:\$\{[\w$]+\.mimeType\};base64,\$\{[\w$]+\.blob\}`/);
  });
});
