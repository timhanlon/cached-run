import { NodeServices } from "@effect/platform-node"
import { expect, it } from "@effect/vitest"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import { execFile } from "node:child_process"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { join, resolve } from "node:path"
import { promisify } from "node:util"
import { describe } from "vitest"
import { GitService } from "../src/services/Git.js"

const execFileAsync = promisify(execFile)

const gitLayer = Layer.provideMerge(GitService.layer, NodeServices.layer)

const loadSourceState = () =>
  Effect.gen(function* () {
    const git = yield* GitService
    return yield* git.loadSourceState
  }).pipe(Effect.provide(gitLayer))

const withTempRepo = <A>(
  run: (dir: string) => Effect.Effect<A, unknown>,
): Effect.Effect<A, unknown> =>
  Effect.gen(function* () {
    const dir = yield* Effect.promise(() =>
      mkdtemp(resolve(import.meta.dirname, "../.tmp/cached-run-git-")),
    )
    const previousCwd = process.cwd()
    yield* Effect.sync(() => process.chdir(dir))
    yield* Effect.promise(() =>
      execFileAsync("git", ["init", "-q"], { cwd: dir }).then(() =>
        execFileAsync("git", ["commit", "--allow-empty", "-m", "init", "-q"], {
          cwd: dir,
          env: { ...process.env, GIT_AUTHOR_NAME: "test", GIT_AUTHOR_EMAIL: "t@t.com" },
        }),
      ),
    )
    const result = yield* run(dir)
    yield* Effect.sync(() => process.chdir(previousCwd))
    yield* Effect.promise(() => rm(dir, { recursive: true, force: true }))
    return result
  })

describe("GitService untracked fingerprint", () => {
  it.effect("includes untracked file content in the fingerprint", () =>
    withTempRepo((dir) =>
      Effect.gen(function* () {
        const file = join(dir, "foo.ts")
        yield* Effect.promise(() => writeFile(file, "v1\n"))
        const first = yield* loadSourceState()

        yield* Effect.promise(() => writeFile(file, "v2\n"))
        const second = yield* loadSourceState()

        expect(first.untrackedFingerprint).not.toBe("")
        expect(second.untrackedFingerprint).not.toBe(first.untrackedFingerprint)
      }),
    ),
  )

  it.effect("changes when an untracked file is added or removed", () =>
    withTempRepo((dir) =>
      Effect.gen(function* () {
        const file = join(dir, "foo.ts")
        yield* Effect.promise(() => writeFile(file, "same\n"))
        const withFile = yield* loadSourceState()

        yield* Effect.promise(() => rm(file))
        const withoutFile = yield* loadSourceState()

        expect(withFile.untrackedFingerprint).not.toBe(withoutFile.untrackedFingerprint)
      }),
    ),
  )

  it.effect("changes when an untracked file is renamed", () =>
    withTempRepo((dir) =>
      Effect.gen(function* () {
        const from = join(dir, "foo.ts")
        const to = join(dir, "bar.ts")
        yield* Effect.promise(() => writeFile(from, "same\n"))
        const before = yield* loadSourceState()

        yield* Effect.promise(() => rm(from))
        yield* Effect.promise(() => writeFile(to, "same\n"))
        const after = yield* loadSourceState()

        expect(before.untrackedFingerprint).not.toBe(after.untrackedFingerprint)
      }),
    ),
  )

  it.effect("is stable when untracked content is unchanged", () =>
    withTempRepo((dir) =>
      Effect.gen(function* () {
        const file = join(dir, "foo.ts")
        yield* Effect.promise(() => writeFile(file, "stable\n"))
        const first = yield* loadSourceState()
        const second = yield* loadSourceState()
        expect(first.untrackedFingerprint).toBe(second.untrackedFingerprint)
      }),
    ),
  )
})
