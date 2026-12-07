/**
 * Security sanitization utilities
 *
 * Functions for sanitizing user-controlled or externally-sourced content
 * before interpolation into Markdown output or client-facing error messages.
 */

/**
 * Escape Markdown special characters in text to prevent Markdown injection,
 * and keep the text on one line.
 * Use this for titles, snippets, and other text interpolated into Markdown.
 *
 * `<` is escaped because CommonMark passes an HTML tag or comment in text
 * through as HTML, and an `&` that starts a named character reference
 * because CommonMark decodes the reference: the text "&lt;" would render as
 * "<". A numeric one (`&#60;`) is already broken by its escaped `#`. A
 * search snippet needs both since 2026-09-28: it now holds the excerpt's
 * text, which can quote a plist's `<key>`, where it used to drop every `<`
 * and keep the references undecoded.
 *
 * Each such text is written into one line: a heading, a list item, a quote.
 * So a run of whitespace that holds a line break or a tab is one space, and
 * the other characters of {@link UNSAFE_IN_TITLE} are dropped, before
 * anything is escaped. Until 2026-09-28 a title holding a newline ended its
 * line, and the next could start a block of its own: a TOC title
 * "Policies\n- [x](…)" added an item to the list. The spaces of a line, a
 * no-break space among them, are left as they are.
 */
export function sanitizeMarkdownText(text: string): string {
  return text
    .replace(/[\s\u0085]+/g, run => (LINE_BREAK_OR_TAB.test(run) ? ' ' : run))
    .replace(UNSAFE_IN_TITLE, '')
    .replace(/[[\]()#*_`~<>!|\\]|&(?=[A-Za-z][A-Za-z0-9]*;)/g, '\\$&');
}

/**
 * The whitespace that ends a line, in Markdown or in a reader of it: CR, LF,
 * VT, FF, NEL and the line and paragraph separators; and the tab.
 */
const LINE_BREAK_OR_TAB = /[\t\n\v\f\r\u0085\u2028\u2029]/;

/**
 * Sanitize a URL for use in Markdown link syntax.
 * - Only allows https: protocol
 * - Percent-encodes parentheses to prevent breaking Markdown links
 * - Returns '#' for invalid or non-https URLs
 */
export function sanitizeMarkdownUrl(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') {
      return '#';
    }
    return url.replace(/\(/g, '%28').replace(/\)/g, '%29');
  } catch {
    return '#';
  }
}

/**
 * Whether `value` can sit in a url fragment, and in Markdown as it stands.
 *
 * The shape every live support.jamf.com heading anchor has (`h_` and ten hex
 * digits, on all 8 headings of the sampled article, 2026-12-07). What reads
 * this is a heading anchor, on both sides of the passage pipeline: where one
 * is collected, so a page cannot put Markdown of its own into a reply through
 * it, and where a passage publishes its address, which goes out on the
 * structured channel too and is escaped as Markdown on neither.
 */
export function isUrlFragment(value: string): boolean {
  return URL_FRAGMENT.test(value);
}

const URL_FRAGMENT = /^[A-Za-z0-9_.:-]{1,64}$/;

/**
 * Extract and sanitize an error message from an unknown thrown value.
 */
export function getSafeErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : 'Unknown error occurred';
  return sanitizeErrorMessage(raw);
}

/**
 * Sanitize error messages before returning to clients.
 * - Removes absolute file paths
 * - Removes stack traces
 */
export function sanitizeErrorMessage(message: string): string {
  let sanitized = message;

  // Remove absolute file paths (Unix and Windows)
  sanitized = sanitized.replace(/(?<![:/\w.])\/[\w./-]+\.\w{1,4}/g, '<path>');
  sanitized = sanitized.replace(/[A-Z]:\\[\w.\\-]+\.\w{1,4}/g, '<path>');

  // Remove stack traces (lines starting with "at ")
  sanitized = sanitized.replace(/\n\s*at\s+.+/g, '');

  return sanitized;
}

/**
 * Characters a title must not carry: the controls, of which a newline would
 * end the Markdown list item a title is written into; the line and paragraph
 * separators; and the bidi marks, embeddings, overrides and isolates, which
 * reorder the text around them when it is displayed.
 *
 * A slug can spell any of them as an escape, which `titleFromSlug` keeps as
 * written. A title a static source lists for a page is stripped of them
 * ({@link listedTitle}), since 2026-09-28, when this moved here from
 * sitemap-service.ts. Since the same day, `sanitizeMarkdownText` removes
 * them from any text it writes into markdown, and writes a line break or tab
 * among them as a space.
 */
export const UNSAFE_IN_TITLE = /[\p{Cc}\u061C\u200E\u200F\u2028\u2029\u202A-\u202E\u2066-\u2069]/gu;

/**
 * A title as a listing gives it, fit to show: each run of whitespace, a
 * newline or a no-break space among them, made one space; the characters no
 * title may carry ({@link UNSAFE_IN_TITLE}) removed; and trimmed. Undefined
 * for one that leaves nothing.
 *
 * `titleFromSlug` keeps such a character out of a title made from a slug, and
 * a listed title must not bring one in. Of support.jamf.com's 820 en titles,
 * 10 hold a double space and one ends in a no-break space (2026-09-28).
 *
 * Read by the search title index and concepts.jamf.com's tables of contents
 * (static-titles.ts), and, since 2026-09-28, when this moved here from there,
 * by a support.jamf.com collection's list of articles and an article's
 * related articles (intercom-service.ts).
 */
export function listedTitle(text: string): string | undefined {
  const title = text.replace(/\s+/g, ' ').replace(UNSAFE_IN_TITLE, '').replace(/ {2,}/g, ' ').trim();
  return title === '' ? undefined : title;
}
