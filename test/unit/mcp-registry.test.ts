/**
 * Guard: server.json, the entry this package publishes to the official MCP
 * Registry (registry.modelcontextprotocol.io), says the same things as
 * package.json.
 *
 * The registry stores a copy of server.json and serves it to every client
 * that lists servers, so each field in it is a second place a fact about this
 * package is written down. Every way the two can disagree is quiet, and most
 * of them are only visible to someone installing from the registry rather
 * than from npm:
 *
 * - The registry proves you own the npm package by fetching it and comparing
 *   its `mcpName` with the server name in server.json. They must match
 *   exactly, or `mcp-publisher publish` fails with a permission error at
 *   release time, long after the change that broke it merged.
 * - A server name outside `io.github.<owner>/*`, with `<owner>` spelled as
 *   GitHub spells it, cannot be published at all. The registry mints publish
 *   permission for `io.github.<repository_owner>/*` from the Actions OIDC
 *   token's `repository_owner` claim and matches it against the name with a
 *   case-sensitive prefix test (internal/auth/jwt.go, isResourceMatch), so
 *   `io.github.get-technology-inc/...` is a different namespace from this
 *   organisation's and is refused.
 * - A stale `version`, in either place it appears, publishes a registry entry
 *   pointing at a version of the package that is not the one released, or at
 *   one npm does not have yet. release.yml rewrites both from package.json
 *   during the release; the cases below hold that wiring in place.
 * - An environment variable listed here but not in the READMEs, or vice
 *   versa, means the registry and the docs tell a client different things
 *   about how to configure the server. env-vars-documented.test.ts connects
 *   the READMEs to src/; this connects server.json to both.
 *
 * What this cannot check offline is server.json against the registry's own
 * JSON Schema, which lives at the `$schema` URL. `mcp-publisher publish`
 * validates it there, at release time. So the cases below check by hand the
 * constraints that schema imposes and that this file could otherwise drift
 * past: the name pattern, the 100-character cap on `description`, and the
 * required fields of a stdio npm package entry.
 */

import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as yaml from 'js-yaml';
import { ENV_DOCS, documentedEnvVars } from '../helpers/documented-env-vars.js';

const ROOT = path.resolve(__dirname, '../..');

const read = (file: string): string => fs.readFileSync(path.join(ROOT, file), 'utf8');

interface EnvironmentVariable { name?: string; description?: string; format?: string }
interface Package {
  registryType?: string;
  identifier?: string;
  version?: string;
  transport?: { type?: string };
  environmentVariables?: EnvironmentVariable[];
}
interface ServerJson {
  $schema?: string;
  name?: string;
  title?: string;
  description?: string;
  version?: string;
  websiteUrl?: string;
  repository?: { url?: string; source?: string; id?: string };
  packages?: Package[];
  remotes?: unknown[];
}
interface PackageJson {
  name: string;
  version: string;
  mcpName?: string;
  description: string;
  homepage: string;
  repository: { url: string };
}

const server = JSON.parse(read('server.json')) as ServerJson;
const pkg = JSON.parse(read('package.json')) as PackageJson;

/** The one package entry, which every case below is about. */
function npmPackage(): Package {
  const packages = server.packages ?? [];
  expect(packages, 'server.json must describe the published npm package').toHaveLength(1);
  return packages[0];
}

/** `owner` and `repo` from package.json's `repository.url`. */
function repositorySlug(): { owner: string; repo: string } {
  const match = /^git\+https:\/\/github\.com\/([^/]+)\/(.+?)\.git$/.exec(pkg.repository.url);
  if (match === null) { throw new Error(`cannot read an owner and a repo from ${pkg.repository.url}`); }
  return { owner: match[1], repo: match[2] };
}

