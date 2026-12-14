/**
 * Shared article formatting utilities
 *
 * Provides consistent Markdown formatting for article output
 * used by both get-article and batch-get-articles tools.
 */

import type { TokenInfo, ArticleSection, FetchArticleResult } from '../types.js';
import { sanitizeMarkdownText, sanitizeMarkdownUrl } from './sanitize.js';
import { estimateTokens } from '../services/tokenizer.js';
import { TOKEN_CONFIG } from '../constants.js';

// ============================================================================
// Types
// ============================================================================

interface RelatedArticle {
  title: string;
  url: string;
}

/**
 * The slice of an article a response actually carries, and an honest count of it.
 *
 * `outputMode: 'compact'` used to shorten only the markdown; `structuredContent`
 * — the half programmatic consumers read — still carried the whole body, and the
 * footer quoted the article's token count rather than the preview's. Deriving
 * both from one view keeps the two halves of a response describing the same
 * bytes.
 */
export interface ArticleContentView {
  /** The content this response includes — the whole body, or a preview of it. */
  content: string;
  /** Estimated tokens of `content`, not of the article it came from. */
  tokenCount: number;
  /** True when `content` omits part of the article, upstream or here. */
  truncated: boolean;
}

/**
 * Options for full (non-compact) article formatting.
 * All fields are optional so that batch-get-articles can omit them.
 */
export interface FormatArticleFullOptions {
  /** Show breadcrumb trail above the title */
  breadcrumb?: string[] | undefined;
  /** Show "Last Updated" in metadata line */
  lastUpdated?: string | undefined;
  /** Show "Showing section: ..." note */
  section?: string | undefined;
  /** Show the sections list when content is truncated */
  sections?: ArticleSection[] | undefined;
  /** Include related article links at the bottom */
  relatedArticles?: RelatedArticle[] | undefined;
  /** Use brief footer (source link only, no token count line). Default: false */
  briefFooter?: boolean | undefined;
}

// ============================================================================
// Internal helpers
// ============================================================================

/**
 * The article's title as its heading.
 *
 * The title, the breadcrumb, the product and version lines and the section
 * name a caller asked for are text, from Jamf or from the caller, and are
 * escaped as every other title this server writes is (`sanitizeMarkdownText`).
 * Until 2026-12-15 they were written as given, while the related articles
 * and the source line under them were escaped: a title holding `<key>` or
 * `_` rendered a tag or emphasis, and one holding a newline ended its
 * heading. The section titles listed below are not escaped here: they are
 * the article's own headings, read from markdown escaped once already.
 */
function formatTitle(title: string): string {
  return `# ${sanitizeMarkdownText(title)}\n\n`;
}

function formatBreadcrumb(breadcrumb: string[] | undefined): string {
  if (breadcrumb === undefined || breadcrumb.length === 0) {
    return '';
  }
  return `*${breadcrumb.map(sanitizeMarkdownText).join(' > ')}*\n\n`;
}

function formatFullMetadata(
  product: string | undefined,
  version: string | undefined,
  lastUpdated: string | undefined,
  tokenInfo: TokenInfo
): string {
  const meta: string[] = [];
  if (product !== undefined && product !== '') {
    meta.push(`**Product**: ${sanitizeMarkdownText(product)}`);
  }
  if (version !== undefined && version !== '') {
    meta.push(`**Version**: ${sanitizeMarkdownText(version)}`);
  }
  if (lastUpdated !== undefined && lastUpdated !== '') {
    meta.push(`**Last Updated**: ${sanitizeMarkdownText(lastUpdated)}`);
  }
  meta.push(
    `**Tokens**: ${tokenInfo.tokenCount.toLocaleString()}/${tokenInfo.maxTokens.toLocaleString()}`
  );
  if (tokenInfo.truncated) {
    meta.push('*(truncated)*');
  }
  return meta.length > 0 ? `${meta.join(' | ')}\n\n` : '';
}

function formatCompactMetadata(
  product: string | undefined,
  version: string | undefined
): string {
  const meta: string[] = [];
  if (product !== undefined && product !== '') {
    meta.push(sanitizeMarkdownText(product));
  }
  if (version !== undefined && version !== '') {
    meta.push(`v${sanitizeMarkdownText(version)}`);
  }
  return meta.length > 0 ? `*${meta.join(' | ')}*\n\n` : '';
}

