import * as Clock from "effect/Clock"
import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as FileSystem from "effect/FileSystem"
import * as Layer from "effect/Layer"
import * as Option from "effect/Option"
import * as PlatformError from "effect/PlatformError"
import * as Path from "effect/Path"
import * as Schema from "effect/Schema"
import { CacheError } from "../domain/errors.js"
import { CacheEntryMetaSchema } from "../domain/schemas.js"
import type { CacheEntryMeta, CacheKey, CommandArgv } from "../domain/types.js"
import { CacheKey as makeCacheKey } from "../domain/types.js"
import { parseJsonString } from "../json.js"

export interface CacheLookup {
  readonly meta: CacheEntryMeta
  readonly logContent: string
}

export class CacheStore extends Context.Service<
  CacheStore,
  {
    readonly get: (
      key: CacheKey,
      label: string,
      cacheDir: string,
    ) => Effect.Effect<Option.Option<CacheLookup>, CacheError>
    readonly put: (options: {
      readonly key: CacheKey
      readonly label: string
      readonly cacheDir: string
      readonly meta: CacheEntryMeta
      readonly log: string
    }) => Effect.Effect<void, CacheError>
    readonly prune: (options: {
      readonly cacheDir: string
      readonly keep?: number | undefined
      readonly olderThanMs?: number | undefined
    }) => Effect.Effect<number, CacheError>
  }
>()("@cached-run/CacheStore") {
  static readonly layer = Layer.effect(
    CacheStore,
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem
      const path = yield* Path.Path

      const pathsFor = (cacheDir: string, label: string, key: CacheKey) => {
        const base = path.resolve(cacheDir)
        const stem = `${label}-${key}`
        return {
          base,
          log: path.join(base, `${stem}.log`),
          meta: path.join(base, `${stem}.meta.json`),
        }
      }

      const ensureDir = (dir: string) =>
        fs.makeDirectory(dir, { recursive: true }).pipe(
          Effect.mapError((e) => new CacheError({ message: `mkdir ${dir}`, cause: e })),
        )

      const removeEntryFiles = (metaPath: string, logPath: string) =>
        Effect.gen(function* () {
          yield* fs.remove(metaPath).pipe(Effect.ignore)
          yield* fs.remove(logPath).pipe(Effect.ignore)
        })

      const readCacheEntry = (metaPath: string, logPath: string) =>
        Effect.gen(function* () {
          const raw = yield* fs.readFileString(metaPath)
          const json = yield* parseJsonString(raw)
          const decoded = yield* Schema.decodeUnknownEffect(CacheEntryMetaSchema)(json)
          const logContent = yield* fs.readFileString(logPath)
          return {
            meta: { ...decoded, key: makeCacheKey(decoded.key) },
            logContent,
          }
        })

      const get = (
        key: CacheKey,
        label: string,
        cacheDir: string,
      ): Effect.Effect<Option.Option<CacheLookup>, CacheError> =>
        Effect.gen(function* () {
          const { meta: metaPath, log: logPath } = pathsFor(cacheDir, label, key)
          const metaExists = yield* fs.exists(metaPath).pipe(
            Effect.mapError((e: PlatformError.PlatformError) =>
              new CacheError({ message: "exists", cause: e }),
            ),
          )
          if (!metaExists) return Option.none()

          const hit = yield* Effect.option(readCacheEntry(metaPath, logPath))
          if (Option.isNone(hit)) {
            yield* removeEntryFiles(metaPath, logPath)
          }
          return hit
        })

      const put = (options: {
        key: CacheKey
        label: string
        cacheDir: string
        meta: CacheEntryMeta
        log: string
      }): Effect.Effect<void, CacheError> =>
        Effect.gen(function* () {
          const { base, log, meta } = pathsFor(options.cacheDir, options.label, options.key)
          yield* ensureDir(base)
          const logTmp = `${log}.tmp`
          const metaTmp = `${meta}.tmp`
          yield* fs.writeFileString(logTmp, options.log).pipe(
            Effect.mapError((e) => new CacheError({ message: "write log tmp", cause: e })),
          )
          yield* fs
            .writeFileString(metaTmp, JSON.stringify(options.meta, null, 2))
            .pipe(Effect.mapError((e) => new CacheError({ message: "write meta tmp", cause: e })))
          yield* fs.rename(logTmp, log).pipe(
            Effect.mapError((e) => new CacheError({ message: "rename log", cause: e })),
          )
          yield* fs.rename(metaTmp, meta).pipe(
            Effect.mapError((e) => new CacheError({ message: "rename meta", cause: e })),
          )
        })

      const prune = (options: {
        cacheDir: string
        keep?: number | undefined
        olderThanMs?: number | undefined
      }): Effect.Effect<number, CacheError> =>
        Effect.gen(function* () {
          const base = path.resolve(options.cacheDir)
          const exists = yield* fs.exists(base).pipe(
            Effect.mapError((cause) => new CacheError({ message: "exists", cause })),
          )
          if (!exists) return 0

          const entries = yield* fs.readDirectory(base).pipe(
            Effect.mapError((e) => new CacheError({ message: "list cache", cause: e })),
          )
          const metas = entries.filter((e) => e.endsWith(".meta.json"))
          const stats = yield* Effect.forEach(metas, (name) =>
            Effect.gen(function* () {
              const full = path.join(base, name)
              const stat = yield* fs.stat(full).pipe(
                Effect.mapError((e) => new CacheError({ message: "stat", cause: e })),
              )
              const mtime = Option.getOrElse(stat.mtime, () => new Date(0))
              return { name, mtime }
            }),
          )
          const sorted = [...stats].sort((a, b) => b.mtime.getTime() - a.mtime.getTime())
          const now = yield* Clock.currentTimeMillis
          let removed = 0
          for (const [index, item] of sorted.entries()) {
            const tooOld =
              options.olderThanMs !== undefined &&
              now - item.mtime.getTime() > options.olderThanMs
            const overKeep = options.keep !== undefined && index >= options.keep
            if (!tooOld && !overKeep) continue
            const stem = item.name.replace(/\.meta\.json$/, "")
            yield* fs.remove(path.join(base, item.name)).pipe(Effect.ignore)
            yield* fs.remove(path.join(base, `${stem}.log`)).pipe(Effect.ignore)
            removed++
          }
          return removed
        })

      return { get, put, prune }
    }),
  )
}

export const buildMeta = (options: {
  readonly argv: CommandArgv
  readonly commandString: string
  readonly label: string
  readonly key: CacheKey
  readonly ranAt: Date
  readonly durationMs: number
  readonly exitCode: number
  readonly errorsCount: number
  readonly logPath: string
}): CacheEntryMeta => ({
  schemaVersion: 1,
  command: [...options.argv],
  commandString: options.commandString,
  label: options.label,
  key: options.key,
  ranAt: options.ranAt.toISOString(),
  durationMs: options.durationMs,
  exitCode: options.exitCode,
  errorsCount: options.errorsCount,
  log: options.logPath,
})
