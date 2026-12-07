/**
 * The three shapes an article response can take.
 *
 * Its own module rather than a member of `article-service`: the static-source
 * path needs it too, and importing it from there would make the two services
 * cyclic — `article-service` dispatches into `static-article-service`, which
 * would import back. ESM tolerates that; a reader tracing which module owns
 * what does not.
 */

import {
  estimateTokens,
  truncateToTokenLimit,
  extractSummary,
  extractSection,
  slugify,
  titleMatchesSection,
} from './tokenizer.js';
import { TOKEN_CONFIG } from '../constants.js';
import { isUrlFragment, sanitizeMarkdownText, sanitizeMarkdownUrl } from '../utils/sanitize.js';
import {
  PASSAGE_MAX_TOKENS,
  selectPassages,
  splitPassages,
  type Passage,
  type PassageSelection,
} from './article-passages.js';
import type {
  ArticleNavigation,
  ArticleNavigationLink,
  ArticlePassage,
  ArticleSection,
  FetchArticleOptions,
  FetchArticleResult,
} from '../types.js';

/** What shapes the view: the caller's choice of shape, and a note to end it with. */
export interface ArticleViewOptions
  extends Pick<FetchArticleOptions, 'summaryOnly' | 'section' | 'query'> {
  /**
   * One line the reply ends with, set off like the article's other notes. It
   * is charged to `maxTokens` first, and the body gets the rest.
   */
  note?: string | undefined;
  /**
   * The anchor each of the page's headings has, by heading title: what makes
   * a `query` passage citeable on its own. Set only by a source that renders
   * them in the page it serves, which of the three is support.jamf.com
   * (see `fetchStaticArticle`). A title the page gives two different anchors
   * is left out, so no passage is labelled with the other one's address.
   */
  anchors?: Readonly<Record<string, string>> | undefined;
}

/**
 * Turn a parsed article and the caller's options into the view they asked for.
 *
 * Three mutually exclusive shapes — an outline, one named section, or the
 * whole thing truncated to budget — none of which depend on where the HTML
 * came from. Shared so a second source cannot drift from the first on the
 * part callers actually see: the "Available sections" list a missed section
 * falls back to, the read-time footer, the token accounting.
 *
 * `maxTokens` bounds `content` on every path, `note` included, and
 * `tokenInfo.tokenCount` is the estimate of exactly that string. Until
 * 2026-09-24 only the full-article path was cut to budget. The outline and the
 * missed-section reply were built whole, and `summaryOnly` reported the token
 * count of a different string. Measured live on Computer Configuration
 * Profiles at `maxTokens: 100`: a missed section reported 415/100 and
 * `summaryOnly` 459/100, both `truncated: false`. A note was appended after
 * the count was taken, so it was in no count at all. The header and footer the
 * formatter wraps around `content` stay outside the count, as they always
 * were for the full article.
 */
export function buildArticleView(
  base: Omit<FetchArticleResult, 'content' | 'tokenInfo'>,
  content: string,
  options: ArticleViewOptions,
  maxTokens: number,
  allSections: ArticleSection[],
): FetchArticleResult {
  const block = notesBlock(options, maxTokens);
  const body = buildBody(base, content, options, maxTokens - estimateTokens(block), allSections);
  const reply = body.content + block;
  return {
    ...base,
    content: reply,
    tokenInfo: { tokenCount: estimateTokens(reply), truncated: body.truncated, maxTokens },
    ...(body.sectionNotFound === true && { sectionNotFound: true }),
    ...(body.passages !== undefined && { passages: body.passages }),
  };
}

/**
 * The reply's closing note: the caller's, and why a `query` did nothing,
 * which is the second thing a reply has had to report that way after the url
 * a mapId + contentId pair overrode.
 *
 * The second sentence is dropped when the two together would take more than
 * half of `maxTokens`. It explains an argument that changed nothing, so at
 * the schema's smallest budget the article is worth more than the
 * explanation; the caller's own note, which says which article this is, is
 * never dropped.
 */
