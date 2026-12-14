/**
 * The notices under the MCP App's search heading: the server's, and the
 * App's own about a result cut to fit.
 *
 * #390 made a query that quotes a phrase in 「」, 『』, ｢｣ or « » that no page
 * has as written be searched again with the quotes as typed, and said so in
 * `queryNote`. The view did not show it: live on 2026-12-15,
 * 「enrollment xyzzy policy」 had 48 results and 「智慧型群組 加密」 (zh-TW)
 * 50, each with `queryNote: "No page has 「…」 as written, so these results
 * are for the query searched without those quotes."`, and the panel showed
 * them as results for the phrase.
 *
 * Every notice was read as markdown, also the App's budget notes, which
 * quote a title, and `queryNote`, which quotes what the reader typed: a
 * title or phrase with `*` in it lost its asterisks to an italic.
 *
 * Asserted against `searchNotices`, `notice` and `textNotice` themselves,
 * which live outside app.ts because importing it throws outside a browser,
 * and then against the built bundle, which is what ships.
 */

import { describe, it, expect } from 'vitest';
import ts from 'typescript';

import { notice, textNotice } from '../../../app-ui/notice.js';
import { searchNotices, type SearchNoticesView } from '../../../app-ui/search.js';
import { bundleSource, bundledFunction, bundledFunctionsContaining } from '../../helpers/app-bundle.js';

/** `queryNote` as search-service.ts writes it for a phrase with results without its quotes. */
function looser(phrase: string): string {
  return `No page has ${phrase} as written, so these results are for the query searched without those quotes.`;
}

function view(extra: Partial<SearchNoticesView>): SearchNoticesView {
  return { query: 'q', page: 1, ...extra };
}

describe('notice and textNotice', () => {
  it('read a server note as markdown, and the App\'s as text', () => {
    expect(notice('Showing `11.24.0` instead.', 'warning'))
      .toBe('<p class="notice" data-level="warning">Showing <code>11.24.0</code> instead.</p>');
    expect(textNotice('“*Install* \\`jamf\\`” is <too> long.'))
      .toBe('<p class="notice" data-level="info">“*Install* \\`jamf\\`” is &lt;too&gt; long.</p>');
  });

  it('are nothing for an empty or malformed note', () => {
    for (const text of [undefined, null, '', 7, ['x']]) {
      expect(notice(text)).toBe('');
      expect(textNotice(text)).toBe('');
    }
  });
});

describe('searchNotices', () => {
  it('shows queryNote as a warning, as live searches carry it', () => {
    for (const phrase of ['「enrollment xyzzy policy」', '「智慧型群組 加密」']) {
      expect(searchNotices(view({ queryNote: looser(phrase) })))
        .toBe(`<p class="notice" data-level="warning">${looser(phrase)}</p>`);
    }
  });

  it('shows the phrase in queryNote as typed, not as markdown', () => {
    const note = looser('「*FileVault* [x](https://example.com) a\\_b」');
    const html = searchNotices(view({ queryNote: note }));

    expect(html).toContain('「*FileVault* [x](https://example.com) a\\_b」');
    expect(html).not.toContain('<em>');
    expect(html).not.toContain('<a ');
  });

  it('shows a cut result\'s title as it is', () => {
    const html = searchNotices(view({ truncatedResult: { title: 'Use *wildcards* in `scope`', estimatedTokens: 900 } }));

    expect(html).toBe(
      '<p class="notice" data-level="info">“Use *wildcards* in `scope`” is too long for the token budget this page '
      + 'was given: its snippet is cut. The whole result needs 900 tokens.</p>',
    );
  });

  it('keeps the server\'s other notes, as markdown, in their order', () => {
    const html = searchNotices(view({
      filterRelaxation: { message: 'The topic filter **printers** was removed.' },
      queryNote: looser('「a b」'),
      versionNote: 'Showing `11.24.0`.',
      paginationNote: 'Page 9 is past the end.',
    }));
    const at = (needle: string): number => html.indexOf(needle);

    expect(html).toContain('<strong>printers</strong>');
    expect(html).toContain('<code>11.24.0</code>');
    expect(at('printers')).toBeLessThan(at('No page has'));
    expect(at('No page has')).toBeLessThan(at('11.24.0'));
    expect(at('11.24.0')).toBeLessThan(at('Page 9'));
  });

  it('is nothing when there is nothing to say, or the payload is malformed', () => {
    expect(searchNotices(view({}))).toBe('');
    expect(searchNotices(view({ filterRelaxation: null, queryNote: 7 } as unknown as SearchNoticesView))).toBe('');
  });
});

describe('the built bundle', () => {
  it('shows queryNote under the search heading', () => {
    const names = bundledFunctionsContaining('.queryNote');
    expect(names).toHaveLength(1);
    const shipped = bundledFunction(names[0] ?? '') as typeof searchNotices;
    expect(shipped(view({ queryNote: looser('「*a* b」') })))
      .toBe(`<p class="notice" data-level="warning">${looser('「*a* b」')}</p>`);

    // Called by the view that puts the query in the heading: renderSearch.
    const callers: string[] = [];
    const walk = (node: ts.Node): void => {
      if (ts.isFunctionDeclaration(node) && node.name !== undefined) {
        const text = node.getText();
        if (text.includes('.query)}</h1>') && new RegExp(`\\b${names[0] ?? ''}\\(`).test(text)) {
          callers.push(node.name.text);
        }
      }
      ts.forEachChild(node, walk);
    };
    walk(bundleSource());
    expect(callers).toHaveLength(1);
  });

  it('shows the table-of-contents budget note as text', () => {
    const names = bundledFunctionsContaining('The whole section needs');
    expect(names).toHaveLength(1);
    // Every call of it is the argument of the notice that does not read markdown.
    const plain = bundledFunctionsContaining('<p class="notice" data-level="${').filter((name) => {
      const render = bundledFunction(name) as (text: unknown) => string;
      return render('*a*') === '<p class="notice" data-level="info">*a*</p>';
    });
    expect(plain).toHaveLength(1);
    expect(bundleSource().getText()).toMatch(new RegExp(`\\b${plain[0] ?? ''}\\(${names[0] ?? ''}\\(`));
  });
});
