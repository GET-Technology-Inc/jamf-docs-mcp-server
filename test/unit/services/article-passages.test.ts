/**
 * Which part of an article `query` picks, and what it costs.
 *
 * The fixtures are the two shapes the live corpus has, both measured on
 * 2026-12-07: a support.jamf.com article, whose Intercom blocks give it real
 * `##` headings, and a learn.jamf.com topic, which has none — 29 of the 30
 * Jamf Pro 11.34.0 topics sampled carry no heading at all, so a selector that
 * only worked on headed articles would do nothing for the source this server
 * is mostly asked about.
 */

import { describe, it, expect } from 'vitest';
import {
  PASSAGE_MAX_TOKENS,
  rankPassages,
  selectPassages,
  splitPassages,
} from '../../../src/core/services/article-passages.js';
import { estimateTokens, extractSections } from '../../../src/core/services/tokenizer.js';

/**
 * Compliance Benchmarks FAQ (support.jamf.com article 10932419), trimmed:
 * the opening of each of its three sections, as the Intercom reader renders
 * them.
 */
const HEADED = `## Description

Jamf Pro 11.16 introduced Jamf Pro compliance benchmarks which is a service that makes it easier for Jamf Pro administrators to audit and enforce compliance standards on managed computers.

## Frequently Asked Questions

**What are the pre-requisites? Do I have to use OIDC SSO?**

Yes, OIDC-based SSO through Jamf Account must be enabled in Jamf Pro and the user must sign into Jamf Pro with either a Jamf ID or identity provider credentials.

## Known Issues

Benchmarks deployed to a computer running an unsupported macOS version report no results.`;

/** Computer Configuration Profiles, as parsed: four paragraphs and no heading. */
const HEADING_FREE = [
  'Configuration profiles are XML files (.mobileconfig) that provide an easy way to define settings and restrictions for devices, computers, and users.',
  'You can use Jamf Pro to create a configuration profile or you can upload a configuration profile that was created using third-party software.',
  'When you create a computer configuration profile, you must specify the level at which to apply the profile—computer-level or user-level. User-level profiles may not apply until the MDM-enabled user logs out of the computer and logs back in.',
  'There are two different ways to distribute a configuration profile: install it automatically or make it available in Self Service.',
].join('\n\n');

describe('splitting an article into passages', () => {
  it('makes one passage of a headed section and its body', () => {
    const passages = splitPassages(HEADED);

    expect(passages.map(passage => passage.heading?.title)).toEqual([
      'Description',
      'Frequently Asked Questions',
      'Known Issues',
    ]);
    expect(passages[0]?.text).toContain('## Description');
    expect(passages[0]?.text).toContain('compliance benchmarks');
    expect(passages[0]?.startsSection).toBe(true);
  });

  it('gives each passage the id its section has in the same reply', () => {
    const ids = splitPassages(HEADED).map(passage => passage.heading?.id);

    expect(ids).toEqual(extractSections(HEADED).map(section => section.id));
  });

  it('breaks a headingless topic into its paragraphs', () => {
    const passages = splitPassages(HEADING_FREE, 40);

    expect(passages.length).toBeGreaterThan(1);
    expect(passages.every(passage => passage.heading === undefined)).toBe(true);
    // Every line of the article is still there, in order.
    expect(passages.map(passage => passage.text).join('\n\n')).toBe(HEADING_FREE);
  });

  it('never carries one heading\'s text into another heading\'s passage', () => {
    const body = Array.from({ length: 40 }, (_, step) =>
      `${step + 1}. Target the policy at a smart computer group, then scope it to the site. `.repeat(3)).join('\n\n');
    const long = `## Scope\n\n${body}\n\n## Logs\n\nRead the policy log.`;

    const passages = splitPassages(long);

    expect(passages.length).toBeGreaterThan(2);
    for (const passage of passages) {
      expect(passage.tokenCount).toBeLessThanOrEqual(PASSAGE_MAX_TOKENS);
    }
    expect(passages.filter(passage => passage.heading?.title === 'Logs')).toHaveLength(1);
    expect(passages.at(-1)?.text).toContain('Read the policy log.');
  });

  it('keeps a fenced code block whole, blank lines and all', () => {
    const withCode = '## Script\n\nRun it:\n\n```bash\n#!/bin/sh\n\necho one\n\necho two\n```\n\nThen check the log.';

    const passages = splitPassages(withCode, 10);
    const fenced = passages.filter(passage => passage.text.includes('```'));

    expect(fenced).toHaveLength(1);
    expect(fenced[0]?.text).toContain('echo one');
    expect(fenced[0]?.text).toContain('echo two');
  });

  it('has no passages for a body with no text in it', () => {
    expect(splitPassages('')).toEqual([]);
    expect(splitPassages('\n\n   \n')).toEqual([]);
  });

  it('keeps a block that is larger than the cap as one passage', () => {
    const table = `| Key | Value |\n${'| com.jamf.connect | a preference domain |\n'.repeat(200)}`;

    const passages = splitPassages(table);

    expect(passages).toHaveLength(1);
    expect(passages[0]?.tokenCount).toBeGreaterThan(PASSAGE_MAX_TOKENS);
  });
});

