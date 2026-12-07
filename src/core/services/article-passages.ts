/**
 * The part of an article that answers a question.
 *
 * Without `query`, `jamf_docs_get_article` answers with the article from its
 * first line down to wherever `maxTokens` runs out. For a caller that came
 * from a search with one question, that is the wrong slice twice over: it
 * pays for text it did not ask about, and the sentence it needs may be past
 * the cut. With `query`, the reply is the runs of the article that match it.
 *
 * Why runs and not headings. Sampled live on 2026-12-07, 29 of the 30 Jamf
 * Pro 11.34.0 topics sampled across its table of contents carry no `<h1>`–
 * `<h6>` at all, and the four largest of those are 95 KB to 449 KB of HTML
 * — exactly the topics a caller cannot afford whole. Selecting by heading
 * alone would do nothing for any of them. So the unit is a run of
 * consecutive Markdown blocks (paragraph, list, table, fenced code),
 * bounded by whatever headings the article does have and by
 * {@link PASSAGE_MAX_TOKENS}. A small headed section is then exactly one
 * passage, a large one is a few, and a headingless topic is a handful.
 *
 * Why a lexical score and not fuse.js, which the glossary ranks with: fuse
 * ranks short fields by edit distance to the whole query, which says nothing
 * about which part of a 100,000-token body a question is answered in. What
 * ranks here is how many of the query's words a passage has and how rare
 * each is across this one article's passages.
 */

import { estimateTokens, generateSectionId, parseHeadingLine, truncateToTokenLimit } from './tokenizer.js';
import { foldFullWidthLatin, lexicalWords, NON_LATIN_LETTER } from '../utils/cjk.js';

/**
 * The largest passage the splitter builds, in estimated tokens.
 *
 * A passage has to be small enough that three of them fit the default
 * `maxTokens` of 5,000 and large enough to carry a whole procedure: at 1,200
 * every headed section of the live corpus measured on 2026-12-07 stays in one
 * piece, and three passages cost at most 3,600 of that default, leaving the
 * header, the other-section list and the formatter's own frame inside it.
 * A single block larger than this is its own passage: Markdown gives no
 * boundary inside one, and cutting a table at an arbitrary row would serve a
 * table with no header.
 */
export const PASSAGE_MAX_TOKENS = 1200;

/** How many passages one reply carries at most. */
export const MAX_PASSAGES = 3;

/**
 * How well a passage must score, as a share of the best passage's score, to
 * be worth returning beside it.
 *
 * Without a floor, any passage holding one word of the query is returned
 * whenever the budget holds it, and that is noise paid for in tokens:
 * "OIDC SSO Jamf ID requirements" on the Compliance Benchmarks FAQ scored its
 * answer 6.0 and the unrelated opening section 0.9, on the word "Jamf" alone.
 * At 0.3 that section is left out and named in the other-sections list, while
 * a second passage that genuinely covers the question — 4.0 against 4.2 for
 * "unsupported macOS version introduced in 11.16" — is still returned.
 */
const MIN_SCORE_SHARE = 0.3;

/** A Markdown heading, identified as the article's outline identifies it. */
export interface PassageHeading {
  title: string;
  level: number;
  /** The id of the matching `ArticleSection`, so `section` can fetch it whole. */
  id: string;
}

/** One run of an article's Markdown that can be returned on its own. */
export interface Passage {
  /** Position in the article, from 0. */
  index: number;
  /** The heading it sits under, absent for text above the first one. */
  heading?: PassageHeading;
  /** Whether it begins at that heading, rather than continuing under it. */
  startsSection: boolean;
  /** The Markdown, the heading line included where it begins at one. */
  text: string;
  tokenCount: number;
}

/** One Markdown block, and the heading it is, where it is one. */
interface MarkdownBlock {
  text: string;
  heading?: PassageHeading;
}

/**
 * The article's Markdown as blocks: a heading line, or a run of lines
 * between blank ones.
 *
 * A fenced code block is one block whatever blank lines it holds, so a
 * passage never carries half a fence. Headings are identified exactly as
 * `extractSections` identifies them, duplicate-suffixed ids included, so a
 * passage's `heading.id` is the id of its section in the same reply.
 */
