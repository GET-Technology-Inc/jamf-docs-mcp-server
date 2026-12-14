/**
 * The text an article reply quotes, from Jamf or from the caller, is escaped
 * as every other title is (`sanitizeMarkdownText`), and written on one line.
 *
 * Until 2026-12-15 `formatArticleFull` and `formatArticleCompact` wrote the
 * title, the breadcrumb, the product, the version and the `section` asked
 * for as given, while the related articles and the source line under them
 * were escaped; so did the reply to a `section` that matched no heading. Of
 * the 7,198 topic titles of the latest edition of each of 83 en-US
 * learn.jamf.com publications that day, 82 hold a character that is escaped,
 * all of them an underscore inside a word (`AUE_add_to_group`), which no
 * renderer reads as emphasis; so they render as before. A caller's `section`
 * is anything it types.
 *
 * The section titles listed under a truncated article are the article's own
 * headings, read from markdown escaped once already, and are not escaped
 * again.
 */

import { describe, it, expect } from 'vitest';
import { formatArticleCompact, formatArticleFull } from '../../../src/core/utils/format-article.js';
import { buildArticleView } from '../../../src/core/services/article-view.js';
import { extractSections } from '../../../src/core/services/tokenizer.js';
import { markdownCodeSpan, markdownLinkOrText } from '../../../src/core/utils/sanitize.js';
import { createFetchArticleResult, createTokenInfo } from '../../helpers/fixtures.js';

const ARTICLE = createFetchArticleResult({
  title: 'Setting <key> for mysql_native_password\n# Injected',
  content: 'Body.',
  product: 'Jamf Pro <img src=x>',
  version: '11.34.0 *beta*',
  breadcrumb: undefined,
  relatedArticles: undefined,
  sections: [],
});

describe('an article reply', () => {
  it('escapes its title, breadcrumb, product, version, date and the section asked for, in full', () => {
    const markdown = formatArticleFull(
      { ...ARTICLE, tokenInfo: createTokenInfo({ truncated: false }) },
      { breadcrumb: ['Settings', '[Global](https://evil.example)'], lastUpdated: '2026-12-15_', section: '<b>Steps</b>' },
    );

    expect(markdown).toContain('*Settings > \\[Global\\]\\(https://evil.example\\)*\n\n');
    expect(markdown).toContain('# Setting \\<key\\> for mysql\\_native\\_password \\# Injected\n\n');
    expect(markdown).toContain('**Product**: Jamf Pro \\<img src=x\\> | **Version**: 11.34.0 \\*beta\\* | **Last Updated**: 2026-12-15\\_ |');
    expect(markdown).toContain('*Showing section: "\\<b\\>Steps\\</b\\>"*');
  });

  it('escapes its title, product and version in compact mode', () => {
    const markdown = formatArticleCompact(ARTICLE);

    expect(markdown.startsWith('# Setting \\<key\\> for mysql\\_native\\_password \\# Injected\n\n'
      + '*Jamf Pro \\<img src=x\\> | v11.34.0 \\*beta\\**\n\n')).toBe(true);
  });

  it('lists the article\'s own headings as they are, escaped once by the page\'s conversion', () => {
    const content = `## Step \\*1\\*\n\n${'Text. '.repeat(400)}\n\n## Step 2\n\nMore.`;
    const sections = extractSections(content);
    const markdown = formatArticleFull(
      { ...ARTICLE, content, tokenInfo: createTokenInfo({ truncated: true, maxTokens: 100 }) },
      { sections },
    );

    expect(markdown).toContain('- **Step \\*1\\*** (~');
  });

  it('escapes the section asked for when it matched no heading', () => {
    const content = '## Steps\n\nDo it.';
    const sections = extractSections(content);
    const view = buildArticleView(
      { title: 'T', url: 'https://learn.jamf.com/r/en-US/x/T', sections },
      content,
      { section: '[x](https://evil.example)\n# Injected' },
      1000,
      sections,
    );

    expect(view.sectionNotFound).toBe(true);
    expect(view.content).toContain('*Section "\\[x\\]\\(https://evil.example\\) \\# Injected" not found.*');
  });
});

describe('markdownLinkOrText', () => {
  it('links where there is a destination, and writes the text alone where there is none', () => {
    expect(markdownLinkOrText('A_b', 'https://learn.jamf.com/a(b)')).toBe('[A\\_b](https://learn.jamf.com/a%28b%29)');
    expect(markdownLinkOrText('A_b', '')).toBe('A\\_b');
    expect(markdownLinkOrText('A_b', 'javascript:alert(1)')).toBe('A\\_b');
  });
});

describe('markdownCodeSpan', () => {
  it('holds the text as typed, on one line, in a fence its backticks cannot end', () => {
    expect(markdownCodeSpan('sso okta')).toBe('`sso okta`');
    expect(markdownCodeSpan('a `b` c')).toBe('``a `b` c``');
    expect(markdownCodeSpan('`b`')).toBe('`` `b` ``');
    expect(markdownCodeSpan('a\nb_*c*')).toBe('`a b_*c*`');
  });
});
