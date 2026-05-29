import * as Console from "effect/Console"
import * as Effect from "effect/Effect"
import { parseDuration } from "../cache/duration.js"
import { CacheStore } from "../services/CacheStore.js"
import { CachedRunConfigService } from "../services/Config.js"

export const cleanProgram = (options: {
  readonly olderThan?: string | undefined
  readonly keep?: number | undefined
}) =>
  Effect.gen(function* () {
    const configSvc = yield* CachedRunConfigService
    const config = yield* configSvc.load
    const cacheDir = process.env["CACHED_RUN_CACHE_DIR"] ?? config.cacheDir
    const cache = yield* CacheStore
    const olderThanMs =
      options.olderThan !== undefined ? parseDuration(options.olderThan) : undefined
    const removed = yield* cache.prune({
      cacheDir,
      keep: options.keep,
      olderThanMs,
    })
    yield* Console.log(`[cached-run:clean] removed ${removed} entries from ${cacheDir}`)
    return 0
  })
