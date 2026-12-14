/**
 * Guard: every commit type .releaserc.json gives a section lands under that
 * section in the release notes, and every type it hides stays out of them.
 *
 * This is the one release failure that publishes rather than failing CI. The
 * notes are written by @semantic-release/release-notes-generator, which loads
 * the `conventionalcommits` preset from its OWN node_modules before the one
 * this package depends on (lib/load-changelog-config.js:
 * `importFrom.silent(__dirname, presetPackage) || importFrom(cwd, ...)`), and
 * the two preset majors read a different key:
 *
 *   - conventional-changelog-conventionalcommits 9.x hides a type whose entry
 *     carries `hidden: true`.
 *   - 10.x renamed it. Its writer filters with `isTypeEffect(entry, 'hidden')`
 *     over `effect: 'bump' | 'hidden'`, and `(type.effect || 'bump')` makes a
 *     type with no `effect` visible. A `hidden: true` entry is simply ignored,
 *     and because those entries carry no `section` either, their commits land
 *     in an unlabelled block above Features.
 *
 * So a bump to semantic-release, or to any of its plugins, can swap the
 * mechanism out from under this repo's `presetConfig` without touching a line
 * of it. #230 did it the loud way: preset 10 under a writer-8 generator failed
 * the release with `Missing helper`. semantic-release 26 did it the quiet
 * way: its @semantic-release/release-notes-generator 15 depends on preset ^10,
 * so under #423's bump `hidden: true` was read by nobody and 24 chore, ci and
 * test commits, release commits included, would have leaked into the notes of
 * the next release. On #423's CI (2026-12-07) the four keep-out checks below
 * and the never-above-the-first-heading one failed, and no other check on the
 * bump did. .releaserc.json has said `effect: "hidden"` since the move to 26.
 *
 * This asks the installed generator what it does with this repo's own
 * configuration, so it fails whichever way the mechanism moves. .releaserc.json
 * is the spec: a type with a `section` is meant to show under it, a type
 * without one is meant to be hidden.
 */

import { describe, it, expect, beforeAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.resolve(__dirname, '../..');

interface TypeEntry {
  type: string;
  section?: string;
  hidden?: boolean;
  effect?: string;
}

interface NotesPluginConfig {
  preset?: string;
  presetConfig?: { types?: TypeEntry[] };
}

const releaserc = JSON.parse(
  fs.readFileSync(path.join(ROOT, '.releaserc.json'), 'utf8'),
) as { plugins: (string | [string, Record<string, unknown>])[] };

const notesConfig = releaserc.plugins
  .filter((plugin): plugin is [string, Record<string, unknown>] => Array.isArray(plugin))
  .find(([name]) => name === '@semantic-release/release-notes-generator')?.[1] as
  | NotesPluginConfig
  | undefined;

const types = notesConfig?.presetConfig?.types ?? [];
const shown = types.filter(entry => entry.section !== undefined);
const hidden = types.filter(entry => entry.section === undefined);

/**
 * One commit per configured type, shaped as semantic-release shapes them:
 * @semantic-release/core/lib/git.js reads `%H`, `%B`, `%d` and `%ci` on top of
 * git-log-parser's own fields, and generateNotes parses `message` itself.
 */
const commitFor = (entry: TypeEntry, index: number): Record<string, unknown> => {
  const hash = String(index + 1).padStart(2, '0').repeat(20);
  const subject = `${entry.type}(guard): subject of the ${entry.type} commit`;
  return {
    commit: { long: hash, short: hash.slice(0, 7) },
    tree: { long: hash, short: hash.slice(0, 7) },
    author: { name: 'A', email: 'a@example.com', date: '2026-11-10T10:06:56.000Z' },
    committer: { name: 'A', email: 'a@example.com', date: '2026-11-10T10:06:56.000Z' },
    subject,
    body: '',
    hash,
    committerDate: new Date('2026-11-10T10:06:56.000Z'),
    message: subject,
    gitTags: '',
  };
};

let notes = '';

beforeAll(async () => {
  const { generateNotes } = await import('@semantic-release/release-notes-generator');
  notes = await generateNotes(notesConfig, {
    cwd: ROOT,
    commits: types.map(commitFor),
    lastRelease: { gitTag: 'v1.0.0', version: '1.0.0' },
    nextRelease: { gitTag: 'v1.1.0', version: '1.1.0' },
    options: { repositoryUrl: 'https://github.com/GET-Technology-Inc/jamf-docs-mcp-server' },
  });
});

describe('the release notes of the installed generator', () => {
  it('has types to check, both shown and hidden', () => {
    expect(shown.length).toBeGreaterThan(0);
    expect(hidden.map(entry => entry.type).sort()).toEqual(['chore', 'ci', 'docs', 'test']);
  });

  it.each(shown.map(entry => [entry.type, entry.section!] as const))(
    'puts a %s commit under "%s"',
    (type, section) => {
      const heading = notes.indexOf(`### ${section}`);
      expect(heading, `no "### ${section}" heading in:\n${notes}`).toBeGreaterThan(-1);
      const next = notes.indexOf('\n### ', heading + 1);
      const body = notes.slice(heading, next === -1 ? undefined : next);
      expect(body).toContain(`subject of the ${type} commit`);
    },
  );

  it.each(hidden.map(entry => [entry.type] as const))('keeps a %s commit out', type => {
    expect(notes, `a ${type} commit reached the notes:\n${notes}`).not.toContain(
      `subject of the ${type} commit`,
    );
  });

  it('starts every entry under a section, never above the first heading', () => {
    const firstHeading = notes.indexOf('### ');
    expect(firstHeading).toBeGreaterThan(-1);
    expect(notes.slice(0, firstHeading)).not.toMatch(/^\* /m);
  });
});
