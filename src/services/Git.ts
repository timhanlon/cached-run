import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Stream from "effect/Stream"
import { ChildProcess, ChildProcessSpawner } from "effect/unstable/process"
import { GitError } from "../domain/errors.js"
import type { SourceState } from "../domain/types.js"
import {
  formatUntrackedFingerprint,
  parseUntrackedPaths,
} from "../cache/untracked-fingerprint.js"

export class GitService extends Context.Service<
  GitService,
  {
    readonly loadSourceState: Effect.Effect<SourceState, GitError>
  }
>()("@cached-run/Git") {
  static readonly layer = Layer.effect(
    GitService,
    Effect.gen(function* () {
      const spawner = yield* ChildProcessSpawner.ChildProcessSpawner
      const cwd = process.cwd()
      const textEncoder = new TextEncoder()

      const runGit = (args: ReadonlyArray<string>, stdin?: string) =>
        spawner
          .string(
            ChildProcess.make("git", args, {
              cwd,
              stdin:
                stdin === undefined
                  ? undefined
                  : { stream: Stream.make(textEncoder.encode(stdin)) },
            }),
            { includeStderr: true },
          )
          .pipe(
            Effect.mapError(
              (e) => new GitError({ message: `git ${args.join(" ")}`, cause: e }),
            ),
          )

      const hashUntrackedPathsIndividually = (paths: ReadonlyArray<string>) =>
        Effect.forEach(
          paths,
          (path) =>
            runGit(["hash-object", "--", path]).pipe(
              Effect.map((hash) => ({ path, hash: hash.trim() })),
              Effect.catch(() => Effect.succeed(undefined)),
            ),
          { concurrency: 10 },
        ).pipe(
          Effect.map((entries) =>
            entries.filter(
              (entry): entry is { path: string; hash: string } => entry !== undefined,
            ),
          ),
        )

      const hashUntrackedPathsBatch = (paths: ReadonlyArray<string>) => {
        if (paths.length === 0) return Effect.succeed([])

        // git hash-object --stdin-paths is newline-delimited, so preserve support
        // for unusual paths by falling back to the per-file form.
        if (paths.some((path) => path.includes("\n"))) {
          return hashUntrackedPathsIndividually(paths)
        }

        return runGit(["hash-object", "--stdin-paths"], `${paths.join("\n")}\n`).pipe(
          Effect.map((raw) => {
            const hashes = raw.split("\n").filter(Boolean)
            return paths.flatMap((path, index) => {
              const hash = hashes[index]?.trim()
              return hash === undefined || hash.length === 0 ? [] : [{ path, hash }]
            })
          }),
          Effect.catch(() => hashUntrackedPathsIndividually(paths)),
        )
      }

      const loadSourceState = Effect.gen(function* () {
        const [head, trackedDiff, untrackedRaw] = yield* Effect.all(
          [
            runGit(["rev-parse", "HEAD"]).pipe(
              Effect.map((s: string) => s.trim()),
              Effect.catch(() => Effect.succeed(undefined)),
            ),
            runGit(["diff", "HEAD", "--binary"]).pipe(
              Effect.catch(() => Effect.succeed("")),
            ),
            runGit(["ls-files", "--others", "--exclude-standard", "-z"]).pipe(
              Effect.catch(() => Effect.succeed("")),
            ),
          ],
          { concurrency: 3 },
        )

        const paths = parseUntrackedPaths(untrackedRaw)
        const entries = yield* hashUntrackedPathsBatch(paths)
        const untrackedFingerprint = formatUntrackedFingerprint(entries)

        return {
          head,
          trackedDiff,
          untrackedFingerprint,
          cwd,
        } satisfies SourceState
      })

      return { loadSourceState }
    }),
  )
}
