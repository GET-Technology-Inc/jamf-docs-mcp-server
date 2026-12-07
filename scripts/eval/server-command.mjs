/**
 * One reading of `--server`, shared by the three scripts that take it.
 *
 * Every script here starts the MCP server itself, and all three have to agree
 * on what `node dist/index.js` means: the path is relative to the repository,
 * not to the directory the script was run from. run.mjs in particular gives
 * each agent an empty working directory, so a relative path there resolves to
 * nothing at all.
 *
 * Whitespace splitting is enough for the commands this takes - `node
 * dist/index.js`, or the same under another worktree to compare two builds. A
 * path with a space in it needs a wrapper script; a quoting parser would be
 * more code than the problem.
 */

import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

/** The repository root: this file lives in scripts/eval/. */
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export function resolveServerCommand(serverCommand) {
  const parts = serverCommand.trim().split(/\s+/).filter(part => part.length > 0);
  if (parts.length === 0) {
    throw new Error('--server needs a command to run');
  }
  return {
    command: parts[0],
    // Flags stay as written; anything else is treated as a path into the repo.
    args: parts.slice(1).map(arg => (arg.startsWith('-') ? arg : path.resolve(ROOT, arg))),
  };
}