function formatSectionsList(
  sections: ArticleSection[],
  tokenInfo: TokenInfo
): string {
  if (sections.length === 0 || !tokenInfo.truncated) {
    return '';
  }

  let result = '\n\n---\n\n## Available Sections\n\n';
  for (const section of sections.slice(0, 15)) {
    const indent = '  '.repeat(Math.max(0, section.level - 1));
    result += `${indent}- **${section.title}** (~${String(section.tokenCount)} tokens)\n`;
  }
  if (sections.length > 15) {
    result += `\n*...and ${String(sections.length - 15)} more sections*\n`;
  }
  result += formatSectionAdvice(sections, tokenInfo);
  return result;
}

/**
 * Advice line under the sections list.
 *
 * The `section` parameter only helps when some section actually fits inside the
 * caller's budget. Pointing at it when the smallest section is already over
 * `maxTokens` sends the caller to an action that cannot succeed, so fall back to
 * the two things that can (a bigger budget, or an outline).
 *
 * Never a budget the schema rejects. Until 2026-09-28 it advised a bigger
 * `maxTokens` whatever the smallest section cost, and under a lone section a
 * bigger one for the whole article, at `maxTokens: 50000` too, the largest
 * there is; #364 fixed the same shape in `jamf_docs_get_toc` and #372 in the
 * glossary. A section's cost is known, so it is weighed against that largest
 * budget at any `maxTokens`: when none fits one, the advice is an outline, or
 * the start of a section, which `section` returns cut to `maxTokens`. The
 * whole article's cost is not known, only that it did not fit, so the
 * lone-section line goes by the budget the call had.
 */
function formatSectionAdvice(
  sections: ArticleSection[],
  tokenInfo: TokenInfo
): string {
  const smallest = Math.min(...sections.map(section => section.tokenCount));
  const limit = TOKEN_CONFIG.MAX_TOKENS_LIMIT.toLocaleString();

  if (smallest > tokenInfo.maxTokens) {
    const nothingFits = `\n*No section fits within \`maxTokens\` (${tokenInfo.maxTokens.toLocaleString()}); `
      + `the smallest is ~${smallest.toLocaleString()} tokens`;
    return smallest <= TOKEN_CONFIG.MAX_TOKENS_LIMIT
      ? `${nothingFits}. Raise \`maxTokens\`, or use \`summaryOnly\` for an outline.*\n`
      : `${nothingFits}, more than \`maxTokens\` allows (${limit}). `
        + 'Use `summaryOnly` for an outline, or `section` to read the start of one.*\n';
  }

  // Exactly one section: there is nothing to choose between, so name the two
  // outcomes instead of implying a selection.
  if (sections.length === 1) {
    return tokenInfo.maxTokens < TOKEN_CONFIG.MAX_TOKENS_LIMIT
      ? '\n*Use `section` to retrieve the one listed section, '
        + 'or raise `maxTokens` to get the whole article.*\n'
      : '\n*Use `section` to retrieve the one listed section. '
        + `The whole article is larger than \`maxTokens\` allows (${limit}).*\n`;
  }

  return '\n*Use `section` parameter to retrieve a specific section.*\n';
}

function formatRelatedArticles(articles: RelatedArticle[] | undefined): string {
  if (articles === undefined || articles.length === 0) {
    return '';
  }

  let result = '\n\n---\n\n## Related Articles\n\n';
  for (const related of articles) {
    result += `- [${sanitizeMarkdownText(related.title)}](${sanitizeMarkdownUrl(related.url)})\n`;
  }
  return result;
}

/**
 * The Source line, or nothing when the article has no address.
 *
 * Until 2026-09-24 every `mapId` + `contentId` fetch had an empty `url` and
 * printed `*Source: [](#)*` — a link to nowhere presented as a citation. Such
 * a fetch is now labelled with the topic's own address, from its metadata or
 * its map's TOC; this is for the fetch where neither gives one.
 */
function formatSourceLine(url: string): string {
  if (url === '') {
    return '';
  }
  return `*Source: [${sanitizeMarkdownText(url)}](${sanitizeMarkdownUrl(url)})*\n`;
}

function formatFullFooter(url: string, tokenInfo: TokenInfo): string {
  let result = '\n\n---\n\n';
  result += formatSourceLine(url);
  result += `*${tokenInfo.tokenCount.toLocaleString()} tokens`;
  if (tokenInfo.truncated) {
    result += ` (truncated from original, max: ${tokenInfo.maxTokens.toLocaleString()})`;
  }
  result += '*\n';
  return result;
}

/**
 * Brief footer: source link only, no token count line.
 * Used by batch-get-articles in full mode.
 */
