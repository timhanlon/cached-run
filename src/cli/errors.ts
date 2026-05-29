import * as Console from "effect/Console"
import * as Effect from "effect/Effect"
import {
  CliUsageError,
  CommandMatchError,
  CommandParseError,
} from "../domain/errors.js"
import type { ExpectedCliError } from "../domain/errors.js"

/** Exit code for usage, parse, and match failures (distinct from a command's own exit code). */
export const CLI_EXPECTED_EXIT_CODE = 2

const renderExpectedCliFailure = (error: ExpectedCliError): Effect.Effect<void> =>
  Effect.gen(function* () {
    yield* Console.error(error.message)
    yield* Effect.sync(() => {
      process.exitCode = CLI_EXPECTED_EXIT_CODE
    })
  })

export const onCommandParseError = (error: CommandParseError) => renderExpectedCliFailure(error)
export const onCommandMatchError = (error: CommandMatchError) => renderExpectedCliFailure(error)
export const onCliUsageError = (error: CliUsageError) => renderExpectedCliFailure(error)

export const failCommandParse = (reason: string) =>
  Effect.fail(new CommandParseError({ message: `command not cacheable: ${reason}` }))

export const failCommandMatch = () =>
  Effect.fail(
    new CommandMatchError({ message: "command does not match any configured pattern" }),
  )

export const failCliUsage = (message: string) =>
  Effect.fail(new CliUsageError({ message }))
