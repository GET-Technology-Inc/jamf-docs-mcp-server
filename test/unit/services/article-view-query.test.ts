/**
 * What a `query` changes about the reply.
 *
 * The rule: the body is the passages that match, the reply still says what it
 * left out, and `query` never overrides an argument that already names what
 * to return. `maxTokens` on this shape is held to the same bound as every
 * other shape in article-view.test.ts.
 */

import { describe, it, expect } from 'vitest';
import { buildArticleView, type ArticleViewOptions } from '../../../src/core/services/article-view.js';
import { extractSections } from '../../../src/core/services/tokenizer.js';
import type { FetchArticleResult } from '../../../src/core/types.js';

const URL = 'https://support.jamf.com/en/articles/10932419-compliance-benchmarks-faq';

/**
 * Compliance Benchmarks FAQ (support.jamf.com article 10932419), trimmed to
 * the opening of each of its three sections as the Intercom reader renders
 * them.
 */
const ARTICLE = `## Description

Jamf Pro 11.16 introduced Jamf Pro compliance benchmarks, a service that makes it easier for administrators to audit and enforce compliance standards on managed computers.

## Frequently Asked Questions

The full list of requirements is listed in the Compliance Benchmarks Configuration Guide. OIDC-based SSO through Jamf Account must be enabled in Jamf Pro, and the user must sign in with a Jamf ID.

## Known Issues

A benchmark deployed to a computer running an unsupported macOS version reports no results.`;

/** The anchors support.jamf.com renders on this article's headings. */
const ANCHORS = {
  Description: 'h_d1dbb1e062',
  'Frequently Asked Questions': 'h_545e47fa36',
  'Known Issues': 'h_cd3d51ad4c',
};

function view(options: ArticleViewOptions, maxTokens = 5000, content = ARTICLE): FetchArticleResult {
  const sections = extractSections(content);
  return buildArticleView(
    { title: 'Compliance Benchmarks FAQ', url: URL, sections },
    content,
    options,
    maxTokens,
    sections,
  );
}

describe('a query picks the passages that answer it', () => {
  it('answers with the matching section and not the whole article', () => {
    const result = view({ query: 'unsupported macOS version reports no results' });

    expect(result.content).toContain('## Known Issues');
    expect(result.content).toContain('reports no results');
    expect(result.content).not.toContain('OIDC-based SSO');
    expect(result.content).toContain('*Passages matching "unsupported macOS version reports no results":*');
  });

  it('names the sections it did not return, so the caller can ask for one', () => {
    const result = view({ query: 'unsupported macOS version' });

    expect(result.content).toContain('**Other sections:**');
    expect(result.content).toContain('- Description');
    expect(result.content).toContain('- Frequently Asked Questions');
    expect(result.content).toContain('`section`');
  });

  it('reports each returned passage with the id `section` takes', () => {
    const result = view({ query: 'OIDC SSO Jamf ID requirements' });
    const ids = extractSections(ARTICLE).map(section => section.id);

    expect(result.passages?.[0]).toEqual({
      title: 'Frequently Asked Questions',
      sectionId: 'frequently-asked-questions',
      tokenCount: expect.any(Number),
    });
    for (const passage of result.passages ?? []) {
      expect(ids).toContain(passage.sectionId);
      expect(passage.tokenCount).toBeGreaterThan(0);
    }
  });

  it('marks the reply truncated while passages are left out', () => {
    const result = view({ query: 'unsupported macOS version' });

    expect(result.tokenInfo.truncated).toBe(true);
    expect(result.tokenInfo.tokenCount).toBeLessThan(5000);
  });

  it('shows where the article runs on between two passages', () => {
    // The first and third sections match; the second has none of these words.
    const result = view({ query: 'unsupported macOS version introduced in 11.16' });

    expect(result.passages?.map(passage => passage.title)).toEqual(['Description', 'Known Issues']);
    expect(result.content).toContain('*[…]*');
  });
});

