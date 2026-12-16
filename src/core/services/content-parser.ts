/**
 * Content Parser — HTML → Markdown article structure
 *
 * Handles:
 * - HTML cleaning (remove scripts, fix relative URLs)
 * - HTML → Markdown conversion (Turndown)
 * - Article structure extraction (title, breadcrumb, related articles)
 * - Search snippet cleaning
 */

import * as cheerio from 'cheerio';
import TurndownService from 'turndown';
import { DOCS_BASE_URL, SELECTORS } from '../constants.js';
import type { SelectorSet } from '../constants/limits.js';
import { INTERNAL_LINK_SELECTOR, type InternalLinkResolver } from './ft-internal-link.js';
import { IMAGE_URI_PREFIX } from './inline-images.js';
import { titleProductSnippet } from './snippet.js';
import { CJK_CHARACTER } from '../utils/cjk.js';

// Defined in snippet.ts, which loads neither cheerio nor Turndown.
export { titleProductSnippet };

// ─── Turndown instance ──────────────────────────────────────────

const turndown = new TurndownService({
  headingStyle: 'atx',
  codeBlockStyle: 'fenced',
  bulletListMarker: '-',
  emDelimiter: '*',
  strongDelimiter: '**',
});

turndown.addRule('codeBlocks', {
  filter: 'pre',
  replacement: (content, node) => {
    const nodeElement = node as unknown as {
      querySelector?: (s: string) => { className?: string } | null;
    };
    const codeElement = nodeElement.querySelector?.('code');
    const language = codeElement?.className?.replace('language-', '') ?? '';
    return `\n\`\`\`${language}\n${content.trim()}\n\`\`\`\n`;
  },
});

turndown.addRule('stripScripts', {
  filter: ['script', 'style', 'noscript'],
  replacement: (): string => '',
});

/** An `<img>` as Turndown hands it over. */
interface ImageNode { nodeName: string; getAttribute: (name: string) => string | null }

/**
 * An image's alt text on one line, as both image rules write it. Takes the
 * node Turndown hands a rule, whose type the library does not narrow.
 */
function imageAlt(node: unknown): string {
  return ((node as ImageNode).getAttribute('alt') ?? '').replace(/\s+/g, ' ').trim();
}

/**
 * An image whose bytes this server has stored, written as a Markdown image
 * at the `jamf-docs://image/{sha256}.{ext}` ref that reads them back.
 *
 * The ref is written before Turndown runs, onto the `src` of every inline
 * image the store accepted (`inline-images.ts`), so the rule below no longer
 * matches it and this one does. Its own rule rather than Turndown's stock
 * image rule because the alt text is escaped here exactly as the rule below
 * escapes it — through this module's `turndown.escape`, which escapes a `<`
 * and the `&` of a character reference as well — and because the ref needs
 * none of the stock rule's destination escaping: it holds nothing but hex and
 * one dot.
 */
turndown.addRule('storedInlineImages', {
  filter: (node): boolean => {
    const image = node as unknown as ImageNode;
    return image.nodeName === 'IMG'
      && (image.getAttribute('src') ?? '').trim().startsWith(IMAGE_URI_PREFIX);
  },
  replacement: (_content, node): string => {
    const image = node as unknown as ImageNode;
    return `![${turndown.escape(imageAlt(node))}](${(image.getAttribute('src') ?? '').trim()})`;
  },
});

