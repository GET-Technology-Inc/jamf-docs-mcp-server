/**
 * Core barrel file — public API for the runtime-agnostic core.
 *
 * Platform adapters (e.g. src/platforms/node/) and the entry-point
 * (src/index.ts) should import from here rather than reaching into
 * internal modules.
 *
 * Internal helpers (FT client functions, content-parser utilities,
 * tool registration functions, etc.) are intentionally NOT re-exported.
 * Consumers that need them can import from the specific module via
 * the "jamf-docs-mcp/core/*" export map.
 */

// ============================================================================
// Factory
// ============================================================================

export { createMcpServer } from './create-server.js';
export type { CreateServerOptions } from './create-server.js';

// ============================================================================
// Interfaces (platform adapters implement these)
// ============================================================================

export { cacheKey, CACHE_NAMESPACES } from './services/cache-key.js';
export type { CacheKey, CacheNamespace, CacheKeySpaces, CacheKeyValue, CanonicalSearchFilters } from './services/cache-key.js';

export type {
  CacheProvider,
  CacheStats,
  ProductMetadata,
  TopicMetadata,
  Logger,
  LoggerFactory,
  SearchProvider,
  ArticleProvider,
  ArticleProviderOptions,
  GlossaryProvider,
  TocProvider,
  MapsProvider,
  ImageProvider,
} from './services/interfaces/index.js';

// The images an article carries inline, which an `ImageProvider` keeps and
// the `jamf-docs://image/{sha}.{ext}` resource serves. A server that sets no
// provider keeps them in its cache and needs none of this.
export type { InlineImage, InlineImageExt } from './services/inline-images.js';
export {
  MAX_INLINE_IMAGE_BYTES,
  IMAGE_URI_PREFIX,
  inlineImageMimeType,
  inlineImageUri,
  parseInlineImageUri,
} from './services/inline-images.js';

// ============================================================================
// Configuration
// ============================================================================

export type {
  ServerConfig,
  CacheTtlConfig,
  CacheConfig,
} from './config.js';
export { createDefaultConfig } from './config.js';

// ============================================================================
// Context
// ============================================================================

export type { ServerContext } from './types/context.js';

// ============================================================================
// Constants (consumer-facing)
// ============================================================================

export {
  DOCS_BASE_URL,
  JAMF_PRODUCTS,
  JAMF_TOPICS,
  DOC_TYPES,
} from './constants.js';

export type {
  ProductId,
  TopicId,
  DocTypeId,
  LocaleId,
} from './constants.js';

// ============================================================================
// Service classes (needed to construct ServerContext)
// ============================================================================

export { MapsRegistry } from './services/maps-registry.js';
export type { MapEntry, RegistryProductInfo } from './services/maps-registry.js';

export { TopicResolver } from './services/topic-resolver.js';
export type { ResolvedTopic, TopicResolverInput } from './services/topic-resolver.js';

// ============================================================================
// Domain types (for consumers that need response / param shapes)
// ============================================================================

export type {
  TokenInfo,
  PaginationInfo,
  ArticleSection,
  JamfProduct,
  ProductInfo,
  ProductListResponse,
  SearchParams,
  SearchResult,
  SearchResponse,
  FilterRelaxation,
  TruncatedContentInfo,
  SearchTruncatedResult,
  GetArticleParams,
  ParsedArticle,
  ArticleResponse,
  GlossaryEntry,
  GlossaryLookupResult,
  GetTocParams,
  TocEntry,
  TocTruncatedEntry,
  TocResponse,
  CacheEntry,
  CacheOptions,
  ToolResult,
  FetchArticleResult,
  FetchArticleOptions,
  FetchTocResult,
  FetchTocOptions,
  SearchDocumentationResult,
  SearchRanker,
} from './types.js';

export {
  JamfDocsError,
  JamfDocsErrorCode,
} from './types.js';
