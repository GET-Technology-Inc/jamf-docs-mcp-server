/**
 * The advisory lines the views put under a heading: a note the server wrote,
 * read as markdown, and one the App wrote around text it was given, read as
 * text.
 *
 * Until 2026-12-15 there was one kind, in app.ts, and it read everything as
 * markdown. The server writes its notes for the text channel too, which is
 * markdown, so they are read as it, but the App's own budget notes put a result's or
 * a table-of-contents entry's title inside quotes, and `queryNote` quotes the
 * phrase the reader typed: a title or a phrase with an asterisk in it was
 * shown in italics with its asterisks gone, one with a backslash lost the
 * backslash, and one with `[x](https://…)` in it became a link. None of the
 * 1,201 table-of-contents titles of Jamf Pro, Jamf School, Jamf Protect, Jamf
 * Connect and the Jamf Pro release notes had one of those characters that day,
 * but the search `「*FileVault* xyzzy」` came back with 50 results and a
 * `queryNote` that quotes it as typed, which read as markdown shows
 * "FileVault" in italics.
 *
 * Kept out of app.ts so it can be tested on its own, as toc.ts is: importing
 * app.ts runs its top-level wiring and throws outside a browser.
 */

import { esc } from './escape.js';
import { inline } from './markdown.js';

/** How loud a notice is: `warning` for one that changes what the reader is looking at. */
export type NoticeLevel = 'info' | 'warning';

/**
 * Whether a value is a string worth rendering. The payload is cast, not
 * validated (see `classify` in app.ts), so an optional string is `unknown`.
 */
function shown(text: unknown): text is string {
  return typeof text === 'string' && text !== '';
}

/** An advisory line the server wrote, read as markdown. Nothing for an empty or malformed one. */
export function notice(text: unknown, level: NoticeLevel = 'info'): string {
  return shown(text)
    ? `<p class="notice" data-level="${level}">${inline(esc(text))}</p>`
    : '';
}

/**
 * An advisory line read as text: one the App wrote around a title, or one
 * the server wrote around what the reader typed. Nothing for an empty or
 * malformed one.
 */
export function textNotice(text: unknown, level: NoticeLevel = 'info'): string {
  return shown(text)
    ? `<p class="notice" data-level="${level}">${esc(text)}</p>`
    : '';
}