function splitBlocks(content: string): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  const idCounts = new Map<string, number>();
  let headingIndex = 0;
  let pending: string[] = [];
  let pendingHeading: PassageHeading | undefined;
  let fenced = false;

  const flush = (): void => {
    const text = pending.join('\n').trim();
    const heading = pendingHeading;
    pending = [];
    pendingHeading = undefined;
    if (text !== '') {
      blocks.push(heading === undefined ? { text } : { text, heading });
    }
  };

  for (const line of content.split('\n')) {
    if (line.trimStart().startsWith('```')) {
      fenced = !fenced;
      pending.push(line);
      continue;
    }
    if (fenced) {
      pending.push(line);
      continue;
    }
    const heading = parseHeadingLine(line);
    if (heading !== null) {
      flush();
      headingIndex++;
      pendingHeading = { ...heading, id: generateSectionId(heading.title, headingIndex, idCounts) };
      pending.push(line);
      continue;
    }
    if (line.trim() === '') {
      flush();
      continue;
    }
    pending.push(line);
  }
  flush();
  return blocks;
}

/**
 * The article's passages, in order: consecutive blocks grouped up to
 * `maxTokens`, broken at every heading.
 *
 * Empty for content with no text in it, which is what an article whose body
 * is a single image parses to.
 */
export function splitPassages(content: string, maxTokens: number = PASSAGE_MAX_TOKENS): Passage[] {
  const passages: Passage[] = [];
  let enclosing: PassageHeading | undefined;
  let current: { texts: string[]; tokens: number; heading?: PassageHeading; startsSection: boolean } | null = null;

  const close = (): void => {
    if (current === null) {
      return;
    }
    const text = current.texts.join('\n\n');
    passages.push({
      index: passages.length,
      ...(current.heading !== undefined ? { heading: current.heading } : {}),
      startsSection: current.startsSection,
      text,
      tokenCount: estimateTokens(text),
    });
    current = null;
  };

  for (const block of splitBlocks(content)) {
    const tokens = estimateTokens(block.text);
    if (block.heading !== undefined) {
      close();
      enclosing = block.heading;
    } else if (current !== null && current.tokens + tokens > maxTokens) {
      close();
    }
    current ??= {
      texts: [],
      tokens: 0,
      ...(enclosing !== undefined ? { heading: enclosing } : {}),
      startsSection: block.heading !== undefined,
    };
    current.texts.push(block.text);
    current.tokens += tokens;
  }
  close();
  return passages;
}

/** A passage, its score, and how many of the query's words it has. */
export interface PassageMatch {
  passage: Passage;
  score: number;
  /** Distinct query words found in the passage or its heading. */
  words: number;
}

/**
 * The query's words, as the search reads them ({@link lexicalWords}), without
 * duplicates.
 *
 * A one-character word is kept only when it is not Latin: 鎖 ("lock") is a
 * word, "a" is not. Full-width Latin, which a Chinese, Japanese or Korean
 * input method types, is folded to ASCII so that ＳＳＯ finds SSO — the
 * body is not folded, since folding 450 KB of Markdown per call would cost
 * more than the handful of full-width words in it is worth.
 */
function queryWords(query: string): string[] {
  return [...new Set(lexicalWords(foldFullWidthLatin(query)))]
    .filter(word => word.length > 1 || NON_LATIN_LETTER.test(word));
}

/** How many times `needle` occurs in `haystack`, overlaps included. */
function occurrences(haystack: string, needle: string): number {
  let count = 0;
  for (let at = haystack.indexOf(needle); at !== -1; at = haystack.indexOf(needle, at + 1)) {
    count++;
  }
  return count;
}

/**
 * The passages ranked by how well they answer `query`, best first; ties in
 * document order.
 *
 * Each word a passage has adds its weight, so a passage answering more of the
 * query outranks one repeating a single word of it. A word's weight falls
 * with the number of passages that have it (`log(1 + n/df)`), so the word
 * that distinguishes one passage from the rest of the article counts for more
 * than the product name on every page. Within a passage, repetition
 * saturates (`tf / (tf + 2)`), which keeps a long passage from winning on
 * length alone, and a word in the heading counts double, because a heading
 * names what its section is about.
 *
 * Substrings count: "profile" is found in "profiles", and a Chinese or
 * Japanese word needs no boundary to be found at all.
 */
