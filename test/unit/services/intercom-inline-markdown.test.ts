/**
 * support.jamf.com's text is escaped as learn.jamf.com's is, and its
 * subcollections are headed by their names escaped.
 *
 * Measured live on 2026-12-15, over support.jamf.com's 870 en articles:
 * their paragraphs were written with their text unescaped, and 13 wrote a
 * `<` the page shows as text on 45 lines ("between <data> and </data>"
 * rendered two tags), 23 a `_` on 39 lines, and 15 a `[` on 17. Table cells
 * then escaped every backslash, which once the text is escaped would undo
 * the escapes. A subcollection's name and description were written as given,
 * the only collection text that was; none of the 146 live names and
 * descriptions holds a character that would change.
 */

import { describe, it, expect } from 'vitest';
import { parseIntercomPage, renderBlock } from '../../../src/core/services/intercom-service.js';
import { STATIC_DOC_SOURCES } from '../../../src/core/constants/sources.js';
import { nextDataPage } from '../../helpers/support-upstream.js';

/** A 1x1 PNG, as a page inlines an icon. */
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

describe('support.jamf.com inline text', () => {
  it('escapes the text a paragraph shows, as learn.jamf.com\'s is', () => {
    const text = 'Delete the code between &lt;data&gt; and &lt;/data&gt; in grant_types [optional] *now*.';

    expect(renderBlock({ type: 'paragraph', text }))
      .toBe('Delete the code between \\<data> and \\</data> in grant\\_types \\[optional\\] \\*now\\*.\n\n');
  });

  it('writes a bold whose spaces are inside it as bold', () => {
    expect(renderBlock({ type: 'paragraph', text: 'Click the <b>Organization </b>tab.' }))
      .toBe('Click the **Organization** tab.\n\n');
  });

  it('keeps links, code and images, names a data: image, and drops a link with nothing to show', () => {
    const text = '<a href="https://support.jamf.com/en/articles/1-a_b">The (first) one</a>, '
      + '<code>a_b *c*</code>, <img src="https://downloads.intercomcdn.com/i/o/1.png">, '
      + `<img src="${PNG}" alt="Gear"><a href="https://support.jamf.com/en/x"></a>.`;

    expect(renderBlock({ type: 'paragraph', text })).toBe(
      '[The (first) one](https://support.jamf.com/en/articles/1-a_b), `a_b *c*`, '
      + '![](https://downloads.intercomcdn.com/i/o/1.png), (image: Gear).\n\n',
    );
  });

  it('escapes a heading\'s text, so a leading `#` is not another level', () => {
    expect(renderBlock({ type: 'heading', text: '# of devices' })).toBe('## \\# of devices\n\n');
  });

  it('escapes a table cell\'s pipes once, and leaves its other escapes as they are', () => {
    const out = renderBlock({
      type: 'table',
      rows: [
        { cells: [{ content: [{ type: 'paragraph', text: 'Name' }] }] },
        { cells: [{ content: [{ type: 'paragraph', text: 'fileName* a|b <code>x|y</code>' }] }] },
      ],
    });

    expect(out).toBe('| Name |\n| --- |\n| fileName\\* a\\|b `x\\|y` |\n\n');
  });

  it('names an image block held as a data: URI, and keeps a url with a space one destination', () => {
    expect(renderBlock({ type: 'image', url: PNG })).toBe('(image)\n\n');
    expect(renderBlock({ type: 'image', url: 'https://x/a b(1).png' })).toBe('![](<https://x/a b\\(1\\).png>)\n\n');
    expect(renderBlock({ type: 'image', url: '' })).toBe('');
  });
});

describe('a support.jamf.com subcollection', () => {
  it('is headed by its name, escaped, on one line, and its description is escaped', () => {
    const SUPPORT = STATIC_DOC_SOURCES['jamf-support'];
    const page = parseIntercomPage(nextDataPage({
      collection: {
        name: 'Jamf Pro',
        subcollections: [{
          name: '# Tokens & <Certificates>',
          description: '[Read me](https://evil.example)',
          articleSummaries: [{ title: 'Filed', url: `${SUPPORT.baseUrl}/en/articles/2-filed` }],
        }],
      },
      breadcrumbs: [],
    }), SUPPORT);

    expect(page?.content).toBe([
      '## \\# Tokens & \\<Certificates\\>',
      '\\[Read me\\]\\(https://evil.example\\)',
      `- [Filed](${SUPPORT.baseUrl}/en/articles/2-filed)`,
    ].join('\n\n'));
  });
});
