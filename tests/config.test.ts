import { NodeFileSystem, NodePath } from "@effect/platform-node"
import { expect, it } from "@effect/vitest"
import * as Cause from "effect/Cause"
import * as Effect from "effect/Effect"
import * as Exit from "effect/Exit"
import * as Layer from "effect/Layer"
import * as Option from "effect/Option"
import { chmod, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe } from "vitest"
import { CachedRunConfigService } from "../src/services/Config.js"

const configLayer = Layer.provideMerge(
  CachedRunConfigService.layer,
  Layer.mergeAll(NodeFileSystem.layer, NodePath.layer),
)

const loadConfigInCwd = (cwd: string) =>
  Effect.gen(function* () {
    const previous = process.cwd()
    yield* Effect.sync(() => process.chdir(cwd))
    const result = yield* Effect.exit(
      Effect.gen(function* () {
        const config = yield* CachedRunConfigService
        return yield* config.load
      }).pipe(Effect.provide(configLayer)),
    )
    yield* Effect.sync(() => process.chdir(previous))
    return result
  })

describe("CachedRunConfigService.load", () => {
  it.effect("returns ConfigError for malformed JSON", () =>
    Effect.gen(function* () {
      const dir = yield* Effect.promise(() => mkdtemp(join(tmpdir(), "cached-run-config-")))
      yield* Effect.promise(() => writeFile(join(dir, "cached-run.config.json"), "{bad"))
      const exit = yield* loadConfigInCwd(dir)
      yield* Effect.promise(() => rm(dir, { recursive: true, force: true }))
      expect(Exit.isFailure(exit)).toBe(true)
      if (Exit.isFailure(exit)) {
        const error = Cause.findErrorOption(exit.cause)
        expect(Option.isSome(error)).toBe(true)
        if (Option.isSome(error)) {
          expect(error.value._tag).toBe("ConfigError")
          expect(error.value.message).toContain("invalid JSON")
        }
      }
    }),
  )

  it.effect("returns ConfigError for JSON that fails schema validation", () =>
    Effect.gen(function* () {
      const dir = yield* Effect.promise(() => mkdtemp(join(tmpdir(), "cached-run-config-")))
      yield* Effect.promise(() =>
        writeFile(join(dir, "cached-run.config.json"), JSON.stringify({ cacheDir: 123 })),
      )
      const exit = yield* loadConfigInCwd(dir)
      yield* Effect.promise(() => rm(dir, { recursive: true, force: true }))
      expect(Exit.isFailure(exit)).toBe(true)
      if (Exit.isFailure(exit)) {
        const error = Cause.findErrorOption(exit.cause)
        expect(Option.isSome(error)).toBe(true)
        if (Option.isSome(error)) {
          expect(error.value._tag).toBe("ConfigError")
          expect(error.value.message).toContain("invalid cached-run.config.json")
        }
      }
    }),
  )

  it.effect("returns ConfigError when config file is unreadable", () =>
    Effect.gen(function* () {
      const dir = yield* Effect.promise(() => mkdtemp(join(tmpdir(), "cached-run-config-")))
      const file = join(dir, "cached-run.config.json")
      yield* Effect.promise(() => writeFile(file, "{}"))
      yield* Effect.promise(() => chmod(file, 0))
      const exit = yield* loadConfigInCwd(dir)
      yield* Effect.promise(() => chmod(file, 0o644).then(() => rm(dir, { recursive: true, force: true })))
      expect(Exit.isFailure(exit)).toBe(true)
      if (Exit.isFailure(exit)) {
        const error = Cause.findErrorOption(exit.cause)
        expect(Option.isSome(error)).toBe(true)
        if (Option.isSome(error)) {
          expect(error.value._tag).toBe("ConfigError")
          expect(error.value.message).toContain("read cached-run.config.json")
        }
      }
    }),
  )

  it.effect("loads valid JSON config", () =>
    Effect.gen(function* () {
      const dir = yield* Effect.promise(() => mkdtemp(join(tmpdir(), "cached-run-config-")))
      yield* Effect.promise(() =>
        writeFile(
          join(dir, "cached-run.config.json"),
          JSON.stringify({ cacheDir: ".cache/custom" }),
        ),
      )
      const exit = yield* loadConfigInCwd(dir)
      yield* Effect.promise(() => rm(dir, { recursive: true, force: true }))
      expect(Exit.isSuccess(exit)).toBe(true)
      if (Exit.isSuccess(exit)) {
        expect(exit.value.cacheDir).toBe(".cache/custom")
      }
    }),
  )

  it.effect("tokenizes string commands into match patterns", () =>
    Effect.gen(function* () {
      const dir = yield* Effect.promise(() => mkdtemp(join(tmpdir(), "cached-run-config-")))
      yield* Effect.promise(() =>
        writeFile(
          join(dir, "cached-run.config.json"),
          JSON.stringify({ commands: ["npm run typecheck", "pnpm --filter * test"] }),
        ),
      )
      const exit = yield* loadConfigInCwd(dir)
      yield* Effect.promise(() => rm(dir, { recursive: true, force: true }))
      expect(Exit.isSuccess(exit)).toBe(true)
      if (Exit.isSuccess(exit)) {
        expect(exit.value.commands).toEqual([
          { name: "npm run typecheck", argv: ["npm", "run", "typecheck"] },
          { name: "pnpm --filter * test", argv: ["pnpm", "--filter", "*", "test"] },
        ])
      }
    }),
  )

  it.effect("returns ConfigError for an unparseable command string", () =>
    Effect.gen(function* () {
      const dir = yield* Effect.promise(() => mkdtemp(join(tmpdir(), "cached-run-config-")))
      yield* Effect.promise(() =>
        writeFile(
          join(dir, "cached-run.config.json"),
          JSON.stringify({ commands: ['npm run "typecheck'] }),
        ),
      )
      const exit = yield* loadConfigInCwd(dir)
      yield* Effect.promise(() => rm(dir, { recursive: true, force: true }))
      expect(Exit.isFailure(exit)).toBe(true)
      if (Exit.isFailure(exit)) {
        const error = Cause.findErrorOption(exit.cause)
        expect(Option.isSome(error)).toBe(true)
        if (Option.isSome(error)) {
          expect(error.value._tag).toBe("ConfigError")
          expect(error.value.message).toContain("invalid command")
        }
      }
    }),
  )
})
