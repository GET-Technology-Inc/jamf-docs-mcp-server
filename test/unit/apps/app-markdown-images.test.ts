/**
 * The MCP App shows an image an article carries inline: as an image when the
 * host will proxy a `resources/read` for it, and as its alt text otherwise.
 * Never as its markdown.
 *
 * Live on 2026-12-15, 12 of 192 articles (the results of four searches and
 * what they found on other sites) carried one, of 894 to 193,818 characters:
 * 1,429,304 of the 1,730,764 characters of all 192. The renderer reads an
 * image only at an `http:` or `https:` url, so each was shown as
 * `![](data:image/png;base64,…)`, base64 and all, in the prose of the
 * article, such as "Creating a Configuration Profile using Jamf Connect
 * Configuration" (Jamf Pro, Jamf Connect) and "Erase Device Command Options"
 * (technical articles).
 *
 * Since 6.3.0 the server keeps those bytes and writes
 * `![alt](jamf-docs://image/{sha256}.{ext})` in their place
 * (`services/inline-images.ts`), so this renders an `<img>` with the ref on
 * `data-image` for app-ui/images.ts to fill in — but only where the host
 * advertises `serverResources`, because that read is the only way to the
 * bytes. A `data:` url in the markdown is still alt text: those are the
 * images the server does not keep (an SVG, an unknown media type), and
 * writing one into the panel is what put 1.4 MB of base64 in the prose.
 *
 * Asserted against `markdown` itself, and then against the built bundle,
 * which is what ships.
 */

import { describe, it, expect } from 'vitest';

import { markdown } from '../../../app-ui/markdown.js';
import { htmlToMarkdown } from '../../../src/core/services/content-parser.js';
import { storeInlineImages, type ImageStore } from '../../../src/core/services/inline-images.js';
import { bundledFunction, bundledFunctionsContaining } from '../../helpers/app-bundle.js';
import { createMockCache } from '../../helpers/mock-context.js';

const PLAIN = { copy: false, images: false };
const WITH_IMAGES = { copy: false, images: true };

/** A ref as the server writes it: the digest of the image's bytes. */
const SHA = 'a'.repeat(64);
const REF = `jamf-docs://image/${SHA}.png`;

/** A 1x1 PNG, as the pages inline an icon, and the ref it is stored under. */
const PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const PNG_REF = 'jamf-docs://image/497790947d4666760ce38f3c00e852c71fdb66cae849bae8e9ede352719e1581.png';

/** A data url of `size` base64 characters, as the pages carry them. */
function dataUrl(size: number): string {
  return `data:image/png;base64,${'iVBORw0KGgo+/='.repeat(Math.ceil(size / 14)).slice(0, size)}`;
}

describe('an image carried as a data url', () => {
  it('is its alt text', () => {
    const html = markdown(`See the flowchart: ![802.1x Authentication Flowchart](${dataUrl(4000)})`, PLAIN);

    expect(html).toBe('<p>See the flowchart: 802.1x Authentication Flowchart</p>');
  });

  it('is "image" when it has no alt text, as an image at a url is', () => {
    expect(markdown(`Click the Settings![](${dataUrl(200)}) button.`, PLAIN))
      .toBe('<p>Click the Settingsimage button.</p>');
  });

  it('is not a link, unlike an image at a url', () => {
    const html = markdown(`![a](${dataUrl(50)}) and ![b](https://learn.jamf.com/b.png)`, PLAIN);

    expect(html).toBe('<p>a and <a href="https://learn.jamf.com/b.png" data-external>b</a></p>');
    expect(html).not.toContain('data:');
  });

  it('is alt text inside a list item and a callout too', () => {
    expect(markdown(`- Step ![gear](${dataUrl(30)}) here`, PLAIN)).toContain('<li>Step gear here</li>');
    expect(markdown(`Note: press ![](${dataUrl(30)})`, PLAIN)).toContain('<p>press image</p>');
  });
});

