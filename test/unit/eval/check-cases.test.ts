/**
 * Tests for the gold-page check that needs no network.
 *
 * The failure it pins down: a gold page that resolves to its own title and
 * nothing else. The server answers it with `isError: false`, so the old check
 * passed it, and a run then scores the case retrieved and cited while the page
 * answers nothing. One such page shipped in the first draft of cases.json.
 *
 * Both bodies below are what the built server returned for those two URLs on
 * 2026-12-07, copied verbatim out of `jamf_docs_get_article`'s JSON `content`
 * field, so the thresholds here are measured rather than imagined.
 */

import { describe, it, expect } from 'vitest';
import { proseChars } from '../../../scripts/eval/check-cases.mjs';

/** concepts.jamf.com/en/guides/device-trust-identity-and-deployment/byod/ */
const TITLE_ONLY_BODY =
  '# BYOD\n\n---\n\n*Source: Jamf Concepts (concepts.jamf.com), Jamf\'s innovation lab. ' +
  'This is exploratory material, not official product documentation — see learn.jamf.com ' +
  'for the supported configuration steps.*\n';

/** learn.jamf.com/r/en-US/jamf-technical-glossary/zero_touch_deployment */
const SHORTEST_REAL_BODY =
  'A strategically configured enrollment experience that minimizes the end user\'s need ' +
  'for IT assistance when powering on and enrolling a device for the first time.';

describe('proseChars', () => {
  it('finds no prose in a page that is only its own title', () => {
    expect(proseChars(TITLE_ONLY_BODY)).toBe(0);
  });

  it('counts the shortest gold page in the set, a one-sentence glossary entry', () => {
    // 161 characters. The check's floor is 80, so the margin is a factor of
    // two on the real page and the whole distance on the empty one.
    expect(proseChars(SHORTEST_REAL_BODY)).toBe(161);
  });

  it('counts steps and bullets, which is how a procedure page answers a question', () => {
    const body = [
      '## Requirements',
      '',
      '-   A distribution point',
      '',
      '## Procedure',
      '',
      '1.  In Jamf Pro, click Settings.',
      '2.  Click Computer Management.',
    ].join('\n');
    expect(proseChars(body)).toBeGreaterThan(80);
  });

  it('does not count the headings themselves', () => {
    expect(proseChars('# A Very Long Heading That Would Clear The Floor On Its Own Alone')).toBe(0);
  });
});