function formatBriefFooter(url: string): string {
  const source = formatSourceLine(url);
  return source === '' ? '' : `\n\n---\n${source}`;
}

/** Reports the view, not the article: compact must not bill for what it withheld. */
function formatCompactFooter(url: string, view: ArticleContentView): string {
  const source = url === '' ? '' : `[Source](${sanitizeMarkdownUrl(url)}) | `;
  return `\n---\n*${source}${String(view.tokenCount)} tokens${view.truncated ? ' (truncated)' : ''}*\n`;
}

const COMPACT_PREVIEW_TOKENS = 500;

/** Floor for the content preview once the sections list has taken its share. */
const COMPACT_MIN_CONTENT_TOKENS = 100;

/** Break at paragraph boundaries so the preview reads cleanly. */
function truncateContentForPreview(content: string, maxTokens: number): string {
  if (estimateTokens(content) <= maxTokens) {
    return content;
  }

  const paragraphs = content.split(/\n\n+/);
  const included: string[] = [];
  let running = 0;

  for (const para of paragraphs) {
    const paraTokens = estimateTokens(para);
    if (running + paraTokens > maxTokens && included.length > 0) {
      break;
    }
    included.push(para);
    running += paraTokens;
    if (running >= maxTokens) {
      break;
    }
  }

  return included.join('\n\n');
}

/**
 * Shown when the preview withheld content, so the AI knows what it can fetch.
 *
 * Emitting it unconditionally made compact output *longer* than full output for
 * any article short enough to be sent whole — there was nothing left to fetch,
 * so the list was pure overhead on top of an identical body.
 */
function formatCompactSectionsList(sections: ArticleSection[]): string {
  if (sections.length === 0) {
    return '';
  }

  let result = `\n## Available Sections (${String(sections.length)})\n\n`;
  for (const section of sections.slice(0, 15)) {
    const indent = '  '.repeat(Math.max(0, section.level - 1));
    result += `${indent}- ${section.title}\n`;
  }
  if (sections.length > 15) {
    result += `\n*...and ${String(sections.length - 15)} more sections*\n`;
  }
  return result;
}

// ============================================================================
// Public API
// ============================================================================

/**
 * Decide what a compact response carries: a ~500-token preview of the body,
 * and the token count of that preview rather than of the article.
 *
 * The sections list is charged against the same budget, because it is only
 * emitted alongside a truncated preview and a 60-section article would
 * otherwise push a "compact" response well past its ceiling.
 *
 * When nothing is dropped the pipeline's own `tokenInfo.tokenCount` already
 * describes exactly this string, so it is preferred over a re-estimate.
 */
export function buildCompactArticleView(article: FetchArticleResult): ArticleContentView {
  let preview = truncateContentForPreview(article.content, COMPACT_PREVIEW_TOKENS);

  if (preview.length < article.content.length) {
    const listTokens = estimateTokens(formatCompactSectionsList(article.sections));
    const contentBudget = Math.max(
      COMPACT_PREVIEW_TOKENS - listTokens,
      COMPACT_MIN_CONTENT_TOKENS
    );
    preview = truncateContentForPreview(article.content, contentBudget);
  }

  const previewTruncated = preview.length < article.content.length;

  return {
    content: preview,
    tokenCount: previewTruncated ? estimateTokens(preview) : article.tokenInfo.tokenCount,
    truncated: previewTruncated || article.tokenInfo.truncated,
  };
}

/**
 * The view for a given `outputMode` — compact previews, full carries the body.
 *
 * Shared by `get_article` and `batch_get_articles` so that both the markdown
 * and the `structuredContent` of either tool describe the same bytes.
 */
export function buildArticleContentView(
  article: FetchArticleResult,
  compact: boolean
): ArticleContentView {
  if (compact) {
    return buildCompactArticleView(article);
  }
  return {
    content: article.content,
    tokenCount: article.tokenInfo.tokenCount,
    truncated: article.tokenInfo.truncated,
  };
}

