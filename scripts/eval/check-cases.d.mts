/**
 * Types for the pure parts of check-cases.mjs, so they can be unit-tested.
 *
 * test/tsconfig.json does not set allowJs and the scripts here are plain .mjs
 * by convention, so this declaration is what lets test/**\/*.ts import them
 * without widening that setting for the whole folder. Same arrangement as
 * run.d.mts and check-pr-title.d.mts.
 */

import type { Gold } from './run.d.mts';

export declare function checkPatternAgainstUrl(gold: Gold): boolean;

export declare function proseChars(markdown: string): number;
