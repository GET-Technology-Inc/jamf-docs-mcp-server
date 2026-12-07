/**
 * The anchors a support.jamf.com article's headings have, and the citeable
 * passage links they make.
 *
 * Measured live on 2026-12-07 on Compliance Benchmarks FAQ (article
 * 10932419): each `heading`, `subheading` and `subheading3` block carries an
 * `idAttribute` of `h_` and ten hex digits, and the page serves that as the
 * `id` of the heading element — `<h1 id="h_d1dbb1e062">` for the block below.
 * So `url#h_d1dbb1e062` lands on the section in the page a browser gets.
 *
 * learn.jamf.com cannot do this and so is not asked to: its reader serves a
 * 2.5 KB client-rendered shell for both the `/r/` and the `/bundle/` address,
 * with no heading and no id in the HTML, and the topic content API's headings
 * carry no id either (1 heading in 30 sampled Jamf Pro topics, 0 with an id).
 * concepts.jamf.com renders an id on the page's own `<h1>` only.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { parseIntercomPage } from '../../../src/core/services/intercom-service.js';
import { extractSections } from '../../../src/core/services/tokenizer.js';
import { STATIC_DOC_SOURCES } from '../../../src/core/constants/sources.js';
import { nextDataPage } from '../../helpers/support-upstream.js';

vi.mock('../../../src/core/http-client.js', async () => {
  const actual = await import('../../../src/core/http-client.js');
  return { ...actual, httpGetText: vi.fn() };
});

const { httpGetText } = await import('../../../src/core/http-client.js');
const { fetchStaticArticle } = await import('../../../src/core/services/static-article-service.js');
const { createMockContext } = await import('../../helpers/mock-context.js');

const mockHttpGetText = vi.mocked(httpGetText);
const SUPPORT = STATIC_DOC_SOURCES['jamf-support'];
const PAGE = 'https://support.jamf.com/en/articles/10932419-compliance-benchmarks-faq';

/** The opening of the live article's block list, trimmed to three sections. */
const BLOCKS = [
  { type: 'heading', text: 'Description<b> </b>', idAttribute: 'h_d1dbb1e062' },
  {
    type: 'paragraph',
    text: 'Jamf Pro 11.16 introduced Jamf Pro compliance benchmarks, a service that makes it easier for administrators to audit and enforce compliance standards on managed computers.',
  },
  { type: 'heading', text: 'Frequently Asked Questions', idAttribute: 'h_545e47fa36' },
  {
    type: 'paragraph',
    text: 'OIDC-based SSO through Jamf Account must be enabled in Jamf Pro, and the user must sign in with a Jamf ID.',
  },
  { type: 'subheading', text: 'Known Issues', idAttribute: 'h_cd3d51ad4c' },
  {
    type: 'paragraph',
    text: 'A benchmark deployed to a computer running an unsupported macOS version reports no results.',
  },
];

function parse(blocks: unknown[]): { content: string; headingAnchors?: Record<string, string> } {
  const page = parseIntercomPage(nextDataPage({ articleContent: { title: 'FAQ', blocks } }), SUPPORT);
  if (page === null) {
    throw new Error('the fixture page did not parse');
  }
  return page;
}

describe('an Intercom article\'s heading anchors', () => {
  it('keys them by the title the outline gives the same section', () => {
    const page = parse(BLOCKS);

    // The live heading's text is `Description<b> </b>`, which the reader
    // renders as the Markdown `## Description** **`. Both sides title that
    // section the same way, which is what makes the lookup work at all: the
    // key is the rendered heading line read back, not the block's text.
    expect(page.headingAnchors).toEqual({
      'Description** **': 'h_d1dbb1e062',
      'Frequently Asked Questions': 'h_545e47fa36',
      'Known Issues': 'h_cd3d51ad4c',
    });
    expect(extractSections(page.content).map(section => section.title))
      .toEqual(Object.keys(page.headingAnchors ?? {}));
  });

  it('collects a heading nested inside a collapsible section', () => {
    const page = parse([
      { type: 'collapsibleSection', summary: { type: 'subheading', text: 'More' }, content: [
        { type: 'heading', text: 'Inside', idAttribute: 'h_0123456789' },
      ] },
    ]);

    expect(page.headingAnchors).toEqual({ Inside: 'h_0123456789' });
  });

  it('leaves out an anchor that could not sit in a url fragment', () => {
    const page = parse([{ type: 'heading', text: 'Scope', idAttribute: 'h_1 [x](https://evil.example)' }]);

    expect(page.headingAnchors).toBeUndefined();
  });

  it('leaves out a title two headings give different anchors', () => {
    const page = parse([
      { type: 'heading', text: 'Steps', idAttribute: 'h_aaaaaaaaaa' },
      { type: 'heading', text: 'Steps', idAttribute: 'h_bbbbbbbbbb' },
      { type: 'heading', text: 'Scope', idAttribute: 'h_cccccccccc' },
    ]);

    expect(page.headingAnchors).toEqual({ Scope: 'h_cccccccccc' });
  });

  it('reports none for an article whose headings carry no anchor', () => {
    const page = parse([{ type: 'heading', text: 'Scope' }, { type: 'paragraph', text: 'Body.' }]);

    expect(page.headingAnchors).toBeUndefined();
  });
});

describe('a query passage of a support.jamf.com article', () => {
  beforeEach(() => { mockHttpGetText.mockReset(); });

  it('is cited by the article url and its heading anchor', async () => {
    mockHttpGetText.mockResolvedValue(nextDataPage({ articleContent: { title: 'FAQ', blocks: BLOCKS } }));

    const result = await fetchStaticArticle(createMockContext(), SUPPORT, PAGE, {
      query: 'unsupported macOS version reports no results',
      maxTokens: 500,
    });

    expect(result.passages).toEqual([{
      title: 'Known Issues',
      sectionId: 'known-issues',
      url: `${PAGE}#h_cd3d51ad4c`,
      tokenCount: expect.any(Number),
    }]);
    expect(result.content).toContain(`*Section link: ${PAGE}#h_cd3d51ad4c*`);
  });

  it('is cited by the page it names, not by the fragment the caller passed', async () => {
    mockHttpGetText.mockResolvedValue(nextDataPage({ articleContent: { title: 'FAQ', blocks: BLOCKS } }));

    const result = await fetchStaticArticle(createMockContext(), SUPPORT, `${PAGE}#h_d1dbb1e062`, {
      query: 'unsupported macOS version reports no results',
      maxTokens: 500,
    });

    expect(result.passages?.[0]?.url).toBe(`${PAGE}#h_cd3d51ad4c`);
  });
});