/**
 * The line under a compact preview: what else gets the content it withheld.
 *
 * `outputMode: "full"` sends the body the pipeline cut to `maxTokens`, so it
 * is the complete content only when that cut left the article whole. Until
 * 2026-12-15 the line said "Use outputMode="full" for complete content"
 * either way. Live that day, support.jamf.com's Troubleshooting Automated
 * Device Enrollment (2,614 tokens) at `maxTokens: 1000` previewed 269 tokens
 * and said so; full at the same budget returned 987 tokens and "Content
 * truncated due to token limit". When the body was cut, the line says full is
 * cut to the same budget, and advises a larger one, or at the largest
 * `maxTokens` there is, `section`.
 *
 * `jamf_docs_batch_get_articles` passes the `maxTokens` it was called with as
 * `batchMaxTokens`: each article is cut to its share of it, which is the
 * `maxTokens` its `tokenInfo` gives, and the batch has no `section`. Its line
 * says the share is a share, and points to `jamf_docs_get_article`, which
 * reads one article with all of `maxTokens`. Measured on 2026-12-15, two
 * articles at `maxTokens: 2000` were each previewed with "cut to
 * `maxTokens: 1000` too: raise `maxTokens` with it", a figure the call did
 * not have; ten at 50000 would have been told to raise the largest there is.
 */
function previewAdvice(tokenInfo: TokenInfo, batchMaxTokens?: number): string {
  const section = 'section="<name>" for specific section';
  if (!tokenInfo.truncated) {
    return `Showing preview. Use outputMode="full" for complete content, or ${section}.`;
  }
  const limit = TOKEN_CONFIG.MAX_TOKENS_LIMIT;
  if (batchMaxTokens !== undefined) {
    const share = `Showing preview. outputMode="full" shows more, but is cut to this article's share of \`maxTokens\` too (${String(tokenInfo.maxTokens)})`;
    if (batchMaxTokens < limit) {
      return `${share}: raise \`maxTokens\`, or read it alone with \`jamf_docs_get_article\`, for complete content.`;
    }
    return tokenInfo.maxTokens < limit
      ? `${share}: read it alone with \`jamf_docs_get_article\` for complete content, or with ${section}.`
      : `${share}, the largest \`maxTokens\` can be: read it with \`jamf_docs_get_article\` and ${section}.`;
  }
  const cut = `Showing preview. outputMode="full" shows more, but is cut to \`maxTokens: ${String(tokenInfo.maxTokens)}\` too`;
  return tokenInfo.maxTokens < limit
    ? `${cut}: raise \`maxTokens\` with it for complete content, or use ${section}.`
    : `${cut}, the largest \`maxTokens\` can be: use ${section}.`;
}

/**
 * Format an article in compact mode.
 *
 * Shows only a preview (~500 tokens) of the content. When the preview withheld
 * something, a list of available sections follows so the AI knows what can be
 * retrieved in full; when the article was sent whole, the list is omitted —
 * there is nothing left to fetch and it only made the response bigger.
 *
 * Output: title, compact metadata, content preview, truncation notice and
 * available sections list (only when previewed), compact footer.
 *
 * `batchMaxTokens` is the `maxTokens` a batch was called with, when the
 * article is one of a batch's (see {@link previewAdvice}).
 */
export function formatArticleCompact(
  article: FetchArticleResult,
  batchMaxTokens?: number
): string {
  const view = buildCompactArticleView(article);
  const isPreviewTruncated = view.content.length < article.content.length;

  let markdown = formatTitle(article.title);
  markdown += formatCompactMetadata(article.product, article.version);
  markdown += view.content;

  if (isPreviewTruncated) {
    markdown += `\n\n*[${previewAdvice(article.tokenInfo, batchMaxTokens)}]*`;
    markdown += formatCompactSectionsList(article.sections);
  }

  markdown += formatCompactFooter(article.url, view);
  return markdown;
}

/**
 * Format an article in full mode.
 *
 * Output: breadcrumb (optional), title, full metadata, section note (optional),
 * separator, content, sections list (optional), related articles (optional),
 * full footer.
 */
export function formatArticleFull(
  article: FetchArticleResult,
  options: FormatArticleFullOptions = {}
): string {
  const { tokenInfo } = article;
  let markdown = '';

  markdown += formatBreadcrumb(options.breadcrumb);
  markdown += formatTitle(article.title);
  markdown += formatFullMetadata(
    article.product,
    article.version,
    options.lastUpdated,
    tokenInfo
  );

  if (options.section !== undefined && options.section !== '' && article.sectionNotFound !== true) {
    markdown += `*Showing section: "${sanitizeMarkdownText(options.section)}"*\n\n`;
  }

  markdown += '---\n\n';
  markdown += article.content;

  if (
    options.sections !== undefined &&
    (options.section === undefined || options.section === '')
  ) {
    markdown += formatSectionsList(options.sections, tokenInfo);
  }

  markdown += formatRelatedArticles(options.relatedArticles);

  if (options.briefFooter === true) {
    markdown += formatBriefFooter(article.url);
  } else {
    markdown += formatFullFooter(article.url, tokenInfo);
  }

  return markdown;
}