function notesBlock(options: ArticleViewOptions, maxTokens: number): string {
  const { note } = options;
  const unused = unusedQueryNote(options);
  if (unused === undefined) {
    return note === undefined ? '' : noteBlock(note);
  }
  const both = noteBlock(note === undefined ? unused : `${note} ${unused}`);
  if (estimateTokens(both) * 2 <= maxTokens) {
    return both;
  }
  return note === undefined ? '' : noteBlock(note);
}

/**
 * Why a `query` had no effect on this reply, or `undefined` when it had one.
 *
 * `summaryOnly` and `section` each name what the reply is, and a `query`
 * ranks what the reply could be, so with either of them there is nothing for
 * it to choose. Reported rather than rejected, in the note that already
 * reports an unused argument: a client that sends a saved `query` alongside a
 * `section` gets the section it asked for and is told the query did nothing,
 * instead of an error for a call whose answer is right.
 */
function unusedQueryNote(options: ArticleViewOptions): string | undefined {
  const { query } = options;
  if (query === undefined || query === '') {
    return undefined;
  }
  if (options.summaryOnly === true) {
    return '`query` was not used: `summaryOnly` returns the outline, which lists every section.';
  }
  if (options.section !== undefined && options.section !== '') {
    return '`query` was not used: `section` already names what to return.';
  }
  return undefined;
}

/**
 * An article rendered elsewhere, ended with `note` the way
 * {@link buildArticleView} ends one, and still within `maxTokens`.
 *
 * For an `ArticleProvider` that renders its own reply and leaves out the note
 * core hands it as `noteFor`: the note is what tells the caller an argument
 * went unused, and a provider that was written before it existed would
 * otherwise drop it. A reply that already contains the note is returned as it
 * is, so one that passed `noteFor` on, or ends with its own copy of the
 * sentence, does not get it again. Nor is a copy taken out: a reply that
 * passed `noteFor` on and appended its own copy as well carries it twice.
 *
 * The provider sized its reply to the whole of `maxTokens`, so the note can
 * push it over. Then the reply is cut to make room, and marked truncated. The
 * cut is made after the fact, on the provider's finished reply: its own
 * truncation notice or outline loses its tail rather than being laid out
 * again, as it would be had the note been known when it was built. A provider
 * that passes `noteFor` on is never cut here, because its reply was built with
 * the note in it.
 */
export function withNote(
  article: FetchArticleResult,
  note: string | undefined,
  maxTokens: number,
): FetchArticleResult {
  if (note === undefined || article.content.includes(note)) {
    return article;
  }
  const block = noteBlock(note);
  const budget = maxTokens - estimateTokens(block);
  const fits = estimateTokens(article.content) <= budget;
  const reply = (fits ? article.content : truncateToTokenLimit(article.content, budget, []).content) + block;
  return {
    ...article,
    content: reply,
    tokenInfo: {
      tokenCount: estimateTokens(reply),
      truncated: article.tokenInfo.truncated || !fits,
      maxTokens,
    },
  };
}

/** A note as the reply's last lines, set off like the article's other notes. */
function noteBlock(note: string): string {
  return `\n\n---\n*Note: ${note}*\n`;
}

/** The reply before any note, and whether it left something out. */
interface ArticleBody {
  content: string;
  truncated: boolean;
  sectionNotFound?: boolean;
  /** The passages `query` matched, empty when it matched none. */
  passages?: ArticlePassage[];
}

function buildBody(
  base: Omit<FetchArticleResult, 'content' | 'tokenInfo'>,
  content: string,
  options: ArticleViewOptions,
  budget: number,
  allSections: ArticleSection[],
): ArticleBody {
  // ── summaryOnly mode ──
  if (options.summaryOnly === true) {
    return formatSummary(content, base.title, base.navigation, budget);
  }

  // ── Section extraction ──
  if (options.section !== undefined && options.section !== '') {
    const sectionResult = extractSection(content, options.section, budget);
    if (sectionResult.section !== null) {
      return { content: sectionResult.content, truncated: sectionResult.tokenInfo.truncated };
    }
    return {
      ...formatSectionNotFound(options.section, allSections, base.navigation, budget),
      sectionNotFound: true,
    };
  }

  // ── The passages `query` matches ──
  const { query } = options;
  if (query !== undefined && query !== '') {
    return formatPassages(content, base, { ...options, query }, budget, allSections);
  }

  // ── Full content with truncation ──
  const truncateResult = truncateToTokenLimit(content, budget, allSections);
  return { content: truncateResult.content, truncated: truncateResult.tokenInfo.truncated };
}

