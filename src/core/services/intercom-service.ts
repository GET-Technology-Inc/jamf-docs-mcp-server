/**
 * Reading an Intercom Help Center.
 *
 * support.jamf.com is a Next.js app whose every page embeds its own data as
 * JSON in `<script id="__NEXT_DATA__">`. That is the source of truth: the
 * rendered DOM is a view of it, and parsing the JSON avoids guessing at
 * class names that change with any theme update.
 *
 * The content model is a block list, not HTML, so it is rendered to Markdown
 * here rather than going through `content-parser`.
 */

import * as cheerio from 'cheerio';
import { cacheKey, type CacheKey } from './cache-key.js';
import { loadOnce } from './load-once.js';
import { paginateTocEntries } from './toc-helpers.js';
import { intercomPageEntry, staticArticleKey } from './static-article-cache.js';
import { canonicalStaticUrl, type StaticDocSource } from '../constants/sources.js';
import type { ServerContext } from '../types/context.js';
import { JamfDocsError, JamfDocsErrorCode, type FetchTocOptions, type FetchTocResult, type TocEntry } from '../types.js';
import { DEFAULT_LOCALE, PAGINATION_CONFIG, TOKEN_CONFIG } from '../constants.js';
import { listedTitle, sanitizeMarkdownText, sanitizeMarkdownUrl } from '../utils/sanitize.js';
import { parseHeadingLine } from './tokenizer.js';

// ─── __NEXT_DATA__ ──────────────────────────────────────────────

/**
 * Pull the embedded page data out of an Intercom Help Center page.
 *
 * The opening tag carries a `nonce` attribute, so a regex anchored on
 * `<script id="__NEXT_DATA__" type="application/json">` misses every page.
 * Matching up to the first `>` is what makes it robust to attribute drift.
 */
