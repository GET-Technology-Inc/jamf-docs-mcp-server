/**
 * Server context type
 *
 * Dependency injection container providing platform-agnostic
 * services to all tools and business logic.
 */

import type { CacheProvider, LoggerFactory } from '../services/interfaces/index.js';
import type {
  SearchProvider,
  ArticleProvider,
  GlossaryProvider,
  TocProvider,
  ImageProvider,
} from '../services/interfaces/index.js';
import type { ServerConfig } from '../config.js';
import type { HttpClient } from '../http-client.js';
import type { MapsRegistry } from '../services/maps-registry.js';
import type { TopicResolver } from '../services/topic-resolver.js';

export interface ServerContext {
  /**
   * Read through `guardCache` by `createMcpServer`, so a provider that fails
   * or answers a miss with `undefined` cannot fail a reply (see
   * `CacheProvider`).
   */
  cache: CacheProvider;
  logger: LoggerFactory;
  config: ServerConfig;
  /** Bound to `config.request`, so the request settings actually apply. */
  http: HttpClient;
  mapsRegistry: MapsRegistry;
  topicResolver: TopicResolver;

  // Optional data-source providers — when provided, tools use these first,
  // falling back to the default implementation if the provider returns null.
  searchProvider?: SearchProvider;
  articleProvider?: ArticleProvider;
  glossaryProvider?: GlossaryProvider;
  tocProvider?: TocProvider;
  /**
   * Where the images an article carries inline are kept. Unlike the
   * providers above this one is not asked first and fallen back on: when it
   * is set it is the store, and `ctx.cache` holds no images. Without it the
   * images go in `ctx.cache`, which is what a server run from the package
   * does and needs no configuration.
   */
  imageProvider?: ImageProvider;
}