/**
 * The `query` reply: the passages of the article that match it, within
 * `budget`, and the titles of the sections they are not from.
 *
 * A query that matches nothing gets the article, as a call without `query`
 * gets it, with one line saying so. A question the page does not answer must
 * not cost the caller the page: it asked for this article, and the fact that
 * it cannot answer the question is itself read off the article.
 *
 * Which passages were left out is said two ways, because an article has
 * either kind: by section title where the article has headings, and by count
 * where it has none — which is most learn.jamf.com topics (see
 * article-passages.ts).
 */
function formatPassages(
  content: string,
  base: Omit<FetchArticleResult, 'content' | 'tokenInfo'>,
  options: ArticleViewOptions & { query: string },
  budget: number,
  allSections: ArticleSection[],
): ArticleBody {
  const { query, anchors } = options;
  const label = queryLabel(query);
  const header = `*Passages matching "${label}":*\n\n`;
  const available = budget - estimateTokens(header);
  // Passages no larger than half of what there is to spend, so that a small
  // `maxTokens` gets a few short passages rather than the start of one long
  // one. At the default 5,000 this is the module's own cap.
  const passages = splitPassages(content, Math.min(PASSAGE_MAX_TOKENS, Math.floor(available / 2)));
  const selection = selectPassages(passages, query, available);

  if (selection.chosen.length === 0) {
    // The line goes first and is dropped first: under a budget that holds
    // neither it nor the article, what the caller asked for is the article.
    const reply = composeWithinBudget([
      optionalBlock(`*Nothing in this article matches "${label}". Showing the article.*\n\n`),
      articleBlock(content, allSections),
    ], budget);
    return { content: reply.content, truncated: reply.truncated, passages: [] };
  }

  const others = otherSections(allSections, passages, selection);
  const reply = composeWithinBudget([
    fixedBlock(header),
    fixedBlock(renderPassages(selection.chosen, base.url, anchors)),
    otherSectionsBlock(others),
    moreBlock(selection.omitted, others.length > 0, selection.budgetLimited),
  ], budget);

  return {
    content: reply.content.trimEnd(),
    // The reply carries part of the article whenever a passage was left out,
    // whether it was cut to fit or never chosen.
    truncated: reply.truncated || selection.cut || selection.omitted > 0,
    passages: selection.chosen.map(passage => describePassage(passage, base, anchors)),
  };
}

/** The whole article, cut to what it is given as any other body is. */
function articleBlock(content: string, allSections: ArticleSection[]): Block {
  return {
    minimal: '',
    fit: (budget) => {
      const whole = truncateToTokenLimit(content, Math.max(budget, 0), allSections);
      return { text: whole.content, cut: whole.tokenInfo.truncated };
    },
  };
}

/** The chosen passages, with an ellipsis where the article runs on between them. */
function renderPassages(
  chosen: Passage[],
  url: string,
  anchors: Readonly<Record<string, string>> | undefined,
): string {
  let rendered = '';
  chosen.forEach((passage, at) => {
    const before = chosen[at - 1];
    if (before !== undefined) {
      rendered += before.index + 1 === passage.index ? '\n\n' : '\n\n*[…]*\n\n';
    }
    rendered += passage.text;
    // Written as the address itself, not as a markdown link, because what a
    // caller does with it is cite it: an anchor id is restricted to what can
    // sit in a fragment where it is read (`headingAnchors` in
    // intercom-service.ts), so the url needs no escaping to be safe here, and
    // escaping it would put backslashes into the citation.
    const link = passageUrl(passage, url, anchors);
    const safe = link === undefined ? '#' : sanitizeMarkdownUrl(link);
    if (safe !== '#') {
      rendered += `\n\n*Section link: ${safe}*`;
    }
  });
  return `${rendered}\n\n`;
}

/** A section the reply did not show whole, and whether part of it is above. */
interface OtherSection {
  title: string;
  /** Whether a passage of this section is in the reply already. */
  partly: boolean;
}