/**
 * An image a page carries inline, as a `data:` URI, that was **not** stored,
 * and what is written for it instead: `(image: <alt>)`, or `(image)` when it
 * has no alt text.
 *
 * What reaches this rule is an SVG, an unregistered media type, a `data:` URI
 * that is not base64, an image over the size ceiling, or any image at all
 * when the caller stores none — `parseArticle` is a published deep import and
 * a call that passes no store parses exactly as it did in 6.2.1.
 *
 * Turndown writes an image as `![alt](src)`, and a `data:` src is the whole
 * image in base64. Scanned live on 2026-12-15, 569 of the 7,198 topics of the
 * latest edition of each of 83 en-US learn.jamf.com publications inline
 * 1,014 such images, 196 MB of them in all, 707 with no alt text. The
 * smallest are toolbar icons of 1-2 KB: in "Removing Jamf Components from
 * Computers Enrolled Using a PreStage Enrollment" (Jamf Pro 11.34.0) the
 * 894-character URI of the icon in "click Expand [icon] next to an item" was
 * half of the article's 1,804 characters of markdown: written as `(image)`,
 * 456 tokens are 233. "The Jamf Pro Dashboard" holds one 107 KB screenshot,
 * and its 27,203 tokens are 403. The largest, in Jamf Setup and Reset's
 * "Enabling Jamf Setup With Single Sign-On", is 5 MB. A model reads nothing
 * of an image from its base64, every character of which is charged against
 * `maxTokens`, and the text around it is cut to make room.
 *
 * So the image is named where it stood, which keeps the sentence around an
 * icon whole, by the text the page gives for it. An image at an address is
 * written as Turndown writes it.
 */
turndown.addRule('inlineDataImages', {
  filter: (node): boolean => {
    const image = node as unknown as ImageNode;
    return image.nodeName === 'IMG' && /^\s*data:/i.test(image.getAttribute('src') ?? '');
  },
  replacement: (_content, node): string => {
    const alt = imageAlt(node);
    return alt === '' ? '(image)' : `(image: ${turndown.escape(alt)})`;
  },
});

/**
 * `<`, and the `&` that starts a character reference, named or numeric.
 * CommonMark reads both in text, and Turndown escapes neither.
 *
 * Turndown escapes each text node on its own, so a reference the page splits
 * across elements (`&amp;<span>lt;</span>`) is not seen, and is decoded.
 */
