/**
 * A search that found nothing suggests only what finds something: the
 * registered tool over MCP, with the real search service and suggestions,
 * and only the clustered search stubbed.
 *
 * - With a filter the backend applies, each query suggested is searched with
 *   it, and kept only when it finds something under it. Live on 2026-12-15,
 *   `sso` with `product: "jamf-teacher"` had no results and was suggested
 *   `single sign-on`, `authentication`, `identity` and `login`; with the
 *   same product, the first three had no results, and `login` had 2.
 * - A query with a word marked `+` or `-` is told so when that word is what
 *   found nothing, and only then. Live that day, `enrollment +xyzzyq` had no
 *   results and was suggested `mdm`, while `enrollment xyzzyq` had 49.
 */

import { describe, it, expect } from 'vitest';
import {
  PRESTAGE,
  callSearch,
  searchRequests,
  searchUpstream,
} from '../../helpers/search-upstream.js';
import type { FtSearchRequest } from '../../../src/core/types.js';
import type { SearchResult } from '../../../src/core/types.js';
import { withoutMarks } from '../../../src/core/services/search-suggestion-checks.js';

/** The clustered search, finding PRESTAGE for the queries in `finds` and nothing for any other. */
function findsOnly(...finds: string[]): (request: FtSearchRequest) => typeof PRESTAGE[] {
  return request => finds.includes(request.query) ? [PRESTAGE] : [];
}

describe('a search with a product filter that found nothing', () => {
  it('suggests only the synonyms that find something with the same product', async () => {
    const queries: FtSearchRequest[] = [];
    const { ctx } = searchUpstream({
      clusteredSearch: request => { queries.push(request); return findsOnly('login')(request); },
    });

    const reply = await callSearch(ctx, { query: 'sso', product: 'jamf-pro' });

    expect(reply.isError, reply.text).not.toBe(true);
    expect(reply.structuredContent?.suggestions).toEqual(['login']);
    expect(reply.text).toContain('**Alternative keywords**: `login`\n');
    expect(reply.text).not.toContain('single sign-on');
    // Each synonym searched once, with the product filter the search had.
    expect(queries.map(request => request.query).sort())
      .toEqual(['authentication', 'identity', 'login', 'single sign-on', 'sso']);
    expect(new Set(queries.map(request => JSON.stringify(request.filters))).size).toBe(1);
  });

  it('suggests nothing when no synonym finds anything with it', async () => {
    const { ctx } = searchUpstream();

    const reply = await callSearch(ctx, { query: 'sso', product: 'jamf-pro', responseFormat: 'json' });

    expect(JSON.parse(reply.text)).toMatchObject({ total: 0, suggestions: [] });
    expect(reply.structuredContent?.suggestions).toEqual([]);
  });

  it('answers the search a suggestion makes from the cache the check filled', async () => {
    const { ctx, requests } = searchUpstream({ clusteredSearch: findsOnly('login') });

    await callSearch(ctx, { query: 'sso', product: 'jamf-pro' });
    const before = searchRequests(requests).length;
    const reply = await callSearch(ctx, { query: 'login', product: 'jamf-pro' });

    expect(reply.structuredContent?.totalResults).toBe(1);
    expect(searchRequests(requests)).toHaveLength(before);
  });

  it('checks with a version filter too', async () => {
    const { ctx } = searchUpstream({ clusteredSearch: findsOnly('login') });

    const reply = await callSearch(ctx, { query: 'sso', version: '11.5.0' });

    expect(reply.structuredContent?.suggestions).toEqual(['login']);
  });
});

describe('a filter the check holds a suggestion to', () => {
  it('is the product, which a suggestion found only outside of does not find', async () => {
    // PRESTAGE is Jamf Pro's, and the stub answers whatever the filters: the
    // local product filter is what finds no Jamf Protect page.
    const { ctx } = searchUpstream({ clusteredSearch: findsOnly('login') });

    const reply = await callSearch(ctx, { query: 'sso', product: 'jamf-protect' });

    expect(reply.structuredContent?.suggestions).toEqual([]);
  });

  it('is not a topic Fluid Topics\' results are without, which is set aside as it is with no product', async () => {
    const { ctx } = searchUpstream({ clusteredSearch: findsOnly('login') });

    const reply = await callSearch(ctx, { query: 'sso', product: 'jamf-pro', topic: 'printers' });

    expect(reply.structuredContent?.suggestions).toEqual(['login']);
  });

  it('is not a document type Fluid Topics\' results are without', async () => {
    const { ctx } = searchUpstream({ clusteredSearch: findsOnly('login') });

    const reply = await callSearch(ctx, { query: 'sso', product: 'jamf-pro', docType: 'release-notes' });

    expect(reply.structuredContent?.suggestions).toEqual(['login']);
  });

  it('is not a product the search could not filter by, as no search made with it can', async () => {
    // Jamf classifies nothing as Jamf Routines, and the maps list has no map
    // of its publication: the search went out unlimited by the product.
    const { ctx, requests } = searchUpstream({ clusteredSearch: findsOnly('login'), maps: [] });

    const reply = await callSearch(ctx, { query: 'sso', product: 'jamf-routines' });

    expect(reply.text).toContain('The product filter "jamf-routines" was not applied');
    expect(reply.structuredContent?.suggestions).toEqual(['single sign-on', 'authentication', 'identity', 'login']);
    // Nothing checked: the search had no filter that held.
    expect(searchRequests(requests)).toHaveLength(1);
  });

  it('is the version, where a product could not be filtered by', async () => {
    const { ctx } = searchUpstream({ clusteredSearch: findsOnly('login'), maps: [] });

    const reply = await callSearch(ctx, { query: 'sso', product: 'jamf-routines', version: '11.5.0' });

    expect(reply.structuredContent?.suggestions).toEqual(['login']);
  });
});