/**
 * The sections the reply did not show whole, for a follow-up `section` call.
 *
 * A section the splitter broke into several passages, one of which is shown,
 * belongs in this list too, marked: the rest of it is in no passage above,
 * and this list is where the reply says what `section` would get. Until
 * 2026-12-07 any section with a passage in the reply was left out of it, so a
 * reply could advise "fetch one whole section with `section`" while naming
 * every section except the one that advice was about. The single passage of a
 * cut reply shows part of its section, so that section is listed as well.
 */
function otherSections(
  allSections: ArticleSection[],
  passages: Passage[],
  selection: PassageSelection,
): OtherSection[] {
  const inArticle = countBySection(passages);
  const inReply = countBySection(selection.chosen);
  // A cut passage shows part of its section while covering none of it, so it
  // marks that section partly shown and still leaves it to be fetched.
  const shownWhole = selection.cut ? new Map<string, number>() : inReply;
  return allSections
    // A section the splitter counted under no id this outline has — which
    // takes the two disagreeing — is listed, as it was before any passage of
    // it could be shown.
    .filter(section => (shownWhole.get(section.id) ?? 0) < (inArticle.get(section.id) ?? 1))
    .map(section => ({ title: section.title, partly: (inReply.get(section.id) ?? 0) > 0 }));
}

