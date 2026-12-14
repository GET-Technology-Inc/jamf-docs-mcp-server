/**
 * The MCP App shows an image a page carries inline, as a `data:` url, as its
 * alt text, and not as its markdown.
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
 * Asserted against `markdown` itself, and then against the built bundle,
 * which is what ships.
 */

import { describe, it, expect } from 'vitest';

import { markdown } from '../../../app-ui/markdown.js';
import { bundledFunction, bundledFunctionsContaining } from '../../helpers/app-bundle.js';

const PLAIN = { copy: false };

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

describe('the built bundle', () => {
  it('shows a data-url image as its alt text', () => {
    // `inline` in app-ui/markdown.ts: the one function with the pattern.
    const names = bundledFunctionsContaining('\\(data:[^)');
    expect(names).toHaveLength(1);
    const inline = bundledFunction(names[0] ?? '') as (text: string) => string;
    expect(inline(`x ![y](${dataUrl(40)}) ![](${dataUrl(40)})`)).toBe('x y image');
  });
});
