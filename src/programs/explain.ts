import * as Console from "effect/Console"
import * as Effect from "effect/Effect"
import { parseCommandString } from "../command/parser.js"
import { matchCommand } from "../command/matcher.js"
import { rewriteCommand } from "../command/rewrite.js"
import {
  computeCacheKey,
  configFingerprint,
  labelFromPattern,
} from "../cache/key.js"
import { CachedRunConfigService } from "../services/Config.js"
import { GitService } from "../services/Git.js"
import { PACKAGE_VERSION } from "../version.js"

export const explainProgram = (commandString: string) =>
  Effect.gen(function* () {
    const configSvc = yield* CachedRunConfigService
    const config = yield* configSvc.load
    const parsed = parseCommandString(commandString)

    yield* Console.log(`Command: ${commandString}`)

    if (parsed.kind === "pass") {
      yield* Console.log(`Parse: pass (${parsed.reason})`)
      return 0
    }

    yield* Console.log(`Parse: ok → ${JSON.stringify(parsed.argv)}`)
    if (parsed.pipeSuffix !== undefined) {
      yield* Console.log(`Pipe preserved:${parsed.pipeSuffix}`)
    }

    const matched = matchCommand(parsed.argv, config.commands)
    if (matched.kind === "unmatched") {
      yield* Console.log("Match: none")
      return 0
    }

    yield* Console.log(`Match: ${matched.pattern.name}`)

    const rewrite = rewriteCommand(commandString, config, {
      hookArgv1: process.argv[1],
    })
    if (rewrite.kind === "rewrite") {
      yield* Console.log(`Rewrite: ${rewrite.command}`)
    } else {
      yield* Console.log(`Rewrite: pass (${rewrite.reason})`)
    }

    const git = yield* GitService
    const source = yield* git.loadSourceState
    const key = computeCacheKey({
      argv: parsed.argv,
      version: PACKAGE_VERSION,
      configFingerprint: configFingerprint(config),
      source,
    })
    const label = labelFromPattern(matched.pattern.name, matched.captures, key)
    yield* Console.log(`Cache key: ${key}`)
    yield* Console.log(`Label: ${label}`)
    return 0
  })
