import { expect, it } from "@effect/vitest"
import * as Cause from "effect/Cause"
import * as Effect from "effect/Effect"
import * as Exit from "effect/Exit"
import * as Layer from "effect/Layer"
import * as Option from "effect/Option"
import { TestConsole } from "effect/testing"
import { describe } from "vitest"
import { runCli } from "../src/cli/app.js"
import { CLI_EXPECTED_EXIT_CODE } from "../src/cli/errors.js"
import { AppLayer } from "../src/layers.js"
import { runProgram } from "../src/programs/run.js"

const testLayer = Layer.provideMerge(AppLayer, TestConsole.layer)

const runCliCase = (argv: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    process.exitCode = 0
    yield* runCli(argv)
    const errors = yield* TestConsole.errorLines
    return { exitCode: process.exitCode, errors }
  }).pipe(Effect.provide(testLayer))

describe("expected CLI errors", () => {
  it.effect("runProgram: command not cacheable", () =>
    Effect.gen(function* () {
      const exit = yield* Effect.exit(
        runProgram({
          argv: [],
          force: false,
          quiet: true,
          summaryLines: 10,
        }).pipe(Effect.provide(AppLayer)),
      )
      expect(Exit.isFailure(exit)).toBe(true)
      if (Exit.isFailure(exit)) {
        const error = Cause.findErrorOption(exit.cause)
        expect(Option.isSome(error)).toBe(true)
        if (Option.isSome(error)) {
          expect(error.value._tag).toBe("CommandParseError")
          expect(error.value.message).toContain("command not cacheable: empty command")
        }
      }
    }),
  )

  it.effect("runProgram: command does not match config", () =>
    Effect.gen(function* () {
      const exit = yield* Effect.exit(
        runProgram({
          argv: ["eslint", "."],
          force: false,
          quiet: true,
          summaryLines: 10,
        }).pipe(Effect.provide(AppLayer)),
      )
      expect(Exit.isFailure(exit)).toBe(true)
      if (Exit.isFailure(exit)) {
        const error = Cause.findErrorOption(exit.cause)
        expect(Option.isSome(error)).toBe(true)
        if (Option.isSome(error)) {
          expect(error.value._tag).toBe("CommandMatchError")
          expect(error.value.message).toBe("command does not match any configured pattern")
        }
      }
    }),
  )

  it.effect("runCli: missing explain input", () =>
    Effect.gen(function* () {
      const { exitCode, errors } = yield* runCliCase(["explain"])
      expect(exitCode).toBe(CLI_EXPECTED_EXIT_CODE)
      expect(errors.join("\n")).toContain("--shell")
      expect(errors.join("\n")).not.toMatch(/\n\s+at /)
    }),
  )

  it.effect("runCli: invalid --shell (not cacheable)", () =>
    Effect.gen(function* () {
      const { exitCode, errors } = yield* runCliCase([
        "run",
        "--shell",
        "pnpm test && echo done",
      ])
      expect(exitCode).toBe(CLI_EXPECTED_EXIT_CODE)
      expect(errors.join("\n")).toContain("command not cacheable:")
      expect(errors.join("\n")).not.toContain("FiberFailure")
    }),
  )

  it.effect("runCli: command does not match config", () =>
    Effect.gen(function* () {
      const { exitCode, errors } = yield* runCliCase(["run", "--shell", "eslint ."])
      expect(exitCode).toBe(CLI_EXPECTED_EXIT_CODE)
      expect(errors.join("\n")).toContain("command does not match any configured pattern")
      expect(errors.join("\n")).not.toMatch(/\n\s+at /)
    }),
  )
})
