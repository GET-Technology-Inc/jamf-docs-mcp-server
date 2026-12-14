/**
 * jamf_docs_batch_get_articles tool
 * Retrieve multiple Jamf documentation articles in a single request.
 */

import type { McpServer } from '@modelcontextprotocol/server';
import type { ServerContext } from '../types/context.js';
import { GetBatchArticlesInputSchema } from '../schemas/index.js';
import { BatchArticlesOutputSchema } from '../schemas/output.js';
import { reportProgress } from '../utils/progress.js';
import { ResponseFormat, OutputMode, TOKEN_CONFIG, type LocaleId } from '../constants.js';
import type { ToolResult, TokenInfo, FetchArticleResult, FetchArticleOptions } from '../types.js';
import { failureReason } from '../services/failure-reason.js';
import { isAllowedHostname, ALLOWED_HOSTNAME_LIST, ALLOWED_HOSTNAME_MESSAGE } from '../utils/url.js';
import { resolveAndFetchArticle } from '../services/article-service.js';
import {
  buildArticleContentView,
  formatArticleCompact,
  formatArticleFull,
} from '../utils/format-article.js';

// ============================================================================
// Types
// ============================================================================

interface FetchSuccess {
  status: 'success';
  url: string;
  article: FetchArticleResult;
}

interface FetchError {
  status: 'error';
  url: string;
  error: string;
}

type FetchResult = FetchSuccess | FetchError;

interface BatchSummary {
  total: number;
  succeeded: number;
  failed: number;
}

import { limitConcurrency } from '../utils/concurrency.js';

// ============================================================================
// Token budget
// ============================================================================

/**
 * Distribute token budget evenly across articles.
 * Each article gets at least MIN_TOKENS.
 */
export function distributeTokenBudget(totalTokens: number, count: number): number {
  const perArticle = Math.floor(totalTokens / count);
  return Math.max(perArticle, TOKEN_CONFIG.MIN_TOKENS);
}

// ============================================================================
// Formatting helpers
// ============================================================================

function formatBatchAsMarkdown(results: FetchResult[], compact: boolean, maxTokens: number): string {
  const parts: string[] = [];

  for (const result of results) {
    if (result.status === 'success') {
      const { article } = result;
      parts.push(
        compact
          ? formatArticleCompact(article, maxTokens)
          : formatArticleFull(article, { briefFooter: true })
      );
    } else {
      parts.push(`# Error\n\n**URL**: ${result.url}\n**Error**: ${result.error}\n`);
    }
  }

  return parts.join('\n\n---\n\n');
}

/**
 * A result's `contentLocale`, where the article says which language it is
 * in: omitted rather than emitted as `undefined`, as get-article does.
 */
function servedIn(article: FetchArticleResult): { contentLocale?: string } {
  return article.contentLocale !== undefined ? { contentLocale: article.contentLocale } : {};
}

// ============================================================================
// Tool registration
// ============================================================================

const TOOL_NAME = 'jamf_docs_batch_get_articles';

/**
 * What `tools/list` tells a client about this tool. The eval dev split had
 * agents reaching for it over `jamf_docs_get_article` 23 times to 15, single
 * articles included, so the second paragraph says what it is for and what it
 * is not; `BatchArticlesOutputSchema` publishes the reply and README.md
 * explains it.
 *
 * The schema checks only that each url is a URL
 * of at most CONTENT_LIMITS.MAX_URL_LENGTH characters (since 2026-09-28); the
 * host check runs per article, so a URL on another host, or an http:// one,
 * comes back as that article's error ("URL must be from …") and the rest of
 * the batch still runs. Until 2026-09-28 a result did not carry
 * `contentLocale`, which `jamf_docs_get_article` does, so which language a
 * result was served in could be read only from the note in its content.
 */
const TOOL_DESCRIPTION = `Retrieve up to ten Jamf documentation articles in one request, fetched in parallel.

Use this when two or more URLs are already in hand and all of them are wanted, to compare pages or gather a set. For a single article use jamf_docs_get_article, which is also the only tool that takes a mapId + contentId pair; this one takes URLs on ${ALLOWED_HOSTNAME_LIST}.

maxTokens is the budget for the whole call, split evenly across the URLs, so raise it as the list grows. Each article succeeds or fails on its own: a failure is reported against its URL and the rest of the batch still runs.`;