describe('server.json identifies this package', () => {
  it('is named io.github.<owner>/<repo>, spelled as GitHub spells it', () => {
    const { owner, repo } = repositorySlug();
    expect(
      server.name,
      'The registry grants publish permission for io.github.<repository_owner>/* and matches it '
      + 'case-sensitively, so the owner must be spelled exactly as GitHub does.',
    ).toBe(`io.github.${owner}/${repo}`);
  });

  it('has a name the registry schema accepts', () => {
    // Exactly one slash, and only the characters the schema's pattern allows.
    expect(server.name).toMatch(/^[a-zA-Z0-9.-]+\/[a-zA-Z0-9._-]+$/);
    expect((server.name ?? '').length).toBeGreaterThanOrEqual(3);
    expect((server.name ?? '').length).toBeLessThanOrEqual(200);
  });

  it('is the name package.json claims as its mcpName', () => {
    expect(
      pkg.mcpName,
      'The registry fetches this package from npm and refuses to publish unless its mcpName is '
      + 'the server name. Without the field it cannot prove the npm package is yours at all.',
    ).toBe(server.name);
  });

  it('points at the npm package this repository publishes', () => {
    const entry = npmPackage();
    expect(entry.registryType).toBe('npm');
    expect(entry.identifier).toBe(pkg.name);
    expect(entry.transport).toEqual({ type: 'stdio' });
  });

  it('repeats package.json\'s description, within the registry\'s 100-character cap', () => {
    expect(server.description).toBe(pkg.description);
    expect((server.description ?? '').length).toBeLessThanOrEqual(100);
  });

  it('links to the same repository and homepage as package.json', () => {
    const { owner, repo } = repositorySlug();
    expect(server.repository?.url).toBe(`https://github.com/${owner}/${repo}`);
    expect(server.repository?.source).toBe('github');
    // GitHub's numeric repository id. It changes if the repository is deleted
    // and recreated, which is how a registry spots a resurrection attack.
    expect(server.repository?.id).toMatch(/^[0-9]+$/);
    expect(server.websiteUrl).toBe(pkg.homepage);
  });

  it('declares no remote, because this server has no hosted endpoint', () => {
    // A `remotes` entry tells clients to connect to a URL instead of
    // installing the package. The HTTP transport is something an operator
    // runs themselves; the READMEs document no public URL to publish.
    expect(server.remotes).toBeUndefined();
  });

  it('is validated against a pinned registry schema', () => {
    expect(server.$schema).toMatch(
      /^https:\/\/static\.modelcontextprotocol\.io\/schemas\/\d{4}-\d{2}-\d{2}\/server\.schema\.json$/,
    );
  });
});

describe('server.json carries the released version', () => {
  it('both versions are package.json\'s', () => {
    expect(server.version).toBe(pkg.version);
    expect(npmPackage().version).toBe(pkg.version);
  });

  it('neither is a range, which the registry rejects', () => {
    for (const version of [server.version, npmPackage().version]) {
      expect(version).toMatch(/^\d+\.\d+\.\d+(?:[-+].+)?$/);
    }
  });
});

// ─── The release keeps the two versions in step ─────────────────
//
// semantic-release bumps package.json during `prepare` and commits it; left
// alone, server.json would keep the version of the release before it, and
// every release after this one would publish a registry entry pointing at a
// version of the npm package that is not the one it just released. So
// .releaserc.json rewrites server.json in the same `prepare`, between the
// npm plugin that computes the version and the git plugin that commits it,
// and the git plugin carries server.json in the release commit.
//
// The case below runs the configured command rather than restating what it
// should do: the command is a line of shell in a JSON file, which nothing
// else executes until a release depends on it.

interface Plugin { name: string; config: Record<string, unknown> }

const plugins: Plugin[] = (
  JSON.parse(read('.releaserc.json')) as { plugins: (string | [string, Record<string, unknown>])[] }
).plugins.map(entry => (
  Array.isArray(entry) ? { name: entry[0], config: entry[1] } : { name: entry, config: {} }
));

function plugin(name: string): Plugin {
  const found = plugins.find(entry => entry.name === name);
  if (found === undefined) { throw new Error(`.releaserc.json does not use ${name}`); }
  return found;
}

const indexOfPlugin = (name: string): number => plugins.indexOf(plugin(name));

const hasJq = spawnSync('jq', ['--version']).status === 0;