describe('ranking passages against a query', () => {
  it('puts the section the query names first', () => {
    const ranked = rankPassages(splitPassages(HEADED), 'known issues with unsupported macOS');

    expect(ranked[0]?.passage.heading?.title).toBe('Known Issues');
    expect(ranked[0]?.score).toBeGreaterThan(ranked[1]?.score ?? 0);
  });

  it('prefers the passage answering more of the query', () => {
    const ranked = rankPassages(splitPassages(HEADED), 'OIDC SSO prerequisites');

    expect(ranked[0]?.passage.heading?.title).toBe('Frequently Asked Questions');
    expect(ranked[0]?.words).toBeGreaterThan(1);
  });

  it('counts a word in a heading for more than the same word in a body', () => {
    // Both passages have "log" once. The heading names what its section is
    // about, so it wins over the earlier passage that only mentions it.
    const article = [
      '## Overview',
      'A policy log records each run of a policy on a computer.',
      '## Logs',
      'Where to read what a policy wrote, and how long Jamf Pro keeps it.',
    ].join('\n\n');

    const ranked = rankPassages(splitPassages(article), 'log');

    expect(ranked.map(match => match.passage.heading?.title)).toEqual(['Logs', 'Overview']);
  });

  it('scores a passage that has none of the query words at zero', () => {
    const ranked = rankPassages(splitPassages(HEADED), 'FileVault recovery key escrow');

    expect(ranked.every(match => match.score === 0)).toBe(true);
    expect(ranked.every(match => match.words === 0)).toBe(true);
  });

  it('finds a Chinese word, which no space marks off', () => {
    const chinese = [
      '## 設定檔',
      '設定檔是 XML 檔案，可以用來定義裝置的設定與限制。',
      '## 政策',
      '政策可以在受管理的電腦上執行指令或安裝套件。',
    ].join('\n\n');

    const ranked = rankPassages(splitPassages(chinese), '政策如何執行指令');

    expect(ranked[0]?.passage.heading?.title).toBe('政策');
    expect(ranked[0]?.score).toBeGreaterThan(0);
  });

  it('reads a query with no word in it as no query', () => {
    expect(rankPassages(splitPassages(HEADED), '?')).toEqual([]);
    expect(rankPassages(splitPassages(HEADED), 'a')).toEqual([]);
  });
});

describe('selecting passages within a budget', () => {
  it('returns the matching passages in document order', () => {
    const selection = selectPassages(splitPassages(HEADED), 'Jamf Pro compliance benchmarks issues', 5000);

    expect(selection.chosen.map(passage => passage.index)).toEqual(
      [...selection.chosen.map(passage => passage.index)].sort((a, b) => a - b),
    );
    expect(selection.cut).toBe(false);
    expect(selection.chosen.length).toBeGreaterThan(0);
  });

  it('shows at most three passages, and counts the rest as omitted', () => {
    const passages = splitPassages(HEADING_FREE, 40);

    const selection = selectPassages(passages, 'configuration profile', 5000);

    expect(selection.chosen).toHaveLength(3);
    expect(selection.omitted).toBe(passages.length - 3);
  });

  it('stays inside the budget by taking a smaller passage further down', () => {
    const passages = splitPassages(HEADED);
    const budget = estimateTokens(passages[2]?.text ?? '') + 1;

    const selection = selectPassages(passages, 'compliance benchmarks known issues', budget, 3);

    expect(selection.chosen.map(passage => passage.heading?.title)).toEqual(['Known Issues']);
    expect(selection.chosen[0]?.tokenCount).toBeLessThanOrEqual(budget);
    expect(selection.cut).toBe(false);
  });

  it('cuts the best passage when not even that one fits', () => {
    const selection = selectPassages(splitPassages(HEADED), 'OIDC SSO prerequisites', 20);

    expect(selection.chosen).toHaveLength(1);
    expect(selection.chosen[0]?.heading?.title).toBe('Frequently Asked Questions');
    expect(selection.chosen[0]?.tokenCount).toBeLessThanOrEqual(20);
    expect(selection.cut).toBe(true);
  });

  it('chooses nothing when no passage matches', () => {
    const selection = selectPassages(splitPassages(HEADED), 'FileVault recovery key escrow', 5000);

    expect(selection.chosen).toEqual([]);
    expect(selection.omitted).toBe(3);
  });

  it('answers a one-paragraph article with that paragraph', () => {
    const tiny = 'Jamf Connect replaces the macOS login window with one that authenticates against your identity provider.';

    const selection = selectPassages(splitPassages(tiny), 'login window identity provider', 5000);

    expect(selection.chosen.map(passage => passage.text)).toEqual([tiny]);
    expect(selection.omitted).toBe(0);
  });
});