export function registerBatchGetArticlesTool(server: McpServer, ctx: ServerContext): void {
  server.registerTool(
    TOOL_NAME,
    {
      title: 'Batch Get Jamf Documentation Articles',
      description: TOOL_DESCRIPTION,
      inputSchema: GetBatchArticlesInputSchema,
      outputSchema: BatchArticlesOutputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true
      }
    },
    async (args, extra): Promise<ToolResult> => {
      const parseResult = GetBatchArticlesInputSchema.safeParse(args);
      if (!parseResult.success) {
        return {
          isError: true,
          content: [{ type: 'text', text: `Invalid input: ${parseResult.error.message}` }]
        };
      }
      const params = parseResult.data;

      const totalMaxTokens = params.maxTokens ?? TOKEN_CONFIG.DEFAULT_MAX_TOKENS;
      const perArticleTokens = distributeTokenBudget(totalMaxTokens, params.urls.length);
      const compact = params.outputMode === OutputMode.COMPACT;

      await reportProgress(extra, { progress: 0, total: params.urls.length, message: 'Starting batch fetch...' });

      let completedCount = 0;

      const locale = params.language as LocaleId | undefined;

      // Build fetch tasks — each task catches its own errors
      const tasks = params.urls.map((url) => {
        return async (): Promise<FetchResult> => {
          if (!isAllowedHostname(url)) {
            completedCount++;
            await reportProgress(extra, { progress: completedCount, total: params.urls.length, message: `Fetched ${String(completedCount)}/${String(params.urls.length)} articles...` });
            return { status: 'error', url, error: ALLOWED_HOSTNAME_MESSAGE };
          }
          try {
            const options: FetchArticleOptions = {
              maxTokens: perArticleTokens,
              locale,
            };

            const article = await resolveAndFetchArticle(
              ctx, { url }, options
            );

            completedCount++;
            await reportProgress(extra, { progress: completedCount, total: params.urls.length, message: `Fetched ${String(completedCount)}/${String(params.urls.length)} articles...` });

            return { status: 'success', url: article.url, article };
          } catch (error) {
            completedCount++;
            await reportProgress(extra, { progress: completedCount, total: params.urls.length, message: `Fetched ${String(completedCount)}/${String(params.urls.length)} articles...` });

            return { status: 'error', url, error: failureReason(error) };
          }
        };
      });

      // Execute with concurrency control
      const results = await limitConcurrency(tasks, params.concurrency);

      // Build summary
      const succeeded = results.filter((r) => r.status === 'success').length;
      const failed = results.length - succeeded;
      const summary: BatchSummary = {
        total: results.length,
        succeeded,
        failed
      };

      // Calculate overall token info — over what each article's view actually
      // carries, so a compact batch does not bill for bodies it never sent.
      let totalTokenCount = 0;
      let anyTruncated = false;
      for (const r of results) {
        if (r.status === 'success') {
          const view = buildArticleContentView(r.article, compact);
          totalTokenCount += view.tokenCount;
          if (view.truncated) {
            anyTruncated = true;
          }
        }
      }
      const overallTokenInfo: TokenInfo = {
        tokenCount: totalTokenCount,
        truncated: anyTruncated,
        maxTokens: totalMaxTokens
      };

      // Build structuredContent for MCP outputSchema. It honours `outputMode`
      // like the markdown does: previously only the markdown shrank, so a
      // compact batch handed programmatic callers every full body anyway.
      const structuredContent = {
        results: results.map((r) => {
          if (r.status === 'success') {
            const view = buildArticleContentView(r.article, compact);
            return {
              url: r.url,
              status: 'success' as const,
              title: r.article.title,
              ...servedIn(r.article),
              content: view.content,
              tokenCount: view.tokenCount,
              truncated: view.truncated
            };
          }
          return {
            url: r.url,
            status: 'error' as const,
            error: r.error
          };
        }),
        summary
      };

      // All failed → isError
      const isError = succeeded === 0;

      if (params.responseFormat === ResponseFormat.JSON) {
        const jsonResponse = {
          results: results.map((r) => {
            if (r.status === 'success') {
              const view = buildArticleContentView(r.article, compact);
              return {
                url: r.url,
                status: 'success',
                title: r.article.title,
                ...servedIn(r.article),
                content: view.content,
                tokenInfo: {
                  ...r.article.tokenInfo,
                  tokenCount: view.tokenCount,
                  truncated: view.truncated,
                }
              };
            }
            return { url: r.url, status: 'error', error: r.error };
          }),
          summary,
          tokenInfo: overallTokenInfo
        };
        return {
          isError,
          content: [{ type: 'text', text: JSON.stringify(jsonResponse, null, 2) }],
          structuredContent
        };
      }

      // Markdown format
      let markdown = formatBatchAsMarkdown(results, compact, totalMaxTokens);

      // Append summary footer
      markdown += `\n\n---\n\n**Batch Summary**: ${String(succeeded)}/${String(results.length)} articles retrieved`;
      if (failed > 0) {
        markdown += ` (${String(failed)} failed)`;
      }
      markdown += ` | ${overallTokenInfo.tokenCount.toLocaleString()} tokens`;
      if (overallTokenInfo.truncated) {
        markdown += ' *(some articles truncated)*';
      }
      markdown += '\n';

      return {
        isError,
        content: [{ type: 'text', text: markdown }],
        structuredContent
      };
    }
  );
}
