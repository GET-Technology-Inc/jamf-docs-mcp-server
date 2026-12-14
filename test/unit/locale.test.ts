/**
 * Unit tests for locale/i18n support
 *
 * Ground truth: FluidTopics availableUiLocales config (verified 2026-03-29)
 * These locale codes are hardcoded here as the source of truth.
 * If a test fails, it means the code drifted from the official values.
 */

import { describe, it, expect } from 'vitest';
import {
  SUPPORTED_LOCALES,
  SUPPORTED_LOCALE_IDS,
  DEFAULT_LOCALE,
  isLocaleId,
  toValidLocale,
} from '../../src/core/constants.js';
import { extractLocaleFromUrl } from '../../src/core/utils/url.js';
import { completeLanguage } from '../../src/core/completions.js';

// Ground truth: every locale that carries at least one map in
// `/api/khub/maps`. Re-measured 2026-09-14 (676 maps) and unchanged at
// 2026-09-18 (678) — the roster is the stable part, the map count is not.
//
// The previous note here said it-IT, pt-BR and zh-CN appeared in
// availableContentLocales "but they have no content". That has stopped being
// true — each now carries the Jamf Parent and Jamf Teacher guides (2 maps
// apiece) and each returns a real TOC in its own language. They are declared
// alongside th-TH, whose content is exactly the same two publications.
const OFFICIAL_LOCALES: Record<string, string> = {
  'en-US': 'English',
  'ja-JP': '日本語',
  'zh-TW': '繁體中文',
  'de-DE': 'Deutsch',
  'es-ES': 'Español',
  'fr-FR': 'Français',
  'nl-NL': 'Nederlands',
  'th-TH': 'ไทย',
  'it-IT': 'Italiano',
  'pt-BR': 'Português (Brasil)',
  'zh-CN': '简体中文',
};
const OFFICIAL_LOCALE_CODES = Object.keys(OFFICIAL_LOCALES);

describe('SUPPORTED_LOCALES', () => {
  it('should default to en-US', () => {
    expect(DEFAULT_LOCALE).toBe('en-US');
  });

  it('should contain exactly the locales Jamf publishes in', () => {
    expect(SUPPORTED_LOCALE_IDS).toEqual(OFFICIAL_LOCALE_CODES);
  });

  it('should have correct display names matching official values', () => {
    for (const [code, name] of Object.entries(OFFICIAL_LOCALES)) {
      expect(SUPPORTED_LOCALES[code as keyof typeof SUPPORTED_LOCALES].name).toBe(name);
    }
  });
});

describe('extractLocaleFromUrl', () => {
  it('should extract each official locale from its URL', () => {
    for (const code of OFFICIAL_LOCALE_CODES) {
      const url = `https://learn.jamf.com/${code}/bundle/jamf-pro-documentation/page/Overview.html`;
      expect(extractLocaleFromUrl(url)).toBe(code);
    }
  });

  it('should return en-US for unsupported locale in URL', () => {
    expect(extractLocaleFromUrl(
      'https://learn.jamf.com/ko-KR/bundle/jamf-pro-documentation/page/Overview.html'
    )).toBe('en-US');
  });

  it('should return en-US for invalid URL', () => {
    expect(extractLocaleFromUrl('not-a-url')).toBe('en-US');
  });

  it('should return en-US for URL without path', () => {
    expect(extractLocaleFromUrl('https://learn.jamf.com')).toBe('en-US');
  });
});

// What SUPPORTED_LOCALES inherits is no locale. Until 2026-12-15 both read it
// with `in`, which takes inherited keys, and answered each of these as one.
const INHERITED_KEYS = ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf'];

describe('inherited object keys are not locales', () => {
  it.each(INHERITED_KEYS)('isLocaleId(%j) is false', (key) => {
    expect(isLocaleId(key)).toBe(false);
  });

  it.each(INHERITED_KEYS)('toValidLocale(%j) is the default locale', (key) => {
    expect(toValidLocale(key)).toBe(DEFAULT_LOCALE);
  });

  it.each(INHERITED_KEYS)('extractLocaleFromUrl reads no locale off a url whose first segment is %j', (key) => {
    expect(extractLocaleFromUrl(`https://learn.jamf.com/${key}/bundle/jamf-pro-documentation/page/Overview.html`))
      .toBe(DEFAULT_LOCALE);
  });

  it('every locale id is still one', () => {
    expect(OFFICIAL_LOCALE_CODES.filter(code => !isLocaleId(code) || toValidLocale(code) !== code)).toEqual([]);
  });
});

describe('completeLanguage', () => {
  it('should return every published locale for empty input', () => {
    expect(completeLanguage('')).toEqual(OFFICIAL_LOCALE_CODES);
  });

  it('should return every published locale for undefined input', () => {
    expect(completeLanguage(undefined)).toEqual(OFFICIAL_LOCALE_CODES);
  });

  // Two now, in declaration order: Jamf publishes the Parent and Teacher
  // guides in Simplified Chinese as well as Traditional.
  it('should filter by prefix "zh"', () => {
    expect(completeLanguage('zh')).toEqual(['zh-TW', 'zh-CN']);
  });

  it('should filter by prefix "ja"', () => {
    expect(completeLanguage('ja')).toEqual(['ja-JP']);
  });

  it('should filter by prefix "th"', () => {
    expect(completeLanguage('th')).toEqual(['th-TH']);
  });

  it('should return empty array for non-matching input', () => {
    expect(completeLanguage('xx')).toEqual([]);
  });
});