describe('the release rewrites server.json\'s version', () => {
  it('between the plugin that bumps package.json and the one that commits it', () => {
    expect(indexOfPlugin('@semantic-release/npm')).toBeLessThan(indexOfPlugin('@semantic-release/exec'));
    expect(indexOfPlugin('@semantic-release/exec')).toBeLessThan(indexOfPlugin('@semantic-release/git'));
  });

  it('and commits it with package.json', () => {
    expect(
      plugin('@semantic-release/git').config.assets,
      'Without server.json in the release commit, the rewrite is thrown away and main is left '
      + 'with a server.json a version behind package.json.',
    ).toContain('server.json');
  });

  it.runIf(hasJq || process.env.CI === 'true')('rewrites both versions, and nothing else', () => {
    const command = plugin('@semantic-release/exec').config.prepareCmd;
    expect(typeof command).toBe('string');

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-registry-'));
    try {
      const file = path.join(dir, 'server.json');
      fs.copyFileSync(path.join(ROOT, 'server.json'), file);
      // What semantic-release renders for the next release's version.
      const rendered = (command as string).replace('${nextRelease.version}', '9.8.7');
      const result = spawnSync('bash', ['-c', rendered], { cwd: dir, encoding: 'utf8' });
      expect(result.stderr).toBe('');
      expect(result.status).toBe(0);

      // Everything but the two versions survives the rewrite, the key order
      // included: a client reads the rest of this file from the registry.
      const expected = structuredClone(server);
      expected.version = '9.8.7';
      for (const entry of expected.packages ?? []) { entry.version = '9.8.7'; }

      const bumped = JSON.parse(fs.readFileSync(file, 'utf8')) as ServerJson;
      expect(bumped).toEqual(expected);
      expect(Object.keys(bumped)).toEqual(Object.keys(expected));
      expect(fs.readdirSync(dir), 'the temporary file it writes must not be left behind').toEqual(['server.json']);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

// ─── The release publishes to the registry ──────────────────────
//
// release.yml owns the npm publish, so it is the only place that knows a
// version reached npm and which one. The registry publish lives there for
// that reason, and every way of detaching it is quiet: the registry simply
// keeps serving the version it last saw, and npm installs keep working, so
// nothing anywhere goes red.

// The index signature carries the keys with dashes in them, such as
// `continue-on-error`, which the naming convention keeps out of a type.
interface Step { [key: string]: unknown; id?: string; name?: string; uses?: string; run?: string; if?: string }

const releaseYml = read('.github/workflows/release.yml');
const release = yaml.load(releaseYml) as {
  permissions?: Record<string, string>;
  jobs: { release?: { steps?: Step[] } };
};
const releaseSteps: Step[] = release.jobs.release?.steps ?? [];

const stepRunning = (needle: string): Step => {
  const step = releaseSteps.find(entry => (entry.run ?? '').includes(needle));
  if (step === undefined) { throw new Error(`no step in release.yml runs ${needle}`); }
  return step;
};

describe('the release publishes to the MCP Registry', () => {
  it('logs in with the Actions OIDC token, which needs id-token: write', () => {
    expect(release.permissions?.['id-token']).toBe('write');
    expect(stepRunning('login github-oidc').name).toBeDefined();
  });

  it('publishes after semantic-release, not before or beside it', () => {
    const publish = releaseSteps.indexOf(stepRunning('login github-oidc'));
    const npm = releaseSteps.findIndex(step => (step.run ?? '')
      .split('\n').map(line => line.trim()).includes('npx semantic-release'));
    expect(npm).toBeGreaterThanOrEqual(0);
    expect(
      publish,
      'The registry entry names an npm version, so it must not be published before npm has it.',
    ).toBeGreaterThan(npm);
  });

  it('only when this run released something', () => {
    // `steps.release.outcome == 'success'` is not enough: the Release step
    // exits 0 and publishes nothing on a run with no releasable commits.
    for (const needle of ['login github-oidc', 'cosign verify-blob']) {
      expect(stepRunning(needle).if, `the step running ${needle}`).toContain("steps.released.outputs.version != ''");
    }
    const released = releaseSteps.find(step => step.id === 'released');
    expect(released?.if).toBe("steps.release.outcome == 'success'");
    expect(released?.run).toContain('git describe --tags');
  });

  it('verifies the publisher binary it downloads and runs', () => {
    // This job holds id-token: write and a GitHub App token.
    const download = stepRunning('cosign verify-blob');
    expect(download.run).toContain('--certificate-oidc-issuer "https://token.actions.githubusercontent.com"');
    expect(releaseSteps.some(step => (step.uses ?? '').startsWith('sigstore/cosign-installer@'))).toBe(true);

    // The CLI is signed by the tag that built it, so the version downloaded
    // and the tag it is verified against must be one value, not two that can
    // drift: a mismatch makes the verification fail and the release red.
    expect((download.env as Record<string, string> | undefined)?.MCP_PUBLISHER_VERSION)
      .toMatch(/^v\d+\.\d+\.\d+$/);
    expect(download.run).toContain(
      'https://github.com/modelcontextprotocol/registry/.github/workflows/release.yml@refs/tags/${MCP_PUBLISHER_VERSION}',
    );
    expect(download.run).toContain('mcp-publisher_${os}_${arch}.tar.gz');
  });

  it('fails the job when the registry refuses', () => {
    // npm has the release by then and the tag is pushed, and nothing retries
    // the registry: the next run finds nothing merged since the new tag.
    const publish = stepRunning('"$PUBLISHER" publish');
    expect(publish['continue-on-error']).toBeUndefined();
    expect(publish.run).toContain('exit 1');
  });
});

describe('server.json documents the environment variables the server reads', () => {
  /**
   * The variables the Node entry point reads, by the calls that read them.
   * Not every capitalised token in the file: its comments name `TMPDIR` and
   * `HOME`, which the server does not take settings from.
   */
  const envVarsReadByConfig = (): string[] => {
    const source = read('src/platforms/node/config.ts');
    const names = [...source.matchAll(/getEnv(?:Number|String)\(\s*'([A-Z][A-Z0-9_]*)'/g)].map(m => m[1]);
    return [...new Set(names)].sort();
  };

  it('there are some to check', () => {
    // A regex that silently stopped matching would make the case below vacuous.
    expect(envVarsReadByConfig().length).toBeGreaterThan(5);
  });

  it('lists exactly the variables the stdio server reads', () => {
    const listed = (npmPackage().environmentVariables ?? []).map(entry => entry.name).sort();
    expect(
      listed,
      'This package entry is the stdio transport, so it lists what src/platforms/node/config.ts '
      + 'reads. CORS_ALLOWED_ORIGINS, RATE_LIMIT_RPM and TRUST_PROXY belong to the HTTP server, '
      + 'which a registry install never starts, and do nothing here.',
    ).toEqual(envVarsReadByConfig());
  });

  it('describes each one', () => {
    for (const entry of npmPackage().environmentVariables ?? []) {
      expect(entry.description, `${String(entry.name)} has no description`).toBeTruthy();
    }
  });

  it.each(ENV_DOCS)('every variable it lists is documented in %s', doc => {
    const documented = documentedEnvVars(doc);
    const listed = (npmPackage().environmentVariables ?? []).map(entry => entry.name ?? '');
    const missing = listed.filter(name => !documented.includes(name));
    expect(
      missing,
      `server.json tells registry clients to set ${JSON.stringify(missing)}, which ${doc} does not `
      + 'document. The registry entry and the docs must describe the same server.',
    ).toEqual([]);
  });
});

describe('the READMEs send a reader to the registry entry', () => {
  /**
   * The registry serves one page, and it reads the search box from the `q`
   * query parameter on load (`params.get('q')` in its own ui_index.html),
   * then calls `/v0.1/servers?search=…` itself. So this is the only URL that
   * puts a human in front of the entry. A link to the JSON API answers a
   * click with a JSON body instead.
   */
  const entryUrl = `https://registry.modelcontextprotocol.io/?q=${server.name ?? ''}`;

  it.each(ENV_DOCS)('%s links it by the URL that renders a page', doc => {
    expect(read(doc)).toContain(entryUrl);
  });

  it.each(ENV_DOCS)('%s links no registry API path, which serves JSON to a reader', doc => {
    const apiLinks = [...read(doc).matchAll(
      /https:\/\/registry\.modelcontextprotocol\.io\/v[\d.]+\S*/g,
    )].map(m => m[0]);
    expect(apiLinks).toEqual([]);
  });
});