export function rankPassages(passages: Passage[], query: string): PassageMatch[] {
  const words = queryWords(query);
  if (words.length === 0 || passages.length === 0) {
    return [];
  }

  const bodies = passages.map(passage => passage.text.toLowerCase());
  const titles = passages.map(passage => (passage.heading?.title ?? '').toLowerCase());
  const weights = words.map((word) => {
    const found = bodies.filter((body, at) => body.includes(word) || (titles[at] ?? '').includes(word)).length;
    return Math.log(1 + passages.length / Math.max(found, 1));
  });

  return passages
    .map((passage, at): PassageMatch => {
      const body = bodies[at] ?? '';
      const title = titles[at] ?? '';
      let score = 0;
      let matched = 0;
      words.forEach((word, which) => {
        const count = occurrences(body, word);
        const inHeading = title.includes(word);
        if (count === 0 && !inHeading) {
          return;
        }
        matched++;
        score += (weights[which] ?? 0) * (0.5 + count / (count + 2)) * (inHeading ? 2 : 1);
      });
      return { passage, score, words: matched };
    })
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.passage.index - b.passage.index));
}

/** What `query` picked out of an article. */
export interface PassageSelection {
  /** The passages to show, in document order. Empty when none matches. */
  chosen: Passage[];
  /** Set when the leading passage had to be cut to fit the budget. */
  cut: boolean;
  /** How many passages of the article are not shown, matching or not. */
  omitted: number;
  /**
   * Whether `budget` is what held a passage back, so that a larger
   * `maxTokens` returns more of this article.
   *
   * False when {@link MAX_PASSAGES} or the {@link MIN_SCORE_SHARE} floor is
   * the limiter, and then no budget changes the reply: the only thing that
   * returns more is `section`, or the article without `query`. What reads
   * this is the line that tells the caller what to do next
   * (`moreBlock` in article-view.ts), and advice that cannot work costs a
   * tool call for a reply identical to the one in hand.
   *
   * Conservative in one direction, which that line's wording allows for: a
   * `budget` under twice {@link PASSAGE_MAX_TOKENS} also makes the splitter's
   * passages smaller (see `formatPassages`), so a larger one can return
   * longer passages without any passage having been held back. That is not
   * counted here, so this is never true of a reply a larger budget leaves
   * unchanged.
   */
  budgetLimited: boolean;
}

/**
 * Up to `limit` of the article's passages that match `query`, within `budget`
 * tokens and in document order.
 *
 * Ranked by {@link rankPassages}, kept only while within
 * {@link MIN_SCORE_SHARE} of the best, and then filled greedily, so a smaller
 * passage further down is taken when the next-best one does not fit rather
 * than the budget going unused. When not even the best one fits, it is the
 * answer, cut to `budget` and marked: a caller asking a question of a
 * 100,000-token page with `maxTokens: 500` gets the start of the right place
 * rather than the start of the page.
 */
export function selectPassages(
  passages: Passage[],
  query: string,
  budget: number,
  limit: number = MAX_PASSAGES,
): PassageSelection {
  const ranked = rankPassages(passages, query).filter(match => match.score > 0);
  const best = ranked[0];
  if (best === undefined) {
    return { chosen: [], cut: false, omitted: passages.length, budgetLimited: false };
  }

  const relevant = ranked.filter(match => match.score >= best.score * MIN_SCORE_SHARE);
  const chosen: Passage[] = [];
  let used = 0;
  // A relevant passage passed over for lack of room while a slot was still
  // free is what makes `budget` the limiter: give the call a larger one and
  // that passage is in the reply.
  let heldBack = false;
  for (const match of relevant) {
    if (chosen.length === limit) {
      break;
    }
    if (used + match.passage.tokenCount <= budget) {
      chosen.push(match.passage);
      used += match.passage.tokenCount;
    } else {
      heldBack = true;
    }
  }

  let cut = false;
  if (chosen.length === 0) {
    const held = truncateToTokenLimit(best.passage.text, budget, []);
    chosen.push({
      ...best.passage,
      text: held.content,
      tokenCount: held.tokenInfo.tokenCount,
    });
    cut = true;
  }

  chosen.sort((a, b) => a.index - b.index);
  return {
    chosen,
    cut,
    omitted: passages.length - chosen.length,
    budgetLimited: heldBack || cut,
  };
}
