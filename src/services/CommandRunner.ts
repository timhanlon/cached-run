import * as Clock from "effect/Clock"
import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Stream from "effect/Stream"
import { ChildProcess, ChildProcessSpawner } from "effect/unstable/process"
import { ProcessError } from "../domain/errors.js"
import type { CommandArgv, CommandResult } from "../domain/types.js"

export class CommandRunner extends Context.Service<
  CommandRunner,
  {
    readonly run: (argv: CommandArgv) => Effect.Effect<CommandResult, ProcessError>
  }
>()("@cached-run/CommandRunner") {
  static readonly layer = Layer.effect(
    CommandRunner,
    Effect.gen(function* () {
      const spawner = yield* ChildProcessSpawner.ChildProcessSpawner

      const run = (argv: CommandArgv) => Effect.gen(function* () {
        if (argv.length === 0) {
          return yield* new ProcessError({ message: "empty argv" })
        }
        const [bin, ...args] = argv
        const started = yield* Clock.currentTimeMillis
        const command = ChildProcess.make(bin!, args)

        const output = yield* Effect.scoped(
          Effect.gen(function* () {
            const handle = yield* spawner.spawn(command).pipe(
              Effect.mapError(
                (e) => new ProcessError({ message: "spawn", cause: e }),
              ),
            )
            const out = yield* Stream.runCollect(handle.all).pipe(
              Effect.mapError(
                (e) => new ProcessError({ message: "output", cause: e }),
              ),
            )
            const exitCode = yield* handle.exitCode.pipe(
              Effect.mapError(
                (e) => new ProcessError({ message: "exit", cause: e }),
              ),
            )
            const decode = (chunks: ReadonlyArray<Uint8Array>) =>
              new TextDecoder().decode(Buffer.concat(chunks.map((c) => Buffer.from(c))))
            return {
              text: decode(out),
              exitCode: Number(exitCode),
            }
          }),
        )

        const ended = yield* Clock.currentTimeMillis
        const durationMs = ended - started
        return {
          exitCode: output.exitCode,
          durationMs,
          stdoutStderr: output.text,
        }
      })

      return { run }
    }),
  )
}
