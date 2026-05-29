import { Argument, Command, Flag } from "effect/unstable/cli"
import * as Effect from "effect/Effect"
import * as Option from "effect/Option"
import {
  failCliUsage,
  failCommandParse,
  onCliUsageError,
  onCommandMatchError,
  onCommandParseError,
} from "./errors.js"
import { cleanProgram } from "../programs/clean.js"
import { explainProgram } from "../programs/explain.js"
import { hookClaudeProgram } from "../programs/hook.js"
import { runProgram } from "../programs/run.js"
import { parseCommandString } from "../command/parser.js"
import { PACKAGE_VERSION } from "../version.js"
import { resolveSubcommandArgv } from "../command/resolve-argv.js"

const rawCliArgv = (): ReadonlyArray<string> => process.argv.slice(2)

const force = Flag.boolean("force").pipe(Flag.withDescription("Bypass cache and rerun"))
const quiet = Flag.boolean("quiet").pipe(Flag.withDescription("Minimal summary output"))
const summaryLines = Flag.integer("summary-lines").pipe(
  Flag.withDefault(10),
  Flag.withDescription("Max error lines in summary"),
)

const commandArgv = Argument.string("command").pipe(
  Argument.variadic(),
  Argument.withDescription("Command argv (use -- before flags like --filter)"),
)

const runShell = Flag.string("shell").pipe(
  Flag.optional,
  Flag.withDescription('Full command (e.g. --shell "pnpm --filter @app typecheck")'),
)

const runCmd = Command.make(
  "run",
  { force, quiet, summaryLines, shell: runShell, command: commandArgv },
  (cfg) => {
    const argv = Option.match(cfg.shell, {
      onSome: (shell) => {
        const parsed = parseCommandString(shell)
        if (parsed.kind !== "parsed") {
          return failCommandParse(parsed.reason)
        }
        return Effect.succeed(parsed.argv)
      },
      onNone: () =>
        Effect.succeed(resolveSubcommandArgv("run", cfg.command, rawCliArgv())),
    })
    return Effect.flatMap(argv, (commandArgv) =>
      runProgram({
        argv: commandArgv,
        force: cfg.force,
        quiet: cfg.quiet,
        summaryLines: cfg.summaryLines,
      }),
    ).pipe(
      Effect.tap((code) =>
        Effect.sync(() => {
          process.exitCode = code
        }),
      ),
      Effect.asVoid,
    )
  },
).pipe(Command.withDescription("Run a command through the cache"))

const explainShell = Flag.string("shell").pipe(
  Flag.optional,
  Flag.withDescription(
    'Full command to analyze (e.g. --shell "pnpm --filter @app typecheck")',
  ),
)

const explainCmd = Command.make("explain", { shell: explainShell, command: commandArgv }, (cfg) =>
  Effect.gen(function* () {
    const commandString = Option.getOrElse(cfg.shell, () => {
        const argv = resolveSubcommandArgv("explain", cfg.command, rawCliArgv())
        return argv.join(" ")
      },
    )
    if (commandString.trim().length === 0) {
      return yield* failCliUsage(
        'use --shell "pnpm --filter @app typecheck" or pass one quoted command argument',
      )
    }
    const code = yield* explainProgram(commandString)
    yield* Effect.sync(() => {
      process.exitCode = code
    })
  }),
).pipe(
  Command.withDescription(
    "Explain cache matching (--shell or one quoted command)",
  ),
)

const hookClaude = Command.make("claude", {}, () =>
  hookClaudeProgram.pipe(
    Effect.tap((code) =>
      Effect.sync(() => {
        process.exitCode = code
      }),
    ),
    Effect.asVoid,
  ),
).pipe(Command.withDescription("Claude Code PreToolUse hook (stdin JSON)"))

const hookCmd = Command.make("hook").pipe(Command.withSubcommands([hookClaude]))

const olderThan = Flag.string("older-than").pipe(
  Flag.optional,
  Flag.withDescription("Remove entries older than duration (e.g. 7d)"),
)
const keep = Flag.integer("keep").pipe(
  Flag.optional,
  Flag.withDescription("Keep at most N newest entries"),
)

const cleanCmd = Command.make("clean", { olderThan, keep }, (cfg) =>
  cleanProgram({
    olderThan: Option.getOrUndefined(cfg.olderThan),
    keep: Option.getOrUndefined(cfg.keep),
  }).pipe(
    Effect.tap((code) =>
      Effect.sync(() => {
        process.exitCode = code
      }),
    ),
    Effect.asVoid,
  ),
).pipe(Command.withDescription("Prune old cache entries"))

export const rootCommand = Command.make("cached-run").pipe(
  Command.withSubcommands([runCmd, hookCmd, explainCmd, cleanCmd]),
)

export const runCli = (argv: ReadonlyArray<string>) =>
  Command.runWith(rootCommand, { version: PACKAGE_VERSION })(argv).pipe(
    Effect.catchTag("CommandParseError", onCommandParseError),
    Effect.catchTag("CommandMatchError", onCommandMatchError),
    Effect.catchTag("CliUsageError", onCliUsageError),
  )