describe('a search Fluid Topics ran with no filter it applies', () => {
  it('suggests what it did, and searches nothing more', async () => {
    const { ctx, requests } = searchUpstream();

    const reply = await callSearch(ctx, { query: 'sso' });
    // A topic is not sent to Fluid Topics (see generateSearchSuggestions).
    const withTopic = await callSearch(ctx, { query: 'sso', topic: 'sso' });

    expect(reply.structuredContent?.suggestions).toEqual(['single sign-on', 'authentication', 'identity', 'login']);
    expect(withTopic.structuredContent?.suggestions).toEqual(reply.structuredContent?.suggestions);
    // One request, which the search with the topic is answered from.
    expect(searchRequests(requests)).toHaveLength(1);
  });
});

describe('a search a SearchProvider answered', () => {
  it('checks a topic filter, which it may apply itself', async () => {
    // Of topic sso by its title, so the topic filter keeps it.
    const login: SearchResult = {
      title: 'Login with SSO', url: 'https://learn.jamf.com/r/en-US/x/Login', snippet: 'Login.', product: 'Jamf Pro',
    };
    const { ctx, providerCalls } = searchUpstream({ provider: [] });
    const search = ctx.searchProvider?.search;
    if (search === undefined) { throw new Error('no provider'); }
    ctx.searchProvider = { search: async params => params.query === 'login' ? [login] : await search(params) };

    const reply = await callSearch(ctx, { query: 'sso', topic: 'sso' });

    expect(reply.structuredContent?.suggestions).toEqual(['login']);
    // The search, and the three synonyms that found nothing.
    expect(providerCalls()).toBe(4);
  });
});

describe('a query with a word marked + or -', () => {
  it('is told that the marked word found nothing, and the query without the mark', async () => {
    const { ctx } = searchUpstream({ clusteredSearch: findsOnly('enrollment xyzzyq') });

    const reply = await callSearch(ctx, { query: 'enrollment +xyzzyq' });
    const json = await callSearch(ctx, { query: 'enrollment +xyzzyq', responseFormat: 'json' });

    expect(reply.text).toContain(
      'No page has every word marked `+` and none marked `-`. **Without those marks**: `enrollment xyzzyq` finds results',
    );
    expect(reply.structuredContent?.suggestions).toEqual(['enrollment xyzzyq', 'mdm']);
    expect((JSON.parse(json.text) as { suggestions: string[] }).suggestions).toEqual(['enrollment xyzzyq', 'mdm']);
  });

  it('is suggested the query without a word marked -', async () => {
    const { ctx } = searchUpstream({ clusteredSearch: findsOnly('certificate') });

    const reply = await callSearch(ctx, { query: 'certificate -certificate' });

    expect(reply.structuredContent?.suggestions).toEqual(expect.arrayContaining(['certificate']));
    expect(reply.text).toContain('**Without those marks**: `certificate` finds results');
  });

  it('is told nothing of the marks when the query without them finds nothing either', async () => {
    const { ctx, requests } = searchUpstream();

    const reply = await callSearch(ctx, { query: 'xyzzyq +qwvzx' });

    expect(reply.text).not.toContain('Without those marks');
    expect(reply.structuredContent?.suggestions).toEqual([]);
    // The search, and the one without its marks.
    expect(searchRequests(requests)).toHaveLength(2);
  });

  it('with a product filter, is checked with it', async () => {
    const queries: FtSearchRequest[] = [];
    const { ctx } = searchUpstream({
      clusteredSearch: request => { queries.push(request); return []; },
    });

    const reply = await callSearch(ctx, { query: 'enrollment +xyzzyq', product: 'jamf-pro' });

    expect(reply.text).not.toContain('Without those marks');
    expect(queries.find(request => request.query === 'enrollment xyzzyq')?.filters)
      .toEqual(queries[0]?.filters);
  });

  it('is not told so by a SearchProvider, whose syntax is its own', async () => {
    const { ctx, providerCalls } = searchUpstream({ provider: [] });

    const reply = await callSearch(ctx, { query: 'enrollment +xyzzyq' });

    expect(reply.text).not.toContain('Without those marks');
    expect(providerCalls()).toBe(1);
  });
});

describe('withoutMarks', () => {
  it.each([
    ['enrollment +xyzzyq', 'enrollment xyzzyq'],
    ['+enrollment ++profile', 'enrollment profile'],
    ['certificate -push renewal', 'certificate renewal'],
    ['wi-fi -xyzzyq +qqqzzz', 'wi-fi qqqzzz'],
  ])('reads %j as %j', (query, unmarked) => {
    expect(withoutMarks(query)).toBe(unmarked);
  });

  it.each(['wi-fi', 'certificate - push', 'Self Service+', 'a + b', '-push -pull', 'macOS\u300015', 'créer  un'])(
    'has nothing to say of %j', query => {
      expect(withoutMarks(query)).toBeUndefined();
    },
  );
});