export function parseNextData(html: string): Record<string, unknown> | null {
  const match = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html);
  if (match?.[1] === undefined) { return null; }
  try {
    return JSON.parse(match[1]) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** `props.pageProps`, or null when the page is not shaped like one. */
function pageProps(html: string): Record<string, unknown> | null {
  const data = parseNextData(html);
  const props = (data?.props as Record<string, unknown> | undefined)?.pageProps;
  return typeof props === 'object' && props !== null
    ? props as Record<string, unknown>
    : null;
}

/**
 * A JSON value read back as a string, or the fallback.
 *
 * `String(value)` on an `unknown` renders an object as "[object Object]" and
 * puts it straight into a title. These payloads come off the wire, so the
 * narrowing has to happen at the boundary rather than being asserted.
 */
function asString(value: unknown, fallback = ''): string {
  if (typeof value === 'string') { return value; }
  if (typeof value === 'number') { return String(value); }
  return fallback;
}

// ─── Blocks → Markdown ──────────────────────────────────────────

interface IntercomBlock {
  type?: string;
  text?: string;
  items?: IntercomBlock[];
  content?: IntercomBlock[];
  /**
   * `collapsibleSection` — its label. Typed as a string here until 2026-09-14
   * and an object on all 42 live sections: a `subheading` or `subheading3`
   * block carrying the label in `text`.
   */
  summary?: string | IntercomBlock;
  url?: string;
  /**
   * `callout` — its colours, `{ backgroundColor, borderColor }`. Typed as a
   * string here until 2026-09-28, and an object on every live callout that
   * day. Presentation only, and not read, so {@link blocksFrom} does not
   * keep it.
   */
  style?: Record<string, string>;
  /** `table` — one entry per row, each holding its own cells. */
  rows?: IntercomTableRow[];
  /**
   * `table` — presentation flags, declared because they are on the payload
   * and not read because Markdown has no equivalent. Every one of the 36 live
   * tables sends `container: false, responsive: false, stacked: true`.
   * {@link blocksFrom} does not keep them.
   */
  container?: boolean;
  responsive?: boolean;
  stacked?: boolean;
  /** `code` — a fence hint. Present on 1 of the 149 live code blocks. */
  language?: string;
  /** `video` — the hosting service and its id. No text, no url. */
  provider?: string;
  id?: string;
  /**
   * A heading's anchor on the page: `h_` and ten hex digits on every live
   * heading, which the Help Center renders as the `id` of the `<h1>`–`<h3>`
   * it writes for the block. So `url#idAttribute` lands on that heading in
   * the page support.jamf.com serves — the one deep link of the three
   * sources, measured 2026-12-07 ({@link headingAnchors}).
   */
  idAttribute?: string;
}

/** One row of a `table` block. */
interface IntercomTableRow {
  cells?: IntercomTableCell[];
}

/**
 * One cell of a `table` row.
 *
 * `content` is a block array, not a string — the same shape a list item uses.
 * `style` carries presentation only (a background colour on header rows) and
 * is deliberately not read here.
 */
interface IntercomTableCell {
  content?: IntercomBlock[];
  style?: Record<string, string>;
}

/**
 * Inline HTML inside a block's `text`, flattened to Markdown-safe text.
 *
 * Anything not converted here is stripped by the closing `.text()`, so a tag
 * this does not know about is content lost without a trace. That is what
 * happened to inline images: 221 of them across 15 live articles, and for 212
 * the image was the entire paragraph, so the whole block rendered to nothing.
 */
function inlineText(html: string): string {
  const $ = cheerio.load(`<div>${html}</div>`);
  $('a[href]').each((_, el) => {
    const href = $(el).attr('href') ?? '';
    const label = $(el).text();
    if (href !== '' && label !== '') { $(el).replaceWith(`[${label}](${href})`); }
  });
  $('img[src]').each((_, el) => {
    const src = $(el).attr('src') ?? '';
    if (src !== '') { $(el).replaceWith(`![${$(el).attr('alt') ?? ''}](${src})`); }
  });
  $('code').each((_, el) => { $(el).replaceWith(`\`${$(el).text()}\``); });
  $('strong, b').each((_, el) => { $(el).replaceWith(`**${$(el).text()}**`); });
  $('em, i').each((_, el) => { $(el).replaceWith(`*${$(el).text()}*`); });
  return $('div').text().replace(/\s+/g, ' ').trim();
}

/**
 * The label of a `collapsibleSection`.
 *
 * Every live section carries `summary` as a block, not a string, so handing
 * it to {@link inlineText} interpolated it as "[object Object]" — and it is
 * the section's title, the one line telling a reader what is folded away.
 * 18 articles rendered that. The narrowing belongs here, at the boundary,
 * for exactly the reason {@link asString} gives further down.
 */
function summaryText(summary: string | IntercomBlock | undefined): string {
  if (typeof summary === 'string') { return inlineText(summary); }
  return inlineText(summary?.text ?? '');
}

/**
 * Render a `video` block as a link.
 *
 * `{provider, id}` — no `text` and no `url`, so this fell through to the
 * default arm, which returns '' for a block with no text. The video left no
 * trace at all. Only youtube occurs live (2 blocks); an unknown provider
 * keeps the identifiers rather than inventing a URL scheme for it.
 */
function renderVideo(block: IntercomBlock): string {
  const { provider, id } = block;
  if (id === undefined || id === '') { return ''; }
  return provider === 'youtube'
    ? `[Video](https://www.youtube.com/watch?v=${id})\n\n`
    : `Video (${provider ?? 'unknown source'}): ${id}\n\n`;
}

/**
 * The literal text of a `code` block.
 *
 * Upstream puts HTML in this field, so copying it into a fence verbatim
 * emitted one unusable line — `fdesetup list -extended<br>sysadminctl …` —
 * for exactly the content a reader means to copy. Measured across all 149
 * code blocks in the live corpus on 2026-09-14: 826 `<br>` tags, no other
 * tag, and `&lt;` / `&gt;` / `&amp;` as the only entities.
 *
 * `<br>` becomes a newline BEFORE the entities are decoded. The other order
 * would give a line break to a sample that legitimately contains the text
 * `&lt;br&gt;`, which plist and XML samples do.
 */
function codeText(html: string): string {
  const withBreaks = html.replace(/<\s*br\s*\/?\s*>/gi, '\n');
  return cheerio.load(`<div>${withBreaks}</div>`)('div').text();
}

/**
 * Wrap code in a fence long enough to survive its own content.
 *
 * No live sample carries a backtick run today. One that did would not just
 * break its own block — it would end the fence early and leave the rest of
 * the article inside code formatting, so the cheap guard is worth it.
 */
function fencedCode(text: string, language: string | undefined): string {
  const longest = [...text.matchAll(/`+/g)]
    .reduce((n, match) => Math.max(n, match[0].length), 0);
  const fence = '`'.repeat(Math.max(3, longest + 1));
  return `${fence}${language ?? ''}\n${text}\n${fence}\n\n`;
}

/**
 * One table cell, flattened to something a Markdown row can hold.
 *
 * A cell holds a block array, and 254 of the 1,118 live cells hold more than
 * one block — 45 contain a list, 17 an image. Markdown has nowhere to put
 * that, so the cell is rendered normally and then collapsed onto one line:
 * every word survives, the bullets do not.
 *
 * Escaping runs last, after the rendering that could introduce a pipe, and
 * backslashes go first: escaping only the pipe turns `a\|b` into `a\\|b`,
 * which renders as a literal backslash followed by a column break — the
 * escape defeated by the very character it is made of.
 */
function cellText(cell: IntercomTableCell | undefined): string {
  return renderBlocks(cell?.content ?? [])
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\\/g, '\\\\')
    .replace(/\|/g, '\\|');
}

/**
 * Render a `table` block as a Markdown table.
 *
 * This type was dropped entirely until 2026-09-14: it carries no `text`, so
 * it fell through to the default arm and returned the empty string, and a
 * whole table left no trace in the output.
 *
 * Markdown demands a header row and Intercom marks none. Of the 36 live
 * tables, 21 style their first row and 9 more bold it; the remaining 6 give
 * no signal either way. The first row becomes the header regardless — it is
 * the header wherever there is one, and for those 6 it costs presentation
 * rather than data, since the row is still rendered.
 *
 * Rows are uniform in every live table, but a ragged one is padded to the
 * widest rather than producing a table that renderers disagree about.
 */
function renderTable(block: IntercomBlock): string {
  const rows = (block.rows ?? []).filter(row => (row.cells ?? []).length > 0);
  const [header, ...body] = rows;
  if (header === undefined) { return ''; }

  const width = rows.reduce((n, row) => Math.max(n, (row.cells ?? []).length), 0);
  const line = (row: IntercomTableRow): string => {
    const cells = row.cells ?? [];
    return `| ${Array.from({ length: width }, (_, i) => cellText(cells[i])).join(' | ')} |\n`;
  };

  return `${line(header)}|${' --- |'.repeat(width)}\n${body.map(line).join('')}\n`;
}

/**
 * Render a nested list.
 *
 * A list item carries its text as a `content` block array — usually a single
 * `paragraph` — not as `text`. The block's own `text` is a pre-rendered
 * string of the whole list ("1. …\n2. …"), which is why reading `item.text`
 * produces empty bullets rather than an obvious error: every item has the
 * field, and it is undefined on all of them.
 *
 * Nested lists arrive as further list blocks inside that same `content`, so
 * they are rendered by recursing through {@link renderBlocks} with the depth
 * carried in the indent.
 */
function renderList(items: IntercomBlock[], ordered: boolean, depth: number): string {
  const indent = '  '.repeat(depth);
  return items
    .map((item, index) => {
      const bullet = ordered ? `${String(index + 1)}.` : '-';
      const body = item.content !== undefined && item.content.length > 0
        ? renderBlocks(item.content, depth + 1).trim()
        : inlineText(item.text ?? '');
      if (body === '') { return ''; }
      const [first = '', ...rest] = body.split('\n');
      const continuation = rest.map(line => `${indent}  ${line}`).join('\n');
      return `${indent}${bullet} ${first}\n${continuation === '' ? '' : `${continuation}\n`}`;
    })
    .join('');
}

/**
 * Every block type {@link renderBlock} has a case for.
 *
 * Exported so `test/integration/support-kb-contracts.test.ts` can hold the
 * live corpus to it once a week. Reviewing the switch by hand is what failed
 * twice — the docstring on renderBlock claimed a complete list while `table`,
 * `subheading3` and `video` were all live and unhandled — and the two
 * failures looked nothing alike: a table rendered to nothing, while a
 * subheading3 rendered to a perfectly ordinary paragraph. Only an inventory
 * check catches the second kind.
 *
 * Keep this in step with the switches below; a live type in neither is the
 * failure it exists to produce.
 */
export const HANDLED_BLOCK_TYPES: ReadonlySet<string> = new Set([
  'callout',
  'code',
  'collapsibleSection',
  'heading',
  'horizontalRule',
  'image',
  'orderedNestedList',
  'paragraph',
  'subheading',
  'subheading3',
  'table',
  'unorderedNestedList',
  'video',
]);

/**
 * One construct at three depths.
 *
 * Kept as a table rather than three switch arms because that is what the
 * upstream vocabulary is: `subheading3` was added after `subheading`, and was
 * rendered as a plain paragraph for as long as this was a list of cases. A
 * fourth level is now one line.
 */
const HEADING_PREFIX: Record<string, string> = {
  heading: '##',
  subheading: '###',
  subheading3: '####',
};

/**
 * The blocks that map to one Markdown construct each.
 *
 * Split from {@link renderBlock} so the types that need a helper — `callout`
 * and `collapsibleSection`, which recurse, and `table` — stay legible next to
 * each other rather than at the bottom of one long switch. Returns null for
 * anything it does not handle.
 */
function renderSimpleBlock(block: IntercomBlock, depth: number): string | null {
  const prefix = HEADING_PREFIX[block.type ?? ''];
  if (prefix !== undefined) {
    return `${prefix} ${inlineText(block.text ?? '')}\n\n`;
  }

  switch (block.type) {
    case 'paragraph': {
      const text = inlineText(block.text ?? '');
      return text === '' ? '' : `${text}\n\n`;
    }
    case 'orderedNestedList':
      return `${renderList(block.items ?? [], true, depth)}\n`;
    case 'unorderedNestedList':
      return `${renderList(block.items ?? [], false, depth)}\n`;
    case 'code':
      return fencedCode(codeText(block.text ?? ''), block.language);
    case 'horizontalRule':
      return '---\n\n';
    case 'image':
      return block.url !== undefined ? `![](${block.url})\n\n` : '';
    case 'video':
      return renderVideo(block);
    case undefined:
    default:
      return null;
  }
}

/**
 * Render one Intercom block.
 *
 * Thirteen types reach this function, measured over all 817 live articles on
 * 2026-09-14 and counting every path that arrives here: the article's own
 * block list, `callout` and `collapsibleSection` bodies, list item bodies,
 * and table cells. `callout` and `collapsibleSection` nest their body under
 * `content` rather than `text`.
 *
 * That count has been wrong twice, in the same direction both times, because
 * an unhandled type leaves no trace to notice: this comment claimed four,
 * then ten, while `table` (36 blocks), `subheading3` (34) and `video` (2)
 * were being dropped or flattened into body text. Counting by hand is what
 * failed, so it is no longer the mechanism —
 * `test/integration/support-kb-contracts.test.ts` asserts the inventory
 * against the live corpus, and a fourteenth type fails a check instead of
 * quietly costing content.
 */
export function renderBlock(block: IntercomBlock, depth = 0): string {
  const simple = renderSimpleBlock(block, depth);
  if (simple !== null) { return simple; }

  switch (block.type) {
    case 'callout':
      // Rendered as a blockquote: a callout is emphasis, and losing it would
      // turn "do not do this" into an ordinary sentence.
      return `${renderBlocks(block.content ?? [])
        .trimEnd()
        .split('\n')
        .map(line => `> ${line}`)
        .join('\n')}\n\n`;
    case 'collapsibleSection':
      return `**${summaryText(block.summary)}**\n\n${renderBlocks(block.content ?? [])}`;
    case 'table':
      return renderTable(block);
    case undefined:
    default:
      // Unknown type: keep whatever text it has rather than dropping the
      // block. Intercom adds types over time and silence is the worse
      // failure — a reader cannot tell a missing paragraph from one that was
      // never written.
      return block.text !== undefined ? `${inlineText(block.text)}\n\n` : '';
  }
}

export function renderBlocks(blocks: IntercomBlock[], depth = 0): string {
  return blocks.map(block => renderBlock(block, depth)).join('');
}

/**
 * What can sit in a url fragment and in Markdown: the shape every live
 * `idAttribute` has (`h_` and ten hex digits, all 8 headings of the sampled
 * article on 2026-12-07). Anything else is not used, so that a page cannot
 * put Markdown of its own into a reply through an anchor.
 */
const ANCHOR = /^[A-Za-z0-9_.:-]{1,64}$/;

/**
 * The anchor each of an article's headings has on the page, by the heading's
 * title as the reply's own outline titles it.
 *
 * Keyed by title rather than by position because what reads it is a passage,
 * and a passage knows the heading it sits under, not which block rendered it
 * (article-view.ts). The key is the rendered heading line read back
 * ({@link parseHeadingLine}), so it is the same string `extractSections`
 * gives that section — a heading whose text carries inline markup, as
 * `Description<b> </b>` does live, is titled the same way on both sides.
 *
 * A title two headings share is left out rather than given the first one's
 * anchor: a passage labelled with another section's address is a citation to
 * the wrong place, which is worse than no citation. Headings nested inside a
 * callout, a collapsible section or a table cell are collected too, in the
 * order the renderer writes them.
 */
export function headingAnchors(blocks: IntercomBlock[]): Record<string, string> {
  // `null` marks a title seen with two anchors, which gets neither.
  const seen = new Map<string, string | null>();

  const walk = (list: IntercomBlock[]): void => {
    for (const block of list) {
      const heading = anchoredHeading(block);
      if (heading !== undefined) {
        const { title, anchor } = heading;
        const before = seen.get(title);
        seen.set(title, before === undefined || before === anchor ? anchor : null);
      }
      walk(block.items ?? []);
      walk(block.content ?? []);
      if (typeof block.summary === 'object') { walk([block.summary]); }
      for (const row of block.rows ?? []) {
        for (const cell of row.cells ?? []) { walk(cell.content ?? []); }
      }
    }
  };
  walk(blocks);

  const anchors: Record<string, string> = {};
  for (const [title, anchor] of seen) {
    if (anchor !== null) { anchors[title] = anchor; }
  }
  return anchors;
}

/** One heading block's title and anchor, where it is a heading with a usable one. */
function anchoredHeading(block: IntercomBlock): { title: string; anchor: string } | undefined {
  const prefix = HEADING_PREFIX[block.type ?? ''];
  const anchor = block.idAttribute;
  if (prefix === undefined || anchor === undefined || !ANCHOR.test(anchor)) {
    return undefined;
  }
  const title = parseHeadingLine(`${prefix} ${inlineText(block.text ?? '')}`)?.title;
  return title === undefined || title === '' ? undefined : { title, anchor };
}

// ─── Blocks off the wire ────────────────────────────────────────

/** How much of a page's blocks {@link blocksFrom} left out. */
interface Unread { count: number }

/**
 * An article's `blocks`, read into the shapes the renderer above takes: a
 * block, list item, table row or cell that is not an object is left out, a
 * list of them that is not an array is read as none, and a field that is
 * neither a string nor a number is read as absent (a number as its digits,
 * as {@link asString} reads one). Each such thing is counted in `unread`.
 * `null` is absent, and not counted. A field the renderer does not read,
 * such as `style`, is not kept, and not counted.
 *
 * Until 2026-09-28 the renderer read the payload as given, as the collection
 * reader did, so any of these failed `jamf_docs_get_article` on the page:
 * `blocks` as an object ("blocks.map is not a function"), a `null` block
 * ("Cannot read properties of null (reading 'type')"), a list with a `null`
 * item ("… (reading 'content')"), or a `code` block whose `text` is a number
 * ("html.replace is not a function"). No live page had any that day.
 */
function blocksFrom(value: unknown, unread: Unread): IntercomBlock[] {
  return entriesFrom(value, unread).map(entry => blockFrom(entry, unread));
}

/** The objects in a list off the wire, counting in `unread` what is not one. */
function entriesFrom(value: unknown, unread: Unread): Record<string, unknown>[] {
  if (value === undefined || value === null) { return []; }
  if (!Array.isArray(value)) {
    unread.count += 1;
    return [];
  }
  const entries: Record<string, unknown>[] = [];
  for (const entry of value as unknown[]) {
    if (typeof entry === 'object' && entry !== null) {
      entries.push(entry as Record<string, unknown>);
    } else {
      unread.count += 1;
    }
  }
  return entries;
}

/** A string field off the wire, or undefined, counting in `unread` one of another type. */
function textFrom(value: unknown, unread: Unread): string | undefined {
  if (value === undefined || value === null) { return undefined; }
  if (typeof value === 'string' || typeof value === 'number') { return asString(value); }
  unread.count += 1;
  return undefined;
}

/** The string fields the renderer reads. Only what it reads is kept, and counted where it cannot be. */
const BLOCK_TEXT_FIELDS = ['type', 'text', 'url', 'language', 'provider', 'id', 'idAttribute'] as const;

function blockFrom(raw: Record<string, unknown>, unread: Unread): IntercomBlock {
  const block: IntercomBlock = {};
  for (const field of BLOCK_TEXT_FIELDS) {
    const text = textFrom(raw[field], unread);
    if (text !== undefined) { block[field] = text; }
  }
  if (raw.items !== undefined && raw.items !== null) { block.items = blocksFrom(raw.items, unread); }
  if (raw.content !== undefined && raw.content !== null) { block.content = blocksFrom(raw.content, unread); }
  if (raw.rows !== undefined && raw.rows !== null) {
    block.rows = entriesFrom(raw.rows, unread).map(row => ({ cells: cellsFrom(row.cells, unread) }));
  }
  const { summary } = raw;
  if (typeof summary === 'object' && summary !== null) {
    block.summary = blockFrom(summary as Record<string, unknown>, unread);
  } else {
    const label = textFrom(summary, unread);
    if (label !== undefined) { block.summary = label; }
  }
  return block;
}

/**
 * A table row's cells. A cell that is not an object is an empty one, not
 * left out: the cells after it keep their columns.
 */
function cellsFrom(value: unknown, unread: Unread): IntercomTableCell[] {
  if (value === undefined || value === null) { return []; }
  if (!Array.isArray(value)) {
    unread.count += 1;
    return [];
  }
  return value.map((cell: unknown): IntercomTableCell => {
    if (typeof cell !== 'object' || cell === null) {
      unread.count += 1;
      return {};
    }
    const { content } = cell as { content?: unknown };
    return content === undefined || content === null ? {} : { content: blocksFrom(content, unread) };
  });
}

// ─── Articles ───────────────────────────────────────────────────

export interface IntercomArticle {
  title: string;
  content: string;
  description?: string;
  lastUpdated?: string;
  breadcrumb: string[];
  /**
   * The page's editions, from its own `localeLinks`. Absent on a page that
   * lists none, or does not say which edition it is.
   */
  editions?: IntercomEditions;
  /**
   * The articles an article page lists as related, in its order, each url
   * as the page spells it. Absent on a page that lists none, as a collection
   * page does.
   */
  relatedArticles?: IntercomRelatedArticle[];
  /**
   * The anchor each of the article's headings has on the page, by title
   * ({@link headingAnchors}): what makes a `query` passage citeable on its
   * own. Absent on a page whose headings carry none.
   */
  headingAnchors?: Record<string, string>;
  /**
   * How many of the article's blocks, list items, table rows and cells, and
   * fields of them, could not be read and were left out (`blocksFrom`), for
   * a debug line ({@link logUnreadBlocks}). Absent where none was.
   */
  unreadBlocks?: number;
}

/** One article an article page lists as related. */
export interface IntercomRelatedArticle {
  /** As a listing gives it, fit to show (`listedTitle`). */
  title: string;
  /**
   * As the page spells it: absolute on every live page, and raw where the
   * slug is not ASCII (2026-09-28). The article service resolves it against
   * the page and puts it in its source's spelling (static-article-cache.ts).
   */
  url: string;
}

/**
 * Which edition of an article or a collection a page is, and where its
 * others are.
 *
 * Every Intercom page carries `localeLinks`, one entry per locale the Help
 * Center publishes in: `available` where the page has an edition in that
 * locale, with that edition's address, slug and all, as `absoluteUrl`, and
 * `selected` on the edition the page is. An article or a collection keeps its
 * Intercom id in every locale, so its editions differ only in locale and
 * slug. Live on 2026-09-28, 21 of the 820 articles support.jamf.com's
 * sitemap lists had an edition outside en, 11 of them in all six locales, and
 * a page's `localeLinks` were the same on each of its editions. A url for a
 * locale the page has no edition in is a 301 to the en edition, so the
 * selected entry, not the url asked for, says which one a page is.
 */
export interface IntercomEditions {
  /** The Help Center's code for the locale this page is in, e.g. `ja`. */
  locale: string;
  /** This page's own address, as the site spells it (a non-ASCII slug raw). */
  url: string;
  /**
   * Each locale `localeLinks` names: the address of the page's edition in it,
   * or null where the page has none.
   */
  editions: Readonly<Record<string, string | null>>;
}

/** The editions `localeLinks` lists, or undefined when it names none as selected. */
function editionsFrom(props: Record<string, unknown>): IntercomEditions | undefined {
  const links = props.localeLinks;
  if (!Array.isArray(links)) { return undefined; }
  const editions: Record<string, string | null> = {};
  let own: { locale: string; url: string } | undefined;
  for (const entry of links as unknown[]) {
    if (typeof entry !== 'object' || entry === null) { continue; }
    const link = entry as { id?: unknown; absoluteUrl?: unknown; available?: unknown; selected?: unknown };
    const locale = asString(link.id);
    const url = asString(link.absoluteUrl);
    if (locale === '') { continue; }
    editions[locale] = link.available === true && url !== '' ? url : null;
    if (link.selected === true && url !== '') { own = { locale, url }; }
  }
  return own === undefined ? undefined : { ...own, editions };
}

/** `breadcrumbs`, a sibling of the page's content under pageProps, as labels. */
function breadcrumbsFrom(props: Record<string, unknown>): string[] {
  return listOf(props.breadcrumbs as { label?: unknown; name?: unknown }[] | undefined)
    .map(crumb => asString(crumb.label, asString(crumb.name)))
    .filter(label => label !== '');
}

/**
 * Parse one Help Center article page.
 *
 * `articleContent.markdown` exists on every article and is `null` on every
 * one measured — the body is in `blocks`. Reading the field that is named
 * for what you want is the trap here.
 */
export function parseIntercomArticle(html: string): IntercomArticle | null {
  const props = pageProps(html);
  return props === null ? null : articleFrom(props);
}

function articleFrom(props: Record<string, unknown>): IntercomArticle | null {
  // Read as absent unless it is an object: until 2026-09-28 a `null` here
  // failed on `.blocks` rather than reading the page as a collection, and
  // `jamf_docs_get_toc` now reads a collection page through this too.
  const raw = props.articleContent;
  if (typeof raw !== 'object' || raw === null) { return null; }
  const article = raw as Record<string, unknown>;

  const unread: Unread = { count: 0 };
  const blocks = blocksFrom(article.blocks, unread);
  const editions = editionsFrom(props);
  const related = relatedFrom(article);

  const anchors = headingAnchors(blocks);

  return {
    title: asString(article.title, 'Untitled'),
    content: renderBlocks(blocks).trim(),
    ...(Object.keys(anchors).length > 0 ? { headingAnchors: anchors } : {}),
    ...(typeof article.description === 'string' && article.description !== ''
      ? { description: article.description } : {}),
    ...(typeof article.lastUpdatedDate === 'string'
      ? { lastUpdated: article.lastUpdatedDate.slice(0, 10) } : {}),
    // `breadcrumbs` is a sibling of `articleContent` under pageProps, not a
    // key of it.
    breadcrumb: breadcrumbsFrom(props),
    ...(editions !== undefined ? { editions } : {}),
    ...(related.length > 0 ? { relatedArticles: related } : {}),
    ...(unread.count > 0 ? { unreadBlocks: unread.count } : {}),
  };
}

/**
 * Log, at debug, what of the page read from `url` could not be read
 * ({@link IntercomArticle.unreadBlocks}): nothing where all of it was.
 */
export function logUnreadBlocks(ctx: ServerContext, url: string, page: IntercomArticle): void {
  if (page.unreadBlocks === undefined) { return; }
  ctx.logger.createLogger('intercom').debug(
    `${url}: left out ${String(page.unreadBlocks)} of the article's blocks, list items, table rows and cells, ` +
    'or fields of them, that could not be read',
  );
}

/**
 * `articleContent.relatedArticles`: the articles the page lists under
 * "Related Articles", each as a title and a url. One without either is left
 * out, as the related links of any other source are (`parseArticle`).
 *
 * Until 2026-09-28 they were not read, and `includeRelated` returned none for
 * a support.jamf.com article. Every one of 40 articles sampled across the
 * en, ja and zh-TW collections that day listed some: 37 listed 5, two 3 and
 * one 2, all on support.jamf.com, in the article's own locale.
 */
function relatedFrom(article: Record<string, unknown>): IntercomRelatedArticle[] {
  return listOf(article.relatedArticles as { title?: unknown; url?: unknown }[] | undefined)
    .flatMap(related => {
      const title = listedTitle(asString(related.title));
      const url = asString(related.url).trim();
      return title !== undefined && url !== '' ? [{ title, url }] : [];
    });
}

/** A Help Center page {@link parseIntercomPage} read, and which kind of page it is. */
export interface IntercomPage extends IntercomArticle {
  kind: 'article' | 'collection';
  /**
   * A collection's table of contents, as `jamf_docs_get_toc` lists it
   * ({@link collectionToc}). Set on a page that carries a collection, even
   * one read as an article: `jamf_docs_get_toc` reads the tree of any page
   * that carries one, as it did before it read pages through this.
   */
  toc?: TocEntry[];
}

/**
 * Parse one Help Center page that `jamf_docs_get_article` can be asked for:
 * an article, or a collection, which reads as the list of its articles.
 *
 * A collection is what a support.jamf.com table of contents lists each
 * subcollection by (62 of them across the 9 collections, 2026-09-28), and a
 * collection page carries the collection whole: its name, description and
 * article summaries, and each subcollection with its own. Until 2026-09-28
 * only an article page was read, so every such URL in a TOC whose footer says
 * "Use `jamf_docs_get_article` with any URL above" was an error.
 *
 * A page that carries a collection is read as that collection unless it also
 * carries an article with something to show. None read on 2026-09-28 carried
 * both: none of 40 sampled article pages has a `collection`, and none of the
 * 9 en collection pages an `articleContent`. Until that day the article was
 * read first whatever it held, so a collection page with an `articleContent`
 * of `{}` beside its collection was served as "Untitled", with nothing in it.
 *
 * Returns null for a page that is neither, as a maintenance page is.
 */
export function parseIntercomPage(html: string, source: StaticDocSource): IntercomPage | null {
  const props = pageProps(html);
  if (props === null) { return null; }
  const article = articleFrom(props);
  const collection = collectionFrom(props, source);
  if (article !== null && (collection === null || article.content !== '')) {
    return { ...article, kind: 'article', ...(collection !== null ? { toc: collection.toc } : {}) };
  }
  return collection !== null ? { ...collection, kind: 'collection' } : null;
}

function collectionFrom(
  props: Record<string, unknown>,
  source: StaticDocSource,
): (IntercomArticle & { toc: TocEntry[] }) | null {
  const raw = props.collection;
  if (typeof raw !== 'object' || raw === null) { return null; }
  const collection = raw as RawCollection;
  const description = asString(collection.description);
  const editions = editionsFrom(props);
  const listing = renderCollection(collection, source, 2).trim();

  return {
    title: listedTitle(asString(collection.name)) ?? 'Untitled',
    content: listing !== '' ? listing : 'This collection lists no articles.',
    ...(description !== '' ? { description } : {}),
    breadcrumb: breadcrumbsFrom(props),
    ...(editions !== undefined ? { editions } : {}),
    toc: collectionToc(collection, source),
  };
}

/** The objects in a JSON array off the wire: none for anything but an array. */
function listOf<T extends object>(value: T[] | undefined): T[] {
  return Array.isArray(value)
    ? value.filter((item: unknown): item is T => typeof item === 'object' && item !== null)
    : [];
}

/**
 * A collection as the site lays it out: its description, the articles filed
 * in it directly, and then each subcollection under a heading of its name,
 * one level down, so that `section` reads one of them. Each article is a
 * link to the address `jamf_docs_get_toc` gives it, which
 * `jamf_docs_get_article` reads.
 *
 * Each title and name is fit to show, as the search title index shows the
 * same titles (`listedTitle`). Until 2026-09-28 an article's title was listed
 * as Intercom gives it: of the 894 titles on the 22 collection pages, 10 hold
 * a double space and one ends in a no-break space, all en, 5 of them in Jamf
 * Pro's list. A collection page was titled by its name as given too, and two
 * en subcollections, Licensing and Menu Bar, end their names in a space.
 */
function renderCollection(collection: RawCollection, source: StaticDocSource, depth: number): string {
  const description = asString(collection.description).trim();
  const articles = listOf(collection.articleSummaries).map(summary =>
    `- [${sanitizeMarkdownText(listedTitle(asString(summary.title)) ?? 'Untitled')}](${
      sanitizeMarkdownUrl(canonicalStaticUrl(source, asString(summary.url)))})`);
  const subcollections = listOf(collection.subcollections).map(sub =>
    `${'#'.repeat(Math.min(depth, 6))} ${listedTitle(asString(sub.name)) ?? 'Untitled'}\n\n${
      renderCollection(sub, source, depth + 1)}`);
  return [
    ...(description !== '' ? [description] : []),
    ...(articles.length > 0 ? [articles.join('\n')] : []),
    ...subcollections,
  ].map(part => `${part.trimEnd()}\n\n`).join('');
}

// ─── Collections ────────────────────────────────────────────────

/**
 * One top-level collection, as one locale's home page lists it.
 *
 * `id` is Intercom's, and the same in every locale that publishes the
 * collection. `slug`, `name` and `url` are the locale's own: Jamf Pro is
 * 12369024 in all six of support.jamf.com's locales, and `jamf-pro-相關` in
 * zh-TW.
 */
export interface IntercomCollection {
  id: string;
  slug: string;
  name: string;
  description: string;
  url: string;
  articleCount: number;
}

interface RawCollection {
  id?: unknown;
  slug?: unknown;
  name?: unknown;
  description?: unknown;
  url?: unknown;
  articleCount?: unknown;
  articleSummaries?: { title?: unknown; url?: unknown }[];
  subcollections?: RawCollection[];
}

function slugFromUrl(url: string): string {
  const last = url.replace(/\/$/, '').split('/').pop() ?? '';
  // `/collections/12369024-jamf-pro` → `jamf-pro`. The numeric id is
  // Intercom's and changes if a collection is recreated; the slug is what a
  // reader recognises, so it is what publication ids are built from.
  return last.replace(/^\d+-/, '');
}

/**
 * How long {@link listIntercomCollections} remembers a listing it could not
 * read, for a caller that asks it to ({@link ListCollectionsOptions}).
 *
 * A minute, as long as #345 keeps an answer the registry outage forced
 * (`FALLBACK_TTL_MS` in metadata.ts), and for the same reason. Not longer,
 * because a page that is back should be read again within the minute
 * `incomplete` tells a client to wait. Not zero, because calls one after
 * another during an outage would each wait on a page that has just failed, up
 * to the request timeout (15 s by default). Calls made while the page is
 * being requested share that request (load-once.ts).
 */
const FAILED_LISTING_TTL_MS = 60 * 1000;

/** How {@link listIntercomCollections} treats a listing it could not read. */
export interface ListCollectionsOptions {
  /**
   * Remember a failure to read the listing for a minute
   * ({@link FAILED_LISTING_TTL_MS}), and while it is remembered, throw it
   * again without a request. A listing in the cache is served first either
   * way, so one that another caller has read since is not reported unread.
   *
   * `jamf_docs_list_products` asks this of the listings it reads only for
   * its rows' `locales`, and a search title index of the listing it reads
   * only for its articles' titles (static-titles.ts). `jamf_docs_get_toc`
   * does not: a call in one locale needs that locale's page, and asks for it
   * every time (#352), unless a request for it is already in flight, which
   * it shares.
   */
  rememberFailure?: boolean;
}

/** A listing that could not be read, as it is remembered. */
interface FailedListing {
  message: string;
  code: JamfDocsErrorCode;
}

function isFailedListing(value: unknown): value is FailedListing {
  if (typeof value !== 'object' || value === null) { return false; }
  const { message, code } = value as { message?: unknown; code?: unknown };
  return typeof message === 'string' && Object.values<unknown>(JamfDocsErrorCode).includes(code);
}

/**
 * The Help Center's top-level collections for one locale.
 *
 * Throws, and caches nothing, when the home page carries no collection list:
 * no `__NEXT_DATA__`, as on a maintenance page, or no `home` in it. That is
 * how a 503 has always been treated, and each caller reports both alike. An
 * empty list is an answer, that the locale publishes nothing, which is how
 * support.jamf.com serves `nl` and `th` (2026-09-28), and it is cached like
 * any other. Except in the default locale: `jamf_docs_list_products` builds
 * its rows and their ids from that listing, so an empty one would list no
 * section of the source without saying any is missing. There it throws too.
 *
 * Until 2026-09-28 any page without a collection list was cached as an empty
 * list for `cacheTtl.products`, 7 days by default, and read as a locale that
 * publishes nothing. For the en page, `list_products` listed no
 * `jamf-support-*` publication and did not say any was missing, and
 * `jamf_docs_get_toc` answered that the site publishes nothing in en-US. For
 * another locale's page, `get_toc` served the en-US edition with a note that
 * Jamf does not publish the collection in that locale. An empty default-locale
 * entry an earlier build cached is read as a miss. Another locale's cannot be
 * told from one that publishes nothing, so it is served until it expires.
 */
export async function listIntercomCollections(
  ctx: ServerContext,
  source: StaticDocSource,
  locale: string,
  options: ListCollectionsOptions = {},
): Promise<IntercomCollection[]> {
  const at: ListingAt = {
    key: cacheKey('intercom-collections', { source: source.id, locale }),
    home: `${source.baseUrl}/${locale}/`,
    isDefault: locale === source.locales[DEFAULT_LOCALE],
  };
  // One request for the page however many calls want it at once
  // (load-once.ts), whether or not they remember a failure.
  const listing = async (): Promise<IntercomCollection[]> =>
    await loadOnce(ctx.cache, at.key, async () => await readListing(ctx, source, at));
  if (options.rememberFailure !== true) { return await listing(); }

  // Only the calls that remember a failure share this load, so `get_toc`
  // never joins one that throws a failure it remembered, and asks for its
  // page on each call that finds no request for it in flight.
  const failureKey = cacheKey('intercom-collections-failure', { source: source.id, locale });
  return await loadOnce(ctx.cache, failureKey, async () => await listingUnlessFailed(ctx, at, failureKey, listing));
}

/** Where one locale's listing is cached and read from. */
interface ListingAt {
  key: CacheKey;
  home: string;
  /** Whether it is the default locale's, which must list something. */
  isDefault: boolean;
}

/**
 * The load {@link listIntercomCollections} shares between the calls that
 * remember a failure: the cached listing, or else the failure remembered,
 * thrown again without a request, or else the listing read, with a failure
 * to read it remembered before this settles.
 *
 * The failure is read here, inside the load, and stored here, before the
 * load settles. So a call that finds no such load in flight reads the
 * failure the last one stored. Were it read before the load and stored after
 * it, a call that read it just before it was stored, and looked for a load
 * just after that one had cleared, would ask for the page again.
 */
async function listingUnlessFailed(
  ctx: ServerContext,
  at: ListingAt,
  failureKey: CacheKey,
  listing: () => Promise<IntercomCollection[]>,
): Promise<IntercomCollection[]> {
  const cached = await cachedListing(ctx, at);
  if (cached !== null) { return cached; }

  const failed = await ctx.cache.get<unknown>(failureKey);
  if (isFailedListing(failed)) {
    throw new JamfDocsError(`${failed.message} (not asked again: it failed less than a minute ago)`, failed.code, at.home);
  }

  try {
    return await listing();
  } catch (error) {
    const failure: FailedListing = {
      message: error instanceof Error ? error.message : String(error),
      code: error instanceof JamfDocsError ? error.code : JamfDocsErrorCode.NETWORK_ERROR,
    };
    await ctx.cache.set(failureKey, failure, FAILED_LISTING_TTL_MS);
    throw error;
  }
}

/**
 * The listing cached at `at`, or null for a miss. An empty default-locale
 * entry is a miss (see {@link listIntercomCollections}).
 */
async function cachedListing(ctx: ServerContext, at: ListingAt): Promise<IntercomCollection[] | null> {
  const cached = await ctx.cache.get<IntercomCollection[]>(at.key);
  return cached !== null && (cached.length > 0 || !at.isDefault) ? cached : null;
}

/**
 * The cached listing, or the one its home page carries, read and stored: the
 * load {@link listIntercomCollections} shares between calls, whether or not
 * they remember a failure.
 */
async function readListing(
  ctx: ServerContext,
  source: StaticDocSource,
  at: ListingAt,
): Promise<IntercomCollection[]> {
  const cached = await cachedListing(ctx, at);
  if (cached !== null) { return cached; }

  const { key, home, isDefault } = at;
  const listed = collectionsOn(await ctx.http.getText(home), source, home, isDefault);
  const collections = (listed as RawCollection[]).map((collection): IntercomCollection => {
    const url = asString(collection.url);
    return {
      id: asString(collection.id),
      slug: typeof collection.slug === 'string' && collection.slug !== ''
        ? collection.slug
        : slugFromUrl(url),
      name: asString(collection.name),
      description: asString(collection.description),
      url,
      articleCount: typeof collection.articleCount === 'number' ? collection.articleCount : 0,
    };
  });

  await ctx.cache.set(key, collections, ctx.config.cacheTtl.products);
  return collections;
}

/**
 * The collection list a home page carries, or a `PARSE_ERROR` naming the page
 * when it carries none, or when `required` and it lists none (see
 * {@link listIntercomCollections}).
 */
function collectionsOn(html: string, source: StaticDocSource, home: string, required: boolean): unknown[] {
  const listed = (pageProps(html)?.home as { collections?: unknown } | undefined)?.collections;
  if (Array.isArray(listed) && (listed.length > 0 || !required)) { return listed; }
  throw new JamfDocsError(
    `Could not read the ${source.name} collections at ${home}: the page ${
      Array.isArray(listed) ? 'lists none' : 'carries no collection list'}.`,
    JamfDocsErrorCode.PARSE_ERROR,
    home,
  );
}

/**
 * The article tree of one collection.
 *
 * A collection page's `__NEXT_DATA__` carries the whole subtree —
 * subcollections and every article summary — so one request answers what
 * crawling 356 article pages would.
 *
 * The tree is one locale's: the one `collection` was listed in, which its
 * `url` names. Its `id` is the same in every locale that publishes it.
 *
 * Throws a `PARSE_ERROR` naming the page, and caches nothing, when the page
 * carries no `collection`, as a maintenance page does. Until 2026-09-28 that
 * was cached as an empty tree for `cacheTtl.products`, 7 days by default, so
 * `jamf_docs_get_toc` listed 0 entries without an error for that long. Since
 * #352 serves the en-US edition for a locale without its own, one such page
 * for an en-only collection emptied its TOC in all six locales. An empty
 * tree is not cached, and one an earlier build cached is read as a miss. So
 * a collection with no articles costs a request per call, and none of the 22
 * locale editions support.jamf.com published on 2026-09-28 was empty.
 */
export async function fetchIntercomCollectionToc(
  ctx: ServerContext,
  source: StaticDocSource,
  collection: IntercomCollection,
): Promise<TocEntry[]> {
  const url = canonicalStaticUrl(source, collection.url);
  const key = collectionTocKey(source, url);
  // One request for the page however many calls want it at once (load-once.ts).
  return await loadOnce(ctx.cache, key, async () => await readCollectionToc(ctx, source, url, key));
}

/** The key the tree read from the collection page at `url`, in the source's spelling, is kept under. */
function collectionTocKey(source: StaticDocSource, url: string): CacheKey {
  return cacheKey('intercom-collection-toc-v3', { source: source.id, url });
}

/**
 * Keep the tree of the collection page at `url`, in the source's spelling,
 * for {@link fetchIntercomCollectionToc}: what `jamf_docs_get_article` stores
 * when it reads a collection page, so that `jamf_docs_get_toc` and the search
 * title index do not request it again. An empty tree is not kept (see
 * {@link fetchIntercomCollectionToc}).
 *
 * Only the tree of a collection a home page lists is ever read back: those
 * are the ones a table of contents is read from. A subcollection's page, which
 * a TOC lists each subcollection by, carries one too, and it is kept as well,
 * since nothing on the page says which it is. That is up to 62 en entries
 * no one reads, each the size of its subcollection's tree.
 */
export async function rememberCollectionToc(
  ctx: ServerContext,
  source: StaticDocSource,
  url: string,
  entries: TocEntry[],
): Promise<void> {
  if (entries.length === 0) { return; }
  await ctx.cache.set(collectionTocKey(source, url), entries, ctx.config.cacheTtl.toc);
}

/**
 * The cached tree, or the one the page at `url` carries, read and stored: the
 * load {@link fetchIntercomCollectionToc} shares between calls.
 *
 * What `jamf_docs_get_article` reads from the same page is stored too, for
 * `cacheTtl.article`, as it stores what it reads (static-article-cache.ts),
 * and it stores this tree when it reads the page first
 * ({@link rememberCollectionToc}). So a collection page is requested once,
 * whichever reads it first. Until 2026-09-28 each read it for itself: live,
 * `jamf_docs_get_toc` on `jamf-support-jamf-pro` and then
 * `jamf_docs_get_article` on the collection's url requested its 551 KB page
 * twice.
 */
async function readCollectionToc(
  ctx: ServerContext,
  source: StaticDocSource,
  url: string,
  key: CacheKey,
): Promise<TocEntry[]> {
  const cached = await ctx.cache.get<TocEntry[]>(key);
  if (cached !== null && cached.length > 0) { return cached; }

  const page = parseIntercomPage(await ctx.http.getText(url), source);
  if (page?.toc === undefined) {
    throw new JamfDocsError(
      `Could not read the ${source.name} collection at ${url}: the page carries no collection.`,
      JamfDocsErrorCode.PARSE_ERROR,
      url,
    );
  }
  logUnreadBlocks(ctx, url, page);
  await ctx.cache.set(staticArticleKey(source, url), intercomPageEntry(page, source, url), ctx.config.cacheTtl.article);

  const entries = page.toc;
  if (entries.length > 0) { await ctx.cache.set(key, entries, ctx.config.cacheTtl.toc); }
  return entries;
}

/**
 * A collection's table of contents, as `jamf_docs_get_toc` lists it: the
 * articles filed in it directly, then each subcollection, with its own
 * entries under it, however deep.
 *
 * Articles that sit directly in the collection come first: they are the ones
 * with no subcollection to file them under, and dropping them is the easy
 * mistake — Jamf Pro has 11 of them beside 24 subcollections.
 *
 * Every URL in the tree goes out in the source's spelling, the one
 * `get_article` reports and fetches. Intercom already lists them slashless
 * (0 of 849 article URLs in en, ja and zh-TW end in `/`, 2026-09-26), but it
 * lists a non-ASCII slug raw, so until #338 those pages — 29 ja and zh-TW
 * articles — had one URL here and a percent-encoded one in the article.
 *
 * Read as the collection's list of articles is ({@link renderCollection}):
 * an entry that is not an object, or a list that is not an array, is left
 * out, and a title or url that is neither a string nor a number is read as
 * none ({@link asString}). Until
 * 2026-09-28 this read the page's fields as given, so a `null` among a
 * page's subcollections failed `jamf_docs_get_toc` with "Cannot read
 * properties of null (reading 'articleSummaries')" where
 * `jamf_docs_get_article` listed the page. And a subcollection's own
 * subcollections were not read, so their articles were in no entry. None of
 * the 97 subcollections on support.jamf.com's 22 collection pages had any
 * that day.
 */
function collectionToc(collection: RawCollection, source: StaticDocSource): TocEntry[] {
  return [
    ...listOf(collection.articleSummaries).map((summary): TocEntry => ({
      title: asString(summary.title, 'Untitled'),
      url: canonicalStaticUrl(source, asString(summary.url)),
    })),
    ...listOf(collection.subcollections).map((sub): TocEntry => {
      const children = collectionToc(sub, source);
      return {
        title: asString(sub.name, 'Untitled'),
        url: canonicalStaticUrl(source, asString(sub.url)),
        ...(children.length > 0 ? { children } : {}),
      };
    }),
  ];
}

/**
 * A `FetchTocResult` for one Intercom collection.
 *
 * Pagination and truncation match the other TOC paths, so a caller cannot
 * tell from the response shape which kind of source answered.
 */
export async function fetchIntercomToc(
  ctx: ServerContext,
  source: StaticDocSource,
  collection: IntercomCollection,
  options: FetchTocOptions = {},
): Promise<FetchTocResult> {
  const page = options.page ?? PAGINATION_CONFIG.DEFAULT_PAGE;
  const maxTokens = options.maxTokens ?? TOKEN_CONFIG.DEFAULT_MAX_TOKENS;

  const allToc = await fetchIntercomCollectionToc(ctx, source, collection);

  return paginateTocEntries(allToc, page, maxTokens);
}