const MARKUP_IN_TEXT = /<|&(?=[A-Za-z][A-Za-z0-9]*;|#[0-9]+;|#[Xx][0-9A-Fa-f]+;)/g;

const escapeMarkdownSyntax = turndown.escape.bind(turndown);

/**
 * A page's text, escaped as Turndown escapes it, and its `<` and the `&` of
 * each character reference as well.
 *
 * Turndown escapes what would be Markdown syntax (`*`, `_`, `[`, a leading
 * `>` or `#`, …) but not `<` or `&`, and CommonMark passes a `<` that opens
 * something tag-shaped through as HTML and decodes `&lt;`, `&amp;` or
 * `&#60;`. The text is decoded by the time Turndown sees it, so until
 * 2026-09-28 a page that shows `<name>` or the text "&lt;" was written as
 * `<name>` and `&lt;`, which render as a tag, showing nothing, and as "<".
 * Live that day, the options `-target <target volume>` and `-name <name>` of
 * "Updating the Hostname and the Local Hostname Using a Policy" rendered as
 * `-target` and `-name`, and the table of "Entity Equivalents for Disallowed
 * XML Characters" gave `<` as the entity of `<`.
 *
 * Added after Turndown's escapes, which escape every backslash of the text,
 * so no backslash is escaped twice. Code is not text: Turndown hands the text
 * of a `<code>`, inline or in a `<pre>`, over unescaped, and CommonMark reads
 * neither escapes nor references in it. A `<pre>` with no `<code>` in it is
 * not code to Turndown, so its text is escaped like any other, inside the
 * fence the codeBlocks rule writes.
 *
 * GFM's extended autolinks (GitHub, micromark, marked) read a bare URL in
 * text up to a space or a `<`, backslashes and all. So a `\<` or `\&` right
 * after one gives the link its backslash, as Turndown's own `\_` in a bare
 * URL does, and a placeholder after it is read as a tag again. Writing the
 * `<` as `&lt;` instead does not help: the link takes that in too, and shows
 * it as written.
 */
turndown.escape = (text: string): string => escapeMarkdownSyntax(text).replace(MARKUP_IN_TEXT, '\\$&');

/**
 * How many cell conversions are running: zero outside the `tables` rule, one
 * inside {@link cellMarkdown}, and more only if a cell holds a table whose own
 * cells are converted. A table met while this is above zero is written flat
 * (see the `tables` rule), which is what bounds the recursion.
 *
 * Module state, like the Turndown instance it belongs to, and sound for the
 * same reason: a conversion is one synchronous call, so nothing else is
 * converting while this is non-zero.
 */
let cellDepth = 0;

/**
 * A cell's Markdown, flattened onto one line and safe inside a pipe row.
 *
 * Cells are converted through Turndown again so inline markup survives — a
 * `<code>` in a settings table is half the reason the row is worth reading.
 * A cell holding a nested table is converted too, with the inner table
 * written as the Markdown of its own cells in order rather than as pipes,
 * because a table cannot be nested inside a Markdown pipe row at all.
 *
 * Until 2026-12-16 such a cell fell back to its *text*, which is how an image
 * inside a nested table was dropped without even the `(image)` placeholder: an
 * `<img>` has no text, so `textContent` had nothing of it. A `<code>` in one
 * lost its markup the same way. The inner table still contributes no pipes —
 * it is one line of its cells' Markdown — so a nested table degrades as it
 * did, only without taking its contents with it.
 */
function cellMarkdown(cell: { innerHTML: string; textContent: string | null }): string {
  cellDepth++;
  let markdown: string;
  try {
    markdown = turndown.turndown(cell.innerHTML);
  } finally {
    cellDepth--;
  }
  return markdown
    // A pipe row is one line by definition, so paragraphs and list items in a
    // cell collapse to sentences rather than breaking the table apart.
    .replace(/\s*\n+\s*/g, ' ')
    // The pipe, and nothing else. Every backslash of the cell's text is
    // escaped already, as Turndown escaped it, so a `\|` the page shows is
    // `\\|` here and `\\\|` below: an escaped backslash, then an escaped
    // pipe. Until 2026-09-28 the backslashes were escaped again, which undid
    // Turndown's escapes: `*` and `\d` in the table of "Common Regex
    // Patterns" read `\\*` and `\\\\d`, which render as "\*" and "\\d". A
    // backslash in a code span is the page's own, and is left as it is: GFM
    // reads `\|` as `|` there too. So a span holding `\|` is `\\|` here, which
    // GitHub (cmark-gfm) and markdown-it show as `\|`; micromark and marked
    // read the `\\` as an escaped backslash and end the cell at the pipe.
    // Until that day the span read `\\\|`, which kept the row whole in every
    // renderer and showed `\\|` in each.
    //
    // So each pipe gains one backslash, and nothing else changes. The pattern
    // takes a backslash together with the character after it, so a pipe is
    // met either on its own or right after a backslash, and is escaped either
    // way; any other backslash pair is kept as it is.
    .replace(/\\[\s\S]|\|/g, escapeCellPipe)
    .trim();
}

/**
 * Markdown made safe inside a pipe row: each pipe escaped, as
 * {@link cellMarkdown} escapes one, and nothing else changed. For markdown
 * whose text is escaped already, as Turndown escapes it; support.jamf.com's
 * table cells (intercom-service.ts) since 2026-12-15.
 */
export function escapeTableCellPipes(markdown: string): string {
  return markdown.replace(/\\[\s\S]|\|/g, escapeCellPipe);
}

/**
 * A pipe escaped: `|` as `\|`, and a code span's `\|` as `\\|`. Any other
 * backslash pair, an escape Turndown wrote or a code span's own, is returned
 * as it is.
 *
 * A replace of each pipe on its own writes the same, but CodeQL reads it as
 * escaping that leaves backslashes out (js/incomplete-sanitization), as it
 * read the first version of this rule. Here that is not so: every backslash
 * of a cell's text is Turndown's escape already, and until 2026-09-28 the
 * cell escaped them again, doubling each one.
 */
function escapeCellPipe(token: string): string {
  if (token === '|') { return '\\|'; }
  if (token === '\\|') { return '\\\\|'; }
  return token;
}

/**
 * Tables, as GFM pipe tables.
 *
 * Turndown's core has no table handling: left to itself it visits the cells as
 * ordinary block content and emits their text separated by blank lines, so a
 * two-column settings reference arrives as an alternating run of labels and
 * descriptions with nothing saying which belongs to which. It is not a
 * rendering problem a client can fix — the relationship is gone before the
 * markdown is written — and it reaches the model on the text channel and the
 * MCP App on the structured one identically.
 *
 * Jamf's admin guides are full of these: the repo's own captured article
 * fixture carries two tables and twenty-six rows.
 *
 * Written here rather than pulled from `turndown-plugin-gfm` because the
 * plugin brings strikethrough and task lists that this pipeline has no source
 * for, and because the header-row fallback below is specific to Jamf's markup,
 * which frequently omits `<thead>`.
 */
turndown.addRule('tables', {
  filter: 'table',
  replacement: (content, node): string => {
    interface Row {
      children: ArrayLike<{ innerHTML: string; textContent: string | null; tagName: string }>;
      closest: (s: string) => unknown;
    }
    const table = node as unknown as { querySelectorAll: (s: string) => ArrayLike<Row> };

    // A table inside a cell of another: `content` is its rows' cells as
    // Turndown's own block handling wrote them, each a block of its own, and
    // the cell this lands in collapses those to one line. No pipes, so the
    // outer row stays whole, and nothing of the inner table is lost — an
    // image in it is named or shown like any other.
    if (cellDepth > 0) {
      return content;
    }

    // `querySelectorAll` is a descendant query, so on a table containing
    // another it returns the inner table's rows too — and they were emitted a
    // second time, as extra rows of the outer table. `closest` puts each row
    // back with the table it belongs to.
    const rows = Array.from(table.querySelectorAll('tr')).filter(
      (row) => row.closest('table') === node,
    );
    if (rows.length === 0) {
      return '';
    }

    const cells = rows.map((row) => Array.from(row.children).map(cellMarkdown));
    const width = Math.max(...cells.map((row) => row.length));
    if (width === 0) {
      return '';
    }

    const pad = (row: string[]): string =>
      `| ${[...row, ...Array<string>(width - row.length).fill('')].join(' | ')} |`;

    // A table whose first row is all `<th>` has a header; one that is not still
    // needs a divider, because a pipe table without one is not a table. An
    // empty header row is the honest rendering of "these columns are unlabelled".
    const firstRow = rows[0];
    const hasHeader =
      firstRow !== undefined &&
      Array.from(firstRow.children).length > 0 &&
      Array.from(firstRow.children).every((cell) => cell.tagName.toLowerCase() === 'th');

    const header = hasHeader ? (cells[0] ?? []) : Array<string>(width).fill('');
    const body = hasHeader ? cells.slice(1) : cells;
    const divider = `|${' --- |'.repeat(width)}`;

    return `\n\n${pad(header)}\n${divider}\n${body.map(pad).join('\n')}\n\n`;
  },
});

// ─── HTML cleaning ──────────────────────────────────────────────

/** Per-source overrides for {@link cleanHtml}; every field defaults to learn.jamf.com's. */
export interface CleanHtmlOptions {
  /** Selector set for this source. Defaults to {@link SELECTORS}. */
  selectors?: SelectorSet;
  /** Origin that root-relative hrefs and srcs resolve against. Defaults to {@link DOCS_BASE_URL}. */
  linkBase?: string;
}

/**
 * Clean HTML content: remove unwanted elements, fix relative URLs.
 *
 * Both the selector set and the link base are parameters with learn.jamf.com
 * defaults rather than module constants, so a caller reading a different site
 * gets that site's markup rules. Existing single-argument callers — the
 * glossary path among them — are unaffected.
 */
export function cleanHtml($: cheerio.CheerioAPI, options?: CleanHtmlOptions): void {
  const selectors = options?.selectors ?? SELECTORS;
  // Root-relative links resolve against the site they came from. Hard-coding
  // learn.jamf.com here is what would point every internal link and image of
  // a second source at the wrong host — silently, since both produce a valid
  // absolute URL.
  const linkBase = options?.linkBase ?? DOCS_BASE_URL;

  $(selectors.REMOVE).remove();

  $('a[href^="/"]').each((_, el) => {
    const href = $(el).attr('href');
    if (href !== undefined && href !== '') {
      $(el).attr('href', `${linkBase}${href}`);
    }
  });

  $('img[src^="/"]').each((_, el) => {
    const src = $(el).attr('src');
    if (src !== undefined && src !== '') {
      $(el).attr('src', `${linkBase}${src}`);
    }
  });
}

/**
 * Turn Fluid Topics' `<span class="ft-internal-link" data-mapid data-tocid>`
 * into a real `<a href>`.
 *
 * Doing this during cleaning rather than at each read site is what makes one
 * change fix both halves of the symptom: the anchor is what Turndown renders
 * as a Markdown link, *and* what `SELECTORS.RELATED` — which is anchor-based,
 * as every other related-link source on the site is — can finally see.
 *
 * Spans the resolver cannot place are left untouched, so they degrade to the
 * plain text they already were. `data-tocid` cannot be turned into a URL
 * without the map's TOC, so the only way to emit an href here regardless would
 * be to invent one.
 */
export function linkInternalSpans(
  $: cheerio.CheerioAPI,
  resolve: InternalLinkResolver,
): void {
  $(INTERNAL_LINK_SELECTOR).each((_, el) => {
    const span = $(el);
    const mapId = span.attr('data-mapid') ?? '';
    const tocId = span.attr('data-tocid') ?? '';
    if (mapId === '' || tocId === '') {
      return;
    }

    const href = resolve(mapId, tocId);
    if (href === undefined) {
      return;
    }

    span.replaceWith($('<a></a>').attr('href', href).html(span.html() ?? ''));
  });
}

// ─── Article parsing ────────────────────────────────────────────

export interface ParsedArticleContent {
  title: string;
  content: string;
  breadcrumb: string[];
  relatedArticles: { title: string; url: string }[];
}

export interface ParseArticleOptions {
  includeRelated?: boolean;
  /**
   * Lookup for `ft-internal-link` spans. Without one those links keep the
   * pre-resolution behaviour: text in the content, absent from
   * `relatedArticles`. See {@link linkInternalSpans}.
   */
  resolveInternalLink?: InternalLinkResolver | undefined;
  /**
   * Selector set for the source this HTML came from.
   *
   * Optional, defaulting to learn.jamf.com's, because `parseArticle` is a
   * published deep-import (`./core/*` is in the package export map) and
   * making it required would be a breaking change for embedders.
   */
  selectors?: SelectorSet;
  /** Origin that root-relative hrefs and srcs resolve against. */
  linkBase?: string;
}

/**
 * Parse HTML into article structure (title, markdown content, breadcrumb).
 */
export function parseArticle(
  html: string,
  displayUrl: string,
  options?: ParseArticleOptions
): ParsedArticleContent {
  const $ = cheerio.load(html);
  const selectors = options?.selectors ?? SELECTORS;

  // Read the breadcrumb BEFORE cleanHtml, which is the only order that works.
  // A static source's REMOVE list includes `nav` — a documentation shell is
  // mostly navigation, and leaving it in put a sidebar in every article — and
  // the breadcrumb trail is itself a `nav`, so extracting afterwards read an
  // element that had already been deleted. That is why concepts.jamf.com
  // returned `breadcrumb: []` for every page while the selector looked right
  // (#285): two independent causes, and fixing either one alone still yields
  // nothing. Verified on a live guide page — correct selector plus stripped
  // nav gives [], early extraction plus the old selector gives [], and only
  // both together give ["Guides", "AI Governance"].
  //
  // Nothing else moves with it. Only the breadcrumb is read this early, and it
  // reads text rather than hrefs, so it needs neither the link rewriting nor
  // the internal-link resolution that follow. The generic `SELECTORS.REMOVE`
  // does not list `nav` at all, so the Fluid Topics path is unaffected either
  // way — and `article-service` already documents that `parsed.breadcrumb` is
  // empty for every FT article and takes its trail from the map index instead.
  const breadcrumb = $(selectors.BREADCRUMB)
    .map((_, el) => $(el).text().trim())
    .get()
    .filter(Boolean);

  cleanHtml($, {
    selectors,
    ...(options?.linkBase !== undefined ? { linkBase: options.linkBase } : {}),
  });

  // Before anything reads anchors: internal links are spans until this runs.
  const resolveInternalLink = options?.resolveInternalLink;
  if (resolveInternalLink !== undefined) {
    linkInternalSpans($, resolveInternalLink);
  }

  // Extract content — try FT API selectors first (most common path),
  // then fall back to generic page selectors.

  // 1. FT API returns HTML fragments wrapped in <div class="content-locale-...">
  let contentHtml = $('div[class*="content-locale"]').first().html() ?? '';

  // 2. Standard selectors for full HTML pages (article, .article-content, etc.)
  //    Checked before body wrappers because <article> is semantically broader
  //    and should take priority when both exist as siblings.
  if (contentHtml === '') {
    contentHtml = $(selectors.CONTENT).html() ?? '';
  }

  // 3. Common FT body wrappers (taskbody, conbody, refbody, etc.)
  if (contentHtml === '') {
    contentHtml = $('[class*="body"]').first().html() ?? '';
  }

  // 4. Fallback: inner HTML of <body> (cheerio wraps fragments in <html><body>)
  if (contentHtml === '') {
    contentHtml = $('body').html() ?? '';
  }

  // 5. Last resort: use raw HTML as-is
  if (contentHtml === '') {
    contentHtml = html;
  }

  const extractedTitle = $(selectors.TITLE).first().text().trim();
  const title = extractedTitle !== '' ? extractedTitle : 'Untitled';

  // Convert to Markdown and strip Turndown anchor artifacts from headings
  const content = turndown.turndown(contentHtml)
    .replace(/^(#{1,6}\s+)\[([^\]]*)\]\(#[^)]*\)/gm, '$1$2');

  // Extract related articles
  const relatedArticles = options?.includeRelated === true
    ? $(selectors.RELATED).map((_, el) => {
        const rawHref = $(el).attr('href') ?? '';
        if (rawHref === '' || rawHref.startsWith('#')) {
          return { title: '', url: '' };
        }
        let resolvedUrl: string;
        try {
          resolvedUrl = new URL(rawHref, displayUrl).toString();
        } catch {
          resolvedUrl = rawHref;
        }
        return {
          title: $(el).text().trim(),
          url: resolvedUrl,
        };
      }).get().filter(r => r.title !== '' && r.url !== '')
    : [];

  return { title, content, breadcrumb, relatedArticles };
}

// ─── Snippet cleaning ───────────────────────────────────────────

/**
 * The shortest excerpt `cleanSnippet` keeps, in characters of Latin text: a
 * shorter one is taken to say too little to show, and the title and product
 * are shown instead.
 */
const MIN_SNIPPET_LENGTH = 50;

/** A Han character, which `latinLength` counts as four. */
const HAN = /\p{Script=Han}/gu;

/**
 * A Hiragana or Katakana character, or a mark written with them, such as ー,
 * 、 and 。, which `latinLength` counts as one and a half. Not the combining
 * overline and dot below (U+0305, U+0323), which Unicode lists as written
 * with Kana too, and which a Latin text can hold.
 */
const KANA = /(?![\u0300-\u036F])[\p{Script_Extensions=Hiragana}\p{Script_Extensions=Katakana}]/gu;

/**
 * The length of `text` in characters of Latin text that say as much: a Han
 * character counts as four, a Hiragana or Katakana one as one and a half, and
 * every other character as one, as each did until 2026-09-28.
 *
 * Until then every excerpt was held to 50 characters, and a Chinese or
 * Japanese sentence says in 50 what an English one says in two to three times
 * as many. So whole sentences were replaced by the title and product: the
 * ja-JP course "構成プロファイル (Configuration Profiles)", whose excerpt is
 * the 40-character sentence
 * 登録済みのコンピュータとモバイルデバイスに構成プロファイルを作成して展開します。
 * ("Create and deploy configuration profiles to enrolled computers and
 * mobile devices."), had the snippet "構成プロファイル (Configuration
 * Profiles) — Jamf Pro". Of the 6,463 excerpts found by the same 22
 * searches in each of eight languages (live, 2026-09-28), 16 were replaced
 * in ja-JP, 18 in zh-TW and 3 in zh-CN. Now 15, 9 and 1 are: those that are
 * empty, and release notes of one line, such as "Third-party library
 * update", which is replaced in de-DE, fr-FR and es-ES too. In the other
 * languages none changed.
 *
 * The weights are fitted, by least squares, to the titles Jamf gives one page
 * in en-US and in Chinese or Japanese: 755 pages of Jamf Pro Documentation
 * 11.32.0 in ja-JP and 758 in zh-TW, and the Jamf Parent and Jamf Teacher
 * guides' 49 in each of ja-JP, zh-TW and zh-CN (2026-09-28). They give 3.81
 * for Han and 1.59 for Kana, with the titles' other characters, such as
 * product names, counted as one. Rounded, they make the ja-JP and zh-TW
 * titles of Jamf Pro 0.97 and 1.03 times as long as the English ones, where
 * they were 0.53 and 0.35. Thai is not weighted: the 49 guide titles in th-TH
 * are 1,524 characters, and in English 1,525. Nor is Hangul, which Jamf
 * publishes nothing in. Text with neither Han nor Kana in it, which is every
 * Latin excerpt, is counted as it was, in UTF-16 code units.
 */
function latinLength(text: string): number {
  const han = text.match(HAN)?.length ?? 0;
  const kana = text.match(KANA)?.length ?? 0;
  return text.length + han * 3 + kana * 0.5;
}

/**
 * A sentence's first character: anything but a lowercase letter, which starts
 * a fragment cut from the middle of one, or an ellipsis.
 */
const SENTENCE_START = /^(?![\p{Ll}.…])\S/u;

/** A sentence's end: a full stop, `!` or `?`, in any width, and a closing quote or bracket after it. */
const SENTENCE_END = /[.!?。！？][\p{Pe}\p{Pf}"']*$/u;

/**
 * Whether `excerpt`, the text of the excerpt Fluid Topics sent as `sent`, is
 * a whole sentence of two words or more, other than `title`: it was sent as
 * plain text, starts with no lowercase letter and ends with a full stop, `!`
 * or `?`. Chinese and Japanese put no space between words, so a sentence in
 * them has a space or not.
 *
 * Such an excerpt is a publication's description, no fragment cut from a
 * longer text around the words searched for, which Fluid Topics sends in
 * `kwicstring` and `kwicmatch` spans, and it says what the page is in its own
 * words, however short. Until 2026-12-15 one under 50 characters was
 * replaced by the title and product like any other: live that day, "Jamf
 * Connect Release Notes", whose excerpt is "See what's new with Jamf
 * Connect.", had the snippet "Jamf Connect Release Notes — Jamf Connect".
 * Of the 3,150 distinct excerpts of 74 live searches that day (15 queries in
 * each of en-US, de-DE, fr-FR and es-ES, 7 in ja-JP and zh-TW), 18 were
 * replaced. 10 now are not: the Jamf Connect and Jamf Protect release notes'
 * "See what's new" in each language. The 8 still replaced are 6 empty
 * excerpts, "Version initiale" (in a span, and no sentence) and "Nouveautés
 * concernant Jamf Protect" (no full stop).
 *
 * Plain text, as a cut can start with a capital: a product name, such as
 * "Pro using Jamf Pro's hosted service discovery." (test/fixtures). A whole
 * page of one short sentence in spans is replaced, as it was; none was
 * measured.
 */
function isWholeSentence(excerpt: string, sent: string, title: string): boolean {
  return !sent.includes('<') && SENTENCE_START.test(excerpt) && SENTENCE_END.test(excerpt)
    && (/\s/u.test(excerpt) || CJK_CHARACTER.test(excerpt)) && excerpt !== title.trim();
}

const NAV_PATTERNS = [
  /^Home\s*>/i,
  /^[\w\s]+>\s*[\w\s]+>\s*[\w\s]+/,
];

/**
 * Clean an HTML search snippet: strip tags, clean breadcrumb prefixes, and
 * decode its character references, so what is returned is the excerpt's text.
 */
export function cleanSnippet(
  snippet: string,
  title: string,
  product: string | null
): string {
  // Strip HTML tags — loop until stable to handle nested/malformed fragments
  let cleaned = snippet;
  let prev: string;
  do {
    prev = cleaned;
    cleaned = cleaned.replace(/<[^>]*>?/g, '').trim();
  } while (cleaned !== prev);

  for (const pattern of NAV_PATTERNS) {
    cleaned = cleaned.replace(pattern, '').trim();
  }

  // Strip any raw angle bracket left by cut markup, such as a "<script" whose
  // `>` fell outside the excerpt. Only a raw one: a bracket the page shows as
  // text arrives as `&lt;` or `&gt;`, is decoded below, and is kept, so since
  // 2026-09-28 the snippet can hold "<script>" as text. Where it is written
  // into markdown, sanitizeMarkdownText escapes it, and the MCP App escapes
  // what it shows (esc() in app-ui).
  cleaned = cleaned.replace(/[<>]/g, '').trim();

  // Fluid Topics writes `'`, `"`, `&`, `<` and `>` in an excerpt as `&#x27;`,
  // `&quot;`, `&amp;`, `&lt;` and `&gt;`, and until 2026-09-28 they were
  // returned that way: 756 of the 3,584 results of 77 searches replayed that
  // day read "the organization&#x27;s" or "Devices &gt; Settings". Decoded
  // after the steps above, which work on the markup, so a `<` a page shows as
  // text is kept as text and not stripped as a tag. And decoded once, in one
  // pass: `&amp;lt;` is the text "&lt;" (see decodeEntities in
  // static-article-service.ts). The input holds no `<` by now, so the parser
  // can make no element of it, only the one text node.
  cleaned = cheerio.load(cleaned, null, false).text().trim();

  // Counted as decoded: the length a reader sees, in characters of Latin text
  // that say as much (see latinLength). A whole sentence is kept however
  // short (see isWholeSentence).
  if (latinLength(cleaned) < MIN_SNIPPET_LENGTH && !isWholeSentence(cleaned, snippet, title)) {
    return titleProductSnippet(title, product);
  }

  return cleaned;
}

/**
 * Convert raw HTML to Markdown using the shared Turndown instance.
 */
export function htmlToMarkdown(html: string): string {
  return turndown.turndown(html);
}
