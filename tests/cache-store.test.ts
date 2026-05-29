import { NodeFileSystem, NodePath } from "@effect/platform-node"
import { expect, it } from "@effect/vitest"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Option from "effect/Option"
import { TestClock } from "effect/testing"
import { chmod, mkdtemp, rm, utimes, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { describe } from "vitest"
import { CacheKey } from "../src/domain/types.js"
import { CacheStore } from "../src/services/CacheStore.js"

const cacheLayer = Layer.provideMerge(
  CacheStore.layer,
  Layer.mergeAll(NodeFileSystem.layer, NodePath.layer),
)

const cacheGet = (cacheDir: string, label: string, key: string) =>
  Effect.gen(function* () {
    const cache = yield* CacheStore
    return yield* cache.get(CacheKey(key), label, cacheDir)
  }).pipe(Effect.provide(cacheLayer))

describe("CacheStore.get", () => {
  it.effect("returns none for malformed metadata", () =>
    Effect.gen(function* () {
      const dir = yield* Effect.promise(() => mkdtemp(join(tmpdir(), "cached-run-")))
      const cacheDir = resolve(dir)
      const meta = join(cacheDir, "npm-test-deadbeef.meta.json")
      yield* Effect.promise(() => writeFile(meta, "{not valid json"))
      const result = yield* cacheGet(cacheDir, "npm-test", "deadbeef")
      yield* Effect.promise(() => rm(dir, { recursive: true, force: true }))
      expect(Option.isNone(result)).toBe(true)
    }),
  )

  it.effect("returns none when log file is missing", () =>
    Effect.gen(function* () {
      const dir = yield* Effect.promise(() => mkdtemp(join(tmpdir(), "cached-run-")))
      const cacheDir = resolve(dir)
      const meta = join(cacheDir, "npm-test-deadbeef.meta.json")
      const log = join(cacheDir, "npm-test-deadbeef.log")
      const metaBody = {
        schemaVersion: 1,
        command: ["npm", "test"],
        commandString: "npm test",
        label: "npm-test",
        key: "deadbeef",
        ranAt: "2026-01-01T00:00:00.000Z",
        durationMs: 100,
        exitCode: 0,
        errorsCount: 0,
        log,
      }
      yield* Effect.promise(() => writeFile(meta, JSON.stringify(metaBody, null, 2)))
      const result = yield* cacheGet(cacheDir, "npm-test", "deadbeef")
      yield* Effect.promise(() => rm(dir, { recursive: true, force: true }))
      expect(Option.isNone(result)).toBe(true)
    }),
  )

  it.effect("returns hit for valid metadata and log", () =>
    Effect.gen(function* () {
      const dir = yield* Effect.promise(() => mkdtemp(join(tmpdir(), "cached-run-")))
      const cacheDir = resolve(dir)
      const meta = join(cacheDir, "npm-test-cafebabe.meta.json")
      const log = join(cacheDir, "npm-test-cafebabe.log")
      const metaBody = {
        schemaVersion: 1,
        command: ["npm", "test"],
        commandString: "npm test",
        label: "npm-test",
        key: "cafebabe",
        ranAt: "2026-01-01T00:00:00.000Z",
        durationMs: 100,
        exitCode: 0,
        errorsCount: 0,
        log,
      }
      yield* Effect.promise(() =>
        Promise.all([
          writeFile(meta, JSON.stringify(metaBody, null, 2)),
          writeFile(log, "ok\n"),
        ]),
      )
      const result = yield* cacheGet(cacheDir, "npm-test", "cafebabe")
      yield* Effect.promise(() => rm(dir, { recursive: true, force: true }))
      expect(Option.isSome(result)).toBe(true)
      if (Option.isSome(result)) {
        expect(result.value.logContent).toBe("ok\n")
        expect(result.value.meta.exitCode).toBe(0)
      }
    }),
  )
})

const cachePrune = (cacheDir: string, olderThanMs: number) =>
  Effect.gen(function* () {
    const cache = yield* CacheStore
    return yield* cache.prune({ cacheDir, olderThanMs })
  }).pipe(Effect.provide(cacheLayer))

describe("CacheStore.prune", () => {
  it.effect("removes entries older than olderThanMs using Clock", () =>
    Effect.gen(function* () {
      const dir = yield* Effect.promise(() => mkdtemp(join(tmpdir(), "cached-run-")))
      const cacheDir = resolve(dir)
      const meta = join(cacheDir, "old-entry-abc.meta.json")
      const log = join(cacheDir, "old-entry-abc.log")
      const old = new Date("2020-01-01T00:00:00.000Z")
      yield* Effect.promise(() =>
        Promise.all([writeFile(meta, "{}"), writeFile(log, "")]),
      )
      yield* Effect.promise(() => utimes(meta, old, old))
      yield* TestClock.setTime(old.getTime() + 86_400_000)
      const removed = yield* cachePrune(cacheDir, 60_000)
      yield* Effect.promise(() => rm(dir, { recursive: true, force: true }))
      expect(removed).toBe(1)
    }),
  )
})
