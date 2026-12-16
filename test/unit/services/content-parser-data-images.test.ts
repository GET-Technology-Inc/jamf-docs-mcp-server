/**
 * An article's markdown names an image a page holds inline, as a `data:`
 * URI, rather than writing its base64.
 *
 * Measured live on 2026-12-15: 569 of the 7,198 topics of the latest edition
 * of each of 83 en-US learn.jamf.com publications held 1,014 `data:` images,
 * 196 MB of base64, written whole into the markdown. "Removing Jamf
 * Components from Computers Enrolled Using a PreStage Enrollment" was 456
 * tokens, half of them one toolbar icon, and is 233; "The Jamf Pro
 * Dashboard" was 27,203 and is 403.
 */

import { describe, it, expect } from 'vitest';
import { htmlToMarkdown, parseArticle } from '../../../src/core/services/content-parser.js';

/** A 1x1 PNG, as Fluid Topics inlines an icon. */
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

describe('an image held as a data: URI', () => {
  it('is named where it stood, keeping the sentence around an icon whole', () => {
    const html = '<div class="content-locale-en-US"><p>You must click Expand '
      + `<img class="image" src="${PNG}"> next to an item.</p></div>`;

    const { content } = parseArticle(html, 'https://learn.jamf.com/r/en-US/x');

    expect(content).toBe('You must click Expand (image) next to an item.');
  });

  it('by its alt text, escaped as the text around it is', () => {
    expect(htmlToMarkdown(`<p><img src="${PNG}" alt="Sample *dashboard*\n with <widgets>"></p>`))
      .toBe('(image: Sample \\*dashboard\\* with \\<widgets>)');
  });

  it('in a table cell too', () => {
    const markdown = htmlToMarkdown(`<table><tr><th>Icon</th></tr><tr><td><img src=" ${PNG}" alt="Gear"></td></tr></table>`);

    expect(markdown).toContain('| (image: Gear) |');
    expect(markdown).not.toContain('base64');
  });

  it('in a cell that holds a table of its own, which used to drop it', () => {
    // A cell holding a nested table was converted by reading its text, and an
    // image has none: the icon, and every code span and link beside it,
    // vanished from the cell with nothing to say they had been there. The
    // nested table itself is still flattened to its cells' text, as the case
    // below pins — that is what a markdown table can hold.
    const markdown = htmlToMarkdown(
      '<table><tr><th>Outer</th></tr><tr><td><table><tr>'
      + `<td>inner <img src="${PNG}" alt="Gear"> x</td><td><code>jamf recon</code></td>`
      + '</tr></table></td></tr></table>',
    );

    expect(markdown).toBe('| Outer |\n| --- |\n| inner (image: Gear) x `jamf recon` |');
  });

  it('while an image at an address is written as an image', () => {
    expect(htmlToMarkdown('<p><img src="https://learn.jamf.com/x.png" alt="Gear"></p>'))
      .toBe('![Gear](https://learn.jamf.com/x.png)');
  });
});