describe('what the reply tells the caller to do about the passages it left out', () => {
  /**
   * Twelve sections, every one of which matches the query: the shape where
   * `MAX_PASSAGES`, and not `maxTokens`, is what bounds the reply.
   */
  const FILLER = 'filler words here '.repeat(60);
  const EVERY_SECTION_MATCHES = Array.from(
    { length: 12 },
    (_, at) => `## Section ${at}\n\nsmart groups policies profiles detail ${at} ${FILLER}`,
  ).join('\n\n');
  const MATCHES_ALL = 'smart groups policies profiles';

  it('does not offer a larger maxTokens when a larger one answers the same', () => {
    const whole = view({ query: MATCHES_ALL }, 50_000, EVERY_SECTION_MATCHES);

    for (const maxTokens of [1_000, 5_000, 20_000]) {
      const result = view({ query: MATCHES_ALL }, maxTokens, EVERY_SECTION_MATCHES);

      expect(result.content, `maxTokens ${maxTokens}`).toBe(whole.content);
      expect(result.content).toMatch(/9 more passages of this article not shown/);
      expect(result.content).not.toContain('raise `maxTokens`');
    }
  });

  it('names dropping the query, the one remedy that always returns the rest', () => {
    const result = view({ query: MATCHES_ALL }, 5_000, EVERY_SECTION_MATCHES);

    expect(result.content).toContain('Fetch one whole section with `section`');
    expect(result.content).toContain('fetch the article without `query`');
  });

  it('offers a larger maxTokens only where a larger one returns more', () => {
    const shapes = [
      { content: EVERY_SECTION_MATCHES, query: MATCHES_ALL },
      { content: ARTICLE, query: 'unsupported macOS version' },
      { content: ARTICLE, query: 'benchmark compliance macOS requirements administrators' },
    ];
    let offered = 0;

    for (const { content, query } of shapes) {
      const whole = view({ query }, 50_000, content).content;
      for (const maxTokens of [120, 300, 1_000, 5_000]) {
        const result = view({ query }, maxTokens, content);
        if (result.content.includes('raise `maxTokens`')) {
          offered++;
          // Advice that cannot work costs a tool call for the reply in hand.
          expect(result.content, `maxTokens ${maxTokens}`).not.toBe(whole);
        }
      }
    }

    // Not a test that passes because nothing ever offers it.
    expect(offered).toBeGreaterThan(0);
  });

  it('lists a section it showed only part of, so `section` can get the rest', () => {
    // One section larger than three passages: the reply shows three of them
    // and the rest of that same section is what `section` would fetch.
    const paragraphs = Array.from(
      { length: 500 },
      (_, at) => `alpha paragraph ${at} filevault escrow key detail ${at}`,
    ).join('\n\n');
    const split = `## Alpha\n\n${paragraphs}\n\n## Beta\n\nbeta body`;

    const result = view({ query: 'filevault escrow key' }, 5_000, split);

    expect(result.passages?.map(passage => passage.title)).toEqual(['Alpha', 'Alpha', 'Alpha']);
    expect(result.content).toContain('- Alpha *(partly shown above)*');
    expect(result.content).toContain('- Beta\n');
    expect(result.content).toContain('Fetch one whole section with `section`');
  });

  it('lists the section of a passage it had to cut', () => {
    const long = `## Alpha\n\n${'filevault escrow key recovery detail '.repeat(200)}\n\n## Beta\n\nbeta body`;

    const result = view({ query: 'filevault escrow key' }, 300, long);

    expect(result.tokenInfo.truncated).toBe(true);
    expect(result.content).toContain('- Alpha *(partly shown above)*');
    expect(result.content).toContain('raise `maxTokens`');
  });
});

describe('a query that matches nothing', () => {
  it('still answers with the article, and says the query did not match', () => {
    const result = view({ query: 'FileVault recovery key escrow' });

    expect(result.content).toContain('*Nothing in this article matches "FileVault recovery key escrow"');
    expect(result.content).toContain('Jamf Pro 11.16 introduced');
    expect(result.content).toContain('## Known Issues');
  });

  it('says so on the structured channel with no passages', () => {
    expect(view({ query: 'FileVault recovery key escrow' }).passages).toEqual([]);
    // A call with no query reports nothing about passages at all.
    expect(view({}).passages).toBeUndefined();
  });
});

