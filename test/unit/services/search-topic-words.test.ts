/**
 * A search result's topics are read from its title and excerpt by the topic
 * keywords (`JAMF_TOPICS`), each matched as a word, not as any run of
 * letters.
 *
 * Until 2026-12-15 a keyword matched inside any longer word. Over the live
 * results of 15 searches in en-US that day, the matches that were only that
 * were led by `ea` (extension attributes) in "each", `dep` (enrollment) in
 * "deployment", `port` (network) in "supporting", `app` (apps) in "Apple",
 * `log` (history) in "catalog", `print` (printers) in "Blueprints", `ade`
 * (enrollment) in "downloaded", `sso` in "associated", `class` (education)
 * in "classic" and `event` (webhooks) in "prevents". The texts below are
 * titles and excerpts of those results.
 */

import { describe, it, expect, vi } from 'vitest';
import { matchTopics, searchDocumentation } from '../../../src/core/services/search-service.js';
import { makeFtSearchResponse } from '../../helpers/fixtures.js';
import { createMockContext } from '../../helpers/mock-context.js';
import type { HttpClient } from '../../../src/core/http-client.js';
import type { ServerContext } from '../../../src/core/types/context.js';
import type { CacheKey } from '../../../src/core/services/cache-key.js';

describe('a topic keyword inside a longer word', () => {
  it.each([
    ['apps', 'Integrating with Apple Business Manager', 'Use Apple Push Notification service with your Apple Account.'],
    ['extension-attributes', 'Jamf Pro Release Notes', 'Create a search for each computer.'],
    ['enrollment', 'Mac App Deployment Methods', 'Downloaded packages are upgraded.'],
    ['network', 'Supported Browsers', 'Supporting computers in a report.'],
    ['history', 'Jamf App Catalog', 'Browse the catalog.'],
    ['printers', 'Blueprints Components Reference', 'Blueprints configure devices.'],
    ['sso', 'Device Name Associated with a User', 'The name associated with the device.'],
    ['education', 'Classic API Privileges', 'The Classic API.'],
    ['webhooks', 'Restricted Software', 'Prevents you from opening an app.'],
    ['mobile-management', 'Deployment Scenarios', 'In these scenarios: you choose.'],
  ])('does not file a result under %s', (topic, title, snippet) => {
    expect(matchTopics(title, snippet)).not.toContain(topic);
  });
});

describe('a topic keyword as a word', () => {
  it.each([
    ['apps', 'Managing Apps', ''],
    ['apps', 'App Installers', ''],
    ['enrollment', 'Computer PreStage Enrollments', ''],
    ['enrollment', 'Re-enrolling a device', ''],
    ['enrollment', 'Automated Device Enrollment', 'Use ADE to enroll devices.'],
    ['extension-attributes', 'Computer Extension Attributes', ''],
    ['network', 'Proxies', ''],
    ['history', 'Server Logs', ''],
    ['printers', 'Managing Printers', ''],
    ['scripts', 'Scripting Basics', ''],
    ['computer-management', 'Unmanaged Computers', ''],
    ['policies', 'Policy Management', ''],
    ['self-service', 'Self Service+ Settings', ''],
    // A Chinese or Japanese character is not a Latin letter: 使用LAPS in
    // zh-TW has the keyword `api` in its excerpt.
    ['api', '使用LAPS', '使用Jamf Pro API的端點'],
    ['sso', 'シングルサインオン(SSO)の設定', ''],
  ])('files a result under %s', (topic, title, snippet) => {
    expect(matchTopics(title, snippet)).toContain(topic);
  });
});

describe('a topic filter', () => {
  const response = makeFtSearchResponse([
    { title: 'Integrating with Apple Business Manager', mapId: 'jamf-pro-documentation', snippet: 'Connect Apple Business Manager to Jamf Pro and sync your Apple devices.' },
    { title: 'Managed Apps', mapId: 'jamf-pro-documentation', snippet: 'Distribute managed apps to computers and mobile devices with Jamf Pro.' },
  ]);

  function upstream(): { ctx: ServerContext; searches: () => number } {
    let searches = 0;
    const http: HttpClient = {
      getJson: async <T>() => await Promise.resolve([] as T),
      getText: async () => await Promise.resolve(''),
      postJson: async <T>() => {
        searches += 1;
        return await Promise.resolve(response as T);
      },
    };
    return { ctx: createMockContext({ http }), searches: () => searches };
  }

  it('keeps a result about apps, and not one about Apple Business Manager', async () => {
    const { ctx } = upstream();

    const found = await searchDocumentation(ctx, { query: 'apple', topic: 'apps' });

    expect(found.results.map(result => result.title)).toEqual(['Managed Apps']);
    expect(found.filterRelaxation).toBeUndefined();
  });

  it('does not read the topics a build before 2026-12-15 cached', async () => {
    // Under its key, every result filed under apps, as `app` in "Apple" did.
    const { ctx, searches } = upstream();
    await searchDocumentation(ctx, { query: 'apple' });
    const [[key, cached]] = vi.mocked(ctx.cache.set).mock.calls;
    expect(key).toMatch(/^ft-search-v4:/);
    await ctx.cache.clear();
    await ctx.cache.set(
      key.replace(/^ft-search-v4:/, 'ft-search-v3:') as CacheKey,
      (cached as object[]).map(entry => ({ ...entry, matchedTopics: ['apps'] })),
    );

    const found = await searchDocumentation(ctx, { query: 'apple', topic: 'apps' });

    expect(searches()).toBe(2);
    expect(found.results.map(result => result.title)).toEqual(['Managed Apps']);
  });
});
