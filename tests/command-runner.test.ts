import { NodeServices } from "@effect/platform-node"
import { expect, it } from "@effect/vitest"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import { TestClock } from "effect/testing"
import { describe } from "vitest"
import { CommandRunner } from "../src/services/CommandRunner.js"

const runnerLayer = Layer.provideMerge(CommandRunner.layer, NodeServices.layer)

const runArgv = (argv: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const runner = yield* CommandRunner
    return yield* runner.run(argv)
  }).pipe(Effect.provide(runnerLayer))

const nodeScript = (body: string) => ["node", "-e", body] as const

describe("CommandRunner", () => {
  it.effect("preserves exit code from the spawned process", () =>
    Effect.gen(function* () {
      const result = yield* runArgv(nodeScript("process.exit(7)"))
      expect(result.exitCode).toBe(7)
    }),
  )

  it.effect("captures stdout and stderr without hanging on large stderr", () =>
    Effect.gen(function* () {
      const result = yield* runArgv(
        nodeScript(`
          process.stderr.write("e".repeat(512 * 1024));
          process.stdout.write("out\\n");
          process.exit(3);
        `),
      )
      expect(result.exitCode).toBe(3)
      expect(result.stdoutStderr).toContain("out\n")
      // Fills the pipe buffer (~64KiB); sequential stdout-then-stderr drain would hang.
      expect(result.stdoutStderr.length).toBeGreaterThan(60_000)
    }),
  )

  it.effect("durationMs uses TestClock rather than wall time", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(100_000)
      const wallBefore = Date.now()
      const result = yield* runArgv(
        nodeScript("const s=Date.now(); while(Date.now()-s<50){}; process.exit(0)"),
      )
      const wallElapsed = Date.now() - wallBefore
      expect(result.durationMs).toBe(0)
      expect(wallElapsed).toBeGreaterThanOrEqual(40)
    }),
  )

  it.effect("preserves stderr-before-stdout ordering from combined stream", () =>
    Effect.gen(function* () {
      const result = yield* runArgv(
        nodeScript(`
          process.stderr.write("stderr-first\\n");
          process.stdout.write("stdout-second\\n");
          process.exit(0);
        `),
      )
      const stderrIdx = result.stdoutStderr.indexOf("stderr-first")
      const stdoutIdx = result.stdoutStderr.indexOf("stdout-second")
      expect(stderrIdx).toBeGreaterThanOrEqual(0)
      expect(stdoutIdx).toBeGreaterThanOrEqual(0)
      expect(stderrIdx).toBeLessThan(stdoutIdx)
    }),
  )
})