describe('a query beside an argument that already names what to return', () => {
  it('returns the section, and says the query was not used', () => {
    const result = view({ section: 'Known Issues', query: 'OIDC SSO' });

    expect(result.content).toContain('reports no results');
    expect(result.content).not.toContain('OIDC-based SSO');
    expect(result.content).toContain('*Note: `query` was not used: `section` already names what to return.*');
    expect(result.passages).toBeUndefined();
  });

  it('returns the outline, and says the query was not used', () => {
    const result = view({ summaryOnly: true, query: 'OIDC SSO' });

    expect(result.content).toContain('## Article Outline (3 sections)');
    expect(result.content).toContain('*Note: `query` was not used: `summaryOnly` returns the outline');
    expect(result.passages).toBeUndefined();
  });

  it('keeps the caller\'s own note beside it', () => {
    const note = 'mapId and contentId were ignored.';
    const result = view({ section: 'Known Issues', query: 'OIDC SSO', note });

    expect(result.content).toContain(`*Note: ${note} \`query\` was not used`);
  });
});

describe('a passage of a source that renders heading anchors', () => {
  it('carries its own address, on both channels', () => {
    const result = view({ query: 'unsupported macOS version', anchors: ANCHORS });

    const link = `${URL}#h_cd3d51ad4c`;
    expect(result.passages?.[0]?.url).toBe(link);
    expect(result.content).toContain(`*Section link: ${link}*`);
  });

  it('has no address where the source renders none', () => {
    const result = view({ query: 'unsupported macOS version' });

    expect(result.passages?.[0]?.url).toBeUndefined();
    expect(result.content).not.toContain('Section link');
  });

  it('publishes nothing an anchor could not put in a fragment, on either channel', () => {
    // The structured channel carries `url` as it stands, with no markdown
    // escaping between it and the client, so the anchor is held to what can
    // sit in a fragment where both channels read it.
    const result = view({
      query: 'unsupported macOS version',
      anchors: { 'Known Issues': 'x) [evil](http://e.com' },
    });

    expect(result.passages?.[0]?.title).toBe('Known Issues');
    expect(result.passages?.[0]?.url).toBeUndefined();
    expect(result.content).not.toContain('Section link');
  });

  it('has no address where the page gives that heading none', () => {
    const result = view({ query: 'unsupported macOS version', anchors: { Description: 'h_d1dbb1e062' } });

    expect(result.passages?.[0]?.title).toBe('Known Issues');
    expect(result.passages?.[0]?.url).toBeUndefined();
  });
});

describe('a query on an article with no headings', () => {
  /**
   * Computer Configuration Profiles, as parsed: paragraphs and no heading,
   * which is what 29 of 30 sampled Jamf Pro topics are. Passages are capped
   * at half the budget, so at 200 tokens each of these is its own passage.
   */
  const HEADING_FREE = [
    'Configuration profiles are XML files (.mobileconfig) that define settings and restrictions for devices, computers, and users.',
    'You can use Jamf Pro to create a configuration profile, or upload a configuration profile that was created using third-party software.',
    'When you create a computer configuration profile, you must specify the level at which to apply it: computer-level or user-level.',
    'Each level has a unique set of payloads and a few that are common to both, and the payloads displayed depend on the level you chose.',
    'User-level profiles may not apply until the MDM-enabled user logs out of the computer and logs back in, or the computer is restarted.',
    'To distribute a profile during enrollment using a computer PreStage enrollment, create a computer-level configuration profile.',
    'There are two ways to distribute a configuration profile: install it automatically, or make it available in Self Service.',
  ].join('\n\n');
  const BUDGET = 200;

  it('answers with the paragraph that matches', () => {
    const result = view({ query: 'distribute automatically or in Self Service' }, BUDGET, HEADING_FREE);

    expect(result.content).toContain('make it available in Self Service');
    expect(result.content).not.toContain('third-party software');
    expect(result.passages?.[0]?.title).toBe('Compliance Benchmarks FAQ');
    expect(result.passages?.[0]?.sectionId).toBeUndefined();
  });

  it('counts what it left out, since it has no section titles to name', () => {
    const result = view({ query: 'distribute automatically or in Self Service' }, BUDGET, HEADING_FREE);

    expect(result.content).not.toContain('**Other sections:**');
    expect(result.content).toMatch(/\d+ more passages? of this article not shown/);
  });

  it('answers a one-paragraph article with that paragraph and nothing about more', () => {
    const tiny = 'Jamf Connect replaces the macOS login window with one that authenticates against your identity provider.';

    const result = view({ query: 'login window identity provider' }, 5000, tiny);

    expect(result.content).toContain(tiny);
    expect(result.content).not.toContain('not shown');
    expect(result.tokenInfo.truncated).toBe(false);
  });
});