/** How many of `passages` sit under each section, by the section's id. */
function countBySection(passages: Passage[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const passage of passages) {
    const id = passage.heading?.id;
    if (id !== undefined) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  return counts;
}

/** {@link otherSections} as the reply's own list. */
function otherSectionsBlock(others: OtherSection[]): Block {
  if (others.length === 0) {
    return fixedBlock('');
  }
  return listBlock({
    headers: ['\n---\n**Other sections:**\n'],
    items: others.map(section => `- ${sanitizeMarkdownText(section.title)}`
      + `${section.partly ? ' *(partly shown above)*' : ''}\n`),
    more: omitted => (omitted > 0 ? `*...and ${omitted} more, ${NOT_LISTED}.*\n` : ''),
    minimal: `\n**Other sections (${others.length}):** ${NOT_LISTED}.\n`,
  });
}

/**
 * What is left of the article, and the ways of asking for it that work.
 *
 * `maxTokens` is named only when the budget is what held a passage back
 * ({@link PassageSelection.budgetLimited}). With `MAX_PASSAGES` or the
 * relevance floor as the limiter, a larger budget answers with the identical
 * reply, and a caller that follows the advice has spent a tool call for the
 * text already in its hands: measured on a 12-section article every section
 * of which matched the query, `maxTokens` of 1,000, 5,000, 20,000 and 50,000
 * each answered byte for byte the same three passages, under a line advising
 * a larger one.
 * Dropping `query` is named in every case, because it is the one remedy that
 * always returns the rest of the article; until 2026-12-07 the branch for an
 * article with headings was the only one that left it out.
 */
function moreBlock(omitted: number, listed: boolean, budgetLimited: boolean): Block {
  if (omitted === 0) {
    return fixedBlock('');
  }
  const passages = `${omitted} more passage${omitted === 1 ? '' : 's'} of this article`;
  const alternatives = [
    ...(listed ? ['fetch one whole section with `section`'] : []),
    ...(budgetLimited ? ['raise `maxTokens`'] : []),
  ];
  const how = capitalise(joinOr(alternatives, 'fetch the article without `query`'));
  return optionalBlock(`\n*${passages} not shown. ${how}.*\n`);
}

/** "a", "a, or b", "a, b, or c": each of `before`, then `last`. */
function joinOr(before: string[], last: string): string {
  return before.length === 0 ? last : `${before.join(', ')}, or ${last}`;
}

/** One chosen passage on the structured channel. */
function describePassage(
  passage: Passage,
  base: Omit<FetchArticleResult, 'content' | 'tokenInfo'>,
  anchors: Readonly<Record<string, string>> | undefined,
): ArticlePassage {
  const url = passageUrl(passage, base.url, anchors);
  return {
    title: passage.heading?.title ?? base.title,
    ...(passage.heading !== undefined ? { sectionId: passage.heading.id } : {}),
    ...(url !== undefined ? { url } : {}),
    tokenCount: passage.tokenCount,
  };
}

/**
 * The passage's own address: the article's, with its heading's anchor. Absent
 * where the source renders no anchor for that heading, which is every
 * learn.jamf.com topic and every concepts.jamf.com page.
 *
 * The anchor is held to what can sit in a fragment here, where both channels
 * read it, and not only on the markdown one: `url` goes out on the structured
 * channel as it is written, with no markdown escaping between it and the
 * client. The source that sets `anchors` today checks the same thing on the
 * way in ({@link isUrlFragment}), so this changes no reply; it is what keeps
 * the next source that sets them from having to.
 */
function passageUrl(
  passage: Passage,
  url: string,
  anchors: Readonly<Record<string, string>> | undefined,
): string | undefined {
  const title = passage.heading?.title;
  if (title === undefined || anchors === undefined || url === '') {
    return undefined;
  }
  const anchor = anchors[title];
  if (anchor === undefined || !isUrlFragment(anchor)) {
    return undefined;
  }
  return `${url.split('#')[0] ?? url}#${anchor}`;
}

/**
 * The query as the reply quotes it: markdown-safe, and short enough that a
 * 200-character one does not take a quarter of the smallest `maxTokens`.
 */
function queryLabel(query: string): string {
  const safe = sanitizeMarkdownText(query.trim());
  return safe.length <= 80 ? safe : `${safe.slice(0, 79).trimEnd()}…`;
}

/**
 * The `summaryOnly` reply: the first paragraph, the outline of the topic's
 * headings, its sub-topics and the read time, within `budget`.
 */
function formatSummary(
  content: string,
  title: string,
  navigation: ArticleNavigation | undefined,
  budget: number,
): ArticleBody {
  const summaryResult = extractSummary(content, title);
  const { outline } = summaryResult;
  const outlineHeader = `## Article Outline (${outline.length} sections)\n\n`;
  const outlineBlock = listBlock({
    headers: [outlineHeader],
    items: outline.map((section) => {
      const indent = '  '.repeat(Math.max(0, section.level - 1));
      return `${indent}- ${section.title} (~${section.tokenCount} tokens)\n`;
    }),
    more: omitted => (omitted > 0 ? `\n*...and ${omitted} more sections, ${NOT_LISTED}.*\n` : ''),
    minimal: `${outlineHeader}*${capitalise(NOT_LISTED)}.*\n`,
  });
  // An outline of the topic's own headings is not an outline of the page:
  // on learn.jamf.com the page usually also shows the topic's children,
  // and those are separate topics here. Computer Configuration Profiles
  // answered "Article Outline (0 sections)" and nothing else, for a page of
  // nine. Children the site publishes as pages of their own are worth
  // listing too: they are the way down from here.
  const subTopics = subTopicsBlock(navigation);
  const readTime = fixedBlock(`\n*Estimated read time: ${summaryResult.estimatedReadTime} min`
    + ` (${summaryResult.totalTokens.toLocaleString()} tokens)*\n`);

  // A long first paragraph must not squeeze the outline down to its count:
  // what an outline is for is the list. So when not everything fits, the
  // paragraph gets at most half the budget.
  const rest = [outlineBlock, subTopics, readTime];
  const restInFull = rest.reduce((sum, block) => sum + estimateTokens(block.fit(Infinity).text), 0);
  const paragraphCap = Math.max(budget - restInFull, Math.floor(budget / 2));
  const summaryBlock: Block = {
    minimal: '',
    fit: (available) => {
      const frame = '## Summary\n\n';
      const paragraph = cutProse(
        summaryResult.summary,
        Math.min(available, paragraphCap) - estimateTokens(`${frame}\n\n`),
      );
      return paragraph === undefined
        ? { text: '', cut: true }
        : { text: `${frame}${paragraph.text}\n\n`, cut: paragraph.cut };
    },
  };

  return composeWithinBudget([summaryBlock, ...rest], budget);
}

/**
 * The reply to a `section` that matched no heading.
 *
 * It used to be the requested name, an "**Available sections:**" header and
 * the headings under it — and on learn.jamf.com there usually are none. The
 * Fluid Topics API serves one topic per call while the site usually folds a
 * topic's children into its page (195 of 247 Jamf Pro parents on 2026-09-24;
 * the other 52 publish them as pages of their own), so what a reader sees
 * there as sections are child topics. Sampled 2026-09-24, 337 of 360 topics
 * across five English maps (94%) have no `<h1>`–`<h6>` at all, and Computer
 * Configuration Profiles answered
 * `section: "Creating a Computer Configuration Profile in Jamf Pro"` — the
 * exact title of one of its nine children — with a header and an empty list.
 *
 * So: headings when there are some, a plain statement when there are none, and
 * in both cases the child topics, which the TOC already placed for this very
 * response, ranked so one that matches the request comes first. Static sources
 * carry no navigation, so their reply is unchanged.
 *
 * Both lists are cut to `budget`, each ending with a count of what it left out.
 */
function formatSectionNotFound(
  section: string,
  allSections: ArticleSection[],
  navigation: ArticleNavigation | undefined,
  budget: number,
): ArticleBody {
  const sections = allSections.length > 0
    ? listBlock({
        headers: ['**Available sections:**\n'],
        items: allSections.map(s => `- ${s.title}\n`),
        more: omitted => (omitted > 0 ? `*...and ${omitted} more, ${NOT_LISTED}.*\n` : ''),
        minimal: `**Available sections (${allSections.length}):** ${NOT_LISTED}.\n`,
      })
    : fixedBlock('This article has no headings, so it has no sections to select.\n');

  const reply = composeWithinBudget([
    fixedBlock(`*Section "${section}" not found.*\n\n`),
    sections,
    subTopicsBlock(navigation, section),
  ], budget);
  // Trimmed: the formatter sets the footer off with its own blank line.
  return { content: reply.content.trimEnd(), truncated: reply.truncated };
}

/**
 * The article's child topics as links, or nothing when it has none.
 *
 * With `requested`, children the `section` rule would have matched are listed
 * first and marked, since that is almost always what the caller was after.
 */
function subTopicsBlock(
  navigation: ArticleNavigation | undefined,
  requested?: string,
): Block {
  if (navigation === undefined || navigation.children.length === 0) {
    return fixedBlock('');
  }

  const matches = (child: ArticleNavigationLink): boolean =>
    requested !== undefined
    && (slugify(child.title) === slugify(requested) || titleMatchesSection(child.title, requested));
  const matching = navigation.children.filter(matches);
  const ordered = [...matching, ...navigation.children.filter(child => !matches(child))];

  // Worded to hold for either kind of parent, because the TOC does not say
  // which one this is. On 2026-09-24, of the 247 Jamf Pro topics with
  // children, 195 have every child inside their page on the site and 52 have
  // every child as a separate page (Policies, System Settings, Global
  // Management Settings); none mix the two. Only the map's `/pages` listing
  // tells them apart, and that would mean one more fetch per map. "These
  // appear as sections of this page" was untrue for Policies' four.
  const count = String(navigation.childCount);
  const header = `\n**Sub-topics (${count}):** this topic's children in`
    + ' the table of contents, each its own article. learn.jamf.com may show them as'
    + ' sections of this page or as pages of their own.'
    + ' Fetch one with `jamf_docs_get_article` and its url.\n\n';
  // The TOC caps how many children it hands over; those are counted with any
  // the budget left out, and `jamf_docs_get_toc` has all of them either way.
  const unlisted = navigation.childCount - navigation.children.length;
  return listBlock({
    // The full header alone is ~60 tokens. Under a tight budget the bare one
    // leaves room for a link, and the first is the one that matched.
    headers: [header, `\n**Sub-topics (${count}):**\n\n`],
    items: ordered.map((child) => {
      const marker = matching.includes(child) ? ` — matches "${sanitizeMarkdownText(requested ?? '')}"` : '';
      return `- [${sanitizeMarkdownText(child.title)}](${sanitizeMarkdownUrl(child.url)})${marker}\n`;
    }),
    more: (omitted) => {
      const more = omitted + unlisted;
      return more > 0
        ? `\n*...and ${String(more)} more, not listed here; \`jamf_docs_get_toc\` shows them all.*\n`
        : '';
    },
    minimal: `\n*Sub-topics (${count}): ${NOT_LISTED}; \`jamf_docs_get_toc\` shows them all.*\n`,
  });
}

// ─── Fitting a reply to its budget ─────────────────────────────

/** How a list cut to budget says so. */
const NOT_LISTED = 'not listed within `maxTokens`';

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** A block cut to a budget, and whether cutting left anything out. */
interface Fitted {
  text: string;
  cut: boolean;
}

/** One part of a reply. */
interface Block {
  /** The block within `budget` tokens, as much of it as fits. */
  fit: (budget: number) => Fitted;
  /**
   * What the block shrinks to when none of it fits. Blocks before it leave
   * room for this, so each later block at least says what it left out.
   */
  minimal: string;
}

/** Text that is never cut. */
function fixedBlock(text: string): Block {
  return { minimal: text, fit: () => ({ text, cut: false }) };
}

/**
 * Text that is dropped whole when it does not fit, rather than cut: a line
 * saying what the reply left out is of no use half-written, and the blocks
 * before it reserve nothing for it.
 */
function optionalBlock(text: string): Block {
  return {
    minimal: '',
    fit: budget => (estimateTokens(text) <= budget ? { text, cut: false } : { text: '', cut: true }),
  };
}

/**
 * A list: every item if they fit, else the first items that do followed by
 * `more(omitted)`, else `minimal`. `more(0)` is printed too, so a list can
 * count items it never had.
 *
 * `headers` are the list's header, longest first. A shorter one is used only
 * when the one before it leaves no room for a single item.
 */
function listBlock(list: {
  headers: [string, ...string[]];
  items: string[];
  more: (omitted: number) => string;
  minimal: string;
}): Block {
  const { headers, items, more, minimal } = list;
  return {
    minimal,
    fit: (budget) => {
      const whole = headers[0] + items.join('') + more(0);
      if (estimateTokens(whole) <= budget) {
        return { text: whole, cut: false };
      }
      for (const header of headers) {
        // Per-item estimates add up to at least the estimate of the joined
        // string, so a running sum never admits more than fits.
        let used = estimateTokens(header);
        let shown = 0;
        for (const item of items) {
          const next = used + estimateTokens(item);
          if (next + estimateTokens(more(items.length - shown - 1)) > budget) {
            break;
          }
          used = next;
          shown++;
        }
        if (shown > 0) {
          return {
            text: header + items.slice(0, shown).join('') + more(items.length - shown),
            cut: shown < items.length,
          };
        }
      }
      return { text: minimal, cut: items.length > 0 };
    },
  };
}

/** Prose cut at a word to `budget` tokens and marked with an ellipsis, or nothing if none fits. */
function cutProse(text: string, budget: number): Fitted | undefined {
  if (estimateTokens(text) <= budget) {
    return { text, cut: false };
  }
  if (budget <= 0) {
    return undefined;
  }
  // One character is left for the ellipsis.
  const slice = text.slice(0, budget * TOKEN_CONFIG.CHARS_PER_TOKEN - 1);
  const atWord = slice.lastIndexOf(' ') > 0 ? slice.slice(0, slice.lastIndexOf(' ')) : slice;
  const trimmed = atWord.trimEnd();
  return trimmed === '' ? undefined : { text: `${trimmed}…`, cut: true };
}

/**
 * The blocks, in order, within `budget`.
 *
 * Each block gets what the blocks before it have left, less the `minimal` of
 * every block after it. If even the minimal forms overrun — only when `budget`
 * is barely above a long note — the reply is cut like an article, and says so.
 */
function composeWithinBudget(blocks: Block[], budget: number): { content: string; truncated: boolean } {
  let content = '';
  let truncated = false;
  blocks.forEach((block, index) => {
    const reserved = blocks
      .slice(index + 1)
      .reduce((sum, later) => sum + estimateTokens(later.minimal), 0);
    const fitted = block.fit(budget - estimateTokens(content) - reserved);
    content += fitted.text;
    truncated ||= fitted.cut;
  });

  if (estimateTokens(content) > budget) {
    return { content: truncateToTokenLimit(content, budget, []).content, truncated: true };
  }
  return { content, truncated };
}
