/**
 * @semantic-release/release-notes-generator ships no types, and DefinitelyTyped
 * has none for it. This is the part of it release-notes-types.test.ts calls,
 * declared so the test stays type-checked without `any`: the plugin
 * configuration and the semantic-release context are the plugin's own shapes,
 * which the test builds from .releaserc.json and a commit list, so they stay
 * `unknown` here rather than being re-described and drifting.
 */
declare module '@semantic-release/release-notes-generator' {
  export function generateNotes(pluginConfig: unknown, context: unknown): Promise<string>;
}
