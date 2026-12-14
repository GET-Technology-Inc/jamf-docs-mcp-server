/**
 * Unit tests for cleanSnippet function
 */

import { describe, it, expect } from 'vitest';
import { cleanSnippet } from '../../src/core/services/content-parser.js';

describe('cleanSnippet', () => {
  it('should pass through normal snippets unchanged', () => {
    const snippet = 'This article explains how to deploy configuration profiles to managed devices using Jamf Pro.';
    expect(cleanSnippet(snippet, 'Config Profiles', 'Jamf Pro')).toBe(snippet);
  });

  it('should strip breadcrumb prefix starting with Home >', () => {
    const snippet = 'Home > Jamf Pro > Computer Management > Configuration Profiles';
    const result = cleanSnippet(snippet, 'Configuration Profiles', 'Jamf Pro');
    // After stripping "Home > ...", what remains is short, so fallback kicks in
    expect(result).toBe('Configuration Profiles \u2014 Jamf Pro');
  });

  it('should strip navigation prefix with > separators', () => {
    const snippet = 'Jamf Pro > Enrollment > Settings > This article explains how to configure automated device enrollment in your organization.';
    const result = cleanSnippet(snippet, 'Enrollment Settings', 'Jamf Pro');
    // The breadcrumb pattern matches, stripping the prefix
    expect(result).not.toContain('Jamf Pro > Enrollment > Settings');
  });

  it('should use fallback for empty snippets', () => {
    const result = cleanSnippet('', 'Test Article', 'Jamf Pro');
    expect(result).toBe('Test Article \u2014 Jamf Pro');
  });

  it('should use fallback for very short snippets (< 50 chars)', () => {
    const result = cleanSnippet('See also:', 'Test Article', 'Jamf Pro');
    expect(result).toBe('Test Article \u2014 Jamf Pro');
  });

  it('should use title-only fallback when product is null', () => {
    const result = cleanSnippet('', 'Test Article', null);
    expect(result).toBe('Test Article');
  });

  it('should use title-only fallback when product is empty', () => {
    const result = cleanSnippet('short', 'Test Article', '');
    expect(result).toBe('Test Article');
  });

  it('should keep snippets that are exactly 50 characters', () => {
    const snippet = 'A'.repeat(50);
    expect(cleanSnippet(snippet, 'Title', 'Product')).toBe(snippet);
  });

  it('should decode character references once, after the tags are stripped', () => {
    const snippet = '<span class="kwicstring">Set it to &quot;Basic&quot; in the user&#x27;s '
      + '&lt;dict&gt;, and write the text &amp;lt;key&amp;gt; as it is.</span>';
    expect(cleanSnippet(snippet, 'Title', 'Product'))
      .toBe('Set it to "Basic" in the user\'s <dict>, and write the text &lt;key&gt; as it is.');
  });

  it('should keep a < decoded from a reference, and still strip a stray raw one', () => {
    const snippet = 'A stray > from a cut fragment, then the text &lt;script&gt; a page shows as text.';
    expect(cleanSnippet(snippet, 'Title', 'Product'))
      .toBe('A stray  from a cut fragment, then the text <script> a page shows as text.');
  });
});

/**
 * A whole sentence is kept however short. Until 2026-12-15 every excerpt
 * under 50 characters was replaced by the title and product: live that day,
 * "Jamf Connect Release Notes", whose whole excerpt is "See what's new with
 * Jamf Connect.", had the snippet "Jamf Connect Release Notes — Jamf
 * Connect". The excerpts here are live ones (2026-12-15) but where marked.
 */
describe('cleanSnippet with a short excerpt', () => {
  it.each([
    ['See what\'s new with Jamf Connect.', 'Jamf Connect Release Notes'],
    ['See what\'s new with Jamf Protect.', 'Jamf Protect Release Notes'],
    ['Neuigkeiten bei Jamf Connect.', 'Jamf Connect Versionshinweise'],
    // Not live: a sentence that ends in a closing quote or bracket, or in ! or ?.
    ['Use the "Restart" command.', 'Restart'],
    ['Is my Mac supported?', 'macOS Support'],
    // Not live: a Japanese sentence of under 50 Latin characters' worth.
    ['新機能を確認します。', 'リリースノート'],
  ])('keeps %j, a whole sentence', (excerpt, title) => {
    expect(cleanSnippet(excerpt, title, 'Jamf Connect')).toBe(excerpt);
  });

  it('keeps it as the reader sees it: references decoded', () => {
    expect(cleanSnippet('See what&#x27;s new with Jamf Connect.', 'Notes', 'Jamf Connect'))
      .toBe('See what\'s new with Jamf Connect.');
  });

  it('replaces one sent in spans, as cut around the words searched for', () => {
    // A cut can start with a capital: the first word of this one is a product
    // name (test/fixtures/search-response.json).
    expect(cleanSnippet('<b>Pro</b> using <b>Jamf</b> <b>Pro\'s</b> hosted service discovery.', 'Hosting', 'Jamf Pro'))
      .toBe('Hosting \u2014 Jamf Pro');
    expect(cleanSnippet('<span class="kwicstring">See what\'s new with Jamf Connect.</span>', 'Notes', 'Jamf Connect'))
      .toBe('Notes \u2014 Jamf Connect');
  });

  it.each([
    // A release note of one line, with no full stop.
    ['Third-party library update', 'Third-party library update'],
    ['See also:', 'Test Article'],
    // A fragment cut from the middle of a sentence.
    ['and then restart the computer.', 'Restarting'],
    ['...the computer restarts.', 'Restarting'],
    ['…the computer restarts.', 'Restarting'],
    // One word.
    ['Overview.', 'Overview'],
    // The title again.
    ['Managing Apps.', 'Managing Apps.'],
  ])('replaces %j, which is no sentence of its own', (excerpt, title) => {
    expect(cleanSnippet(excerpt, title, 'Jamf Pro')).toBe(`${title} — Jamf Pro`);
  });
});