describe('an image the server holds', () => {
  it('is an image element carrying the ref, where the host will read it', () => {
    expect(markdown(`See ![Flowchart](${REF}) here`, WITH_IMAGES))
      .toBe(`<p>See <img class="figure" data-image="${REF}" alt="Flowchart"> here</p>`);
  });

  it('is its alt text where the host will not, exactly as before', () => {
    expect(markdown(`See ![Flowchart](${REF}) here`, PLAIN)).toBe('<p>See Flowchart here</p>');
    expect(markdown(`See ![](${REF}) here`, PLAIN)).toBe('<p>See image here</p>');
  });

  it('is an image inside a list item, a table cell and a callout too', () => {
    expect(markdown(`- Step ![gear](${REF}) here`, WITH_IMAGES)).toContain(`<li>Step <img class="figure" data-image="${REF}" alt="gear"> here</li>`);
    expect(markdown(`| Icon |\n| --- |\n| ![gear](${REF}) |`, WITH_IMAGES)).toContain(`<td><img class="figure" data-image="${REF}" alt="gear"></td>`);
    expect(markdown(`Note: press ![gear](${REF})`, WITH_IMAGES)).toContain(`press <img class="figure" data-image="${REF}" alt="gear">`);
  });

  it('is rendered with no src, so until the bytes arrive it is the alt text', () => {
    // An `<img>` with no `src` shows its alt text and requests nothing; an
    // empty `src` would resolve to the document and ask the host for it.
    expect(markdown(`![Gear](${REF})`, WITH_IMAGES)).not.toContain('src=');
  });

  it('is nothing of this app unless the whole address is one the server writes', () => {
    for (const uri of [
      `jamf-docs://image/${SHA.toUpperCase()}.png`,
      `jamf-docs://image/${SHA}.svg`,
      `jamf-docs://image/${SHA.slice(0, 10)}.png`,
      `jamf-docs://image/${SHA}.png" onerror="alert(1)`,
      'jamf-docs://elsewhere/x.png',
    ]) {
      const html = markdown(`![Gear](${uri})`, WITH_IMAGES);
      expect({ uri, img: html.includes('<img') }).toEqual({ uri, img: false });
    }
  });

  it('is an image when its alt text holds a bracket or a backslash', async () => {
    // Driven from the HTML the server parses, because what is being asserted
    // is that two modules agree: the parser escapes a `]` in an alt as `\\]`
    // (Turndown escapes one anywhere), and `inline` holds every backslash
    // escape before the image rule runs, so no `]` of an alt reaches that
    // rule's `[^\\]]*`. Were they to come apart the ref would be shown as the
    // markdown it is, raw, in the middle of the prose.
    const store: ImageStore = { cache: createMockCache(), ttl: 60_000 };

    const alts: [string, string][] = [
      ['a ] b', 'a ] b'],
      ['Step [1] done', 'Step [1] done'],
      ['back\\slash', 'back\\slash'],
      ['a `code` ] b', 'a `code` ] b'],
      ['] [ \\', '] [ \\'],
    ];

    for (const [alt, shown] of alts) {
      const html = `<p>Click <img src="data:image/png;base64,${PNG_BASE64}" alt="${alt}"> now.</p>`;
      const content = htmlToMarkdown(await storeInlineImages(store, html));

      expect({ alt, html: markdown(content, WITH_IMAGES) }).toEqual({
        alt,
        html: `<p>Click <img class="figure" data-image="${PNG_REF}" alt="${shown}"> now.</p>`,
      });
    }
  });

  it('keeps its alt text out of the attribute\'s syntax', () => {
    // The renderer escapes before any markup is applied (app-ui/escape.ts), so
    // a quote in an alt is `&quot;` by the time it reaches an attribute.
    expect(markdown(`![a "b" <c>](${REF})`, WITH_IMAGES))
      .toBe(`<p><img class="figure" data-image="${REF}" alt="a &quot;b&quot; &lt;c&gt;"></p>`);
  });
});

describe('the built bundle', () => {
  it('shows a data-url image as its alt text', () => {
    // `inline` in app-ui/markdown.ts: the one function with the pattern.
    const names = bundledFunctionsContaining('\\(data:[^)');
    expect(names).toHaveLength(1);
    const inline = bundledFunction(names[0] ?? '') as (text: string, images?: boolean) => string;
    expect(inline(`x ![y](${dataUrl(40)}) ![](${dataUrl(40)})`)).toBe('x y image');
  });

  it('shows an image the server holds as an image, and only with the host gate', () => {
    const names = bundledFunctionsContaining('\\(data:[^)');
    const inline = bundledFunction(names[0] ?? '') as (text: string, images?: boolean) => string;

    expect(inline(`x ![y](${REF})`, true)).toBe(`x <img class="figure" data-image="${REF}" alt="y">`);
    expect(inline(`x ![y](${REF})`, false)).toBe('x y');
  });
});
