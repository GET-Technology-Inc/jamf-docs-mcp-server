/**
 * Locale constants for Jamf documentation
 */

// Supported locales for Jamf documentation (learn.jamf.com)
export const DEFAULT_LOCALE = 'en-US';

/**
 * Every locale Jamf actually publishes documentation in.
 *
 * Measured against all 676 maps of `/api/khub/maps` on 2026-09-14, ordered by
 * how much content each carries:
 *
 *   en-US 198 maps / 97 families    nl-NL 10 / 10
 *   fr-FR  94 / 55                  pt-BR  2 / 2
 *   de-DE  93 / 54                  th-TH  2 / 2
 *   es-ES  93 / 54                  zh-CN  2 / 2
 *   ja-JP  93 / 54                  it-IT  2 / 2
 *   zh-TW  87 / 48
 *
 * Both columns move with Jamf's publishing: 11.32.0 alone added 14 maps
 * between the 2026-09-02 and 2026-09-14 measurements, and en-US went from 97
 * families to 98 by 2026-09-18. An earlier version of this comment said the
 * family column "did not move at all" and invited the reader to ignore drift
 * in it — which is exactly the drift that then happened. Only the ORDERING is
 * load-bearing here, so any later mismatch in either column is Jamf
 * publishing rather than a defect.
 *
 * `it-IT`, `pt-BR` and `zh-CN` were previously left undeclared on the reading
 * that Fluid Topics listed them in `availableContentLocales` without shipping
 * anything under them. That is no longer true: each carries the Jamf Parent
 * and Jamf Teacher guides, and each returns a real five-node TOC in its own
 * language ("Introduzione a Jamf Parent", "Introdução ao Jamf Parent",
 * "开始使用Jamf Parent"). They sit at the bottom of the list for the same
 * reason th-TH does — those two guides are published in 11 locales, the
 * widest in the library, while everything else tops out at seven (the Jamf
 * Parent, Jamf Teacher and Jamf School Blueprints configuration guides).
 *
 * The MCP App bundles this list, names and all (app-ui/language.ts, since
 * 2026-09-28), so editing it means regenerating
 * src/core/apps/generated/app-html.ts with `npm run build:app-ui`: CI's "App
 * UI bundle is up to date" check fails until then.
 */
export const SUPPORTED_LOCALES = {
  'en-US': { name: 'English' },
  'ja-JP': { name: '日本語' },
  'zh-TW': { name: '繁體中文' },
  'de-DE': { name: 'Deutsch' },
  'es-ES': { name: 'Español' },
  'fr-FR': { name: 'Français' },
  'nl-NL': { name: 'Nederlands' },
  'th-TH': { name: 'ไทย' },
  'it-IT': { name: 'Italiano' },
  'pt-BR': { name: 'Português (Brasil)' },
  'zh-CN': { name: '简体中文' },
} as const;

export type LocaleId = keyof typeof SUPPORTED_LOCALES;
export const SUPPORTED_LOCALE_IDS = Object.keys(SUPPORTED_LOCALES) as [string, ...string[]];

/**
 * Whether `candidate` is one of this server's locale ids.
 *
 * Its own keys only. `candidate in SUPPORTED_LOCALES` also took what the
 * object inherits, so until 2026-12-15 `toValidLocale('constructor')` and
 * `extractLocaleFromUrl('https://learn.jamf.com/toString/bundle/…')` answered
 * `constructor` and `toString` as locales, and `__proto__` and
 * `hasOwnProperty` alike. Nothing reached that with such a value: every tool
 * input is checked against SUPPORTED_LOCALE_IDS first, and the topic
 * resolver only reads a `xx-XX` segment. But both are exported, and an
 * embedder's value went through unchecked.
 */
export function isLocaleId(candidate: string): candidate is LocaleId {
  return Object.hasOwn(SUPPORTED_LOCALES, candidate);
}

export function toValidLocale(candidate: string): LocaleId {
  return isLocaleId(candidate) ? candidate : DEFAULT_LOCALE;
}
