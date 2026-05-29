import * as Clock from "effect/Clock"
import * as Console from "effect/Console"
import * as Effect from "effect/Effect"
import * as Option from "effect/Option"
import * as Path from "effect/Path"
import { matchCommand } from "../command/matcher.js"
import { argvToString, parseCommandString } from "../command/parser.js"
import {
  computeCacheKey,
  configFingerprint,
  labelFromPattern,
} from "../cache/key.js"
import { cacheAgeSeconds, cacheEntryExpired } from "../cache/age.js"
import { countErrors, formatRunSummary } from "../output/summary.js"
import { failCommandMatch, failCommandParse } from "../cli/errors.js"
import { CacheStore, buildMeta } from "../services/CacheStore.js"
import { CommandRunner } from "../services/CommandRunner.js"
import { CachedRunConfigService } from "../services/Config.js"
import { GitService } from "../services/Git.js"
import type { RunOptions } from "../domain/types.js"
import { PACKAGE_VERSION } from "../version.js"

const envForce = () => process.env["CACHED_RUN_FORCE"] === "1"
const envQuiet = () => process.env["CACHED_RUN_QUIET"] === "1"
const envCacheDir = () => process.env["CACHED_RUN_CACHE_DIR"]

export const runProgram = (options: RunOptions) =>
  Effect.gen(function* () {
    const configSvc = yield* CachedRunConfigService
    const config = yield* configSvc.load
    const cacheDir = envCacheDir() ?? config.cacheDir
    const path = yield* Path.Path

    const parsed = parseCommandString(argvToString(options.argv))
    if (parsed.kind === "pass") {
      return yield* failCommandParse(parsed.reason)
    }

    const matched = matchCommand(parsed.argv, config.commands)
    if (matched.kind === "unmatched") {
      return yield* failCommandMatch()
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

    const cache = yield* CacheStore
    const force = options.force || envForce()
    const quiet = options.quiet || envQuiet()

    if (!force) {
      const hit = yield* cache.get(key, label, cacheDir)
      const now = yield* Clock.currentTimeMillis
      if (Option.isSome(hit) && !cacheEntryExpired(hit.value.meta.ranAt, now, config.ttl)) {
        const ageSeconds = cacheAgeSeconds(hit.value.meta.ranAt, now)
        const summary = formatRunSummary({
          mode: "cached",
          key,
          exitCode: hit.value.meta.exitCode,
          errorsCount: hit.value.meta.errorsCount,
          durationMs: hit.value.meta.durationMs,
          logPath: hit.value.meta.log,
          ageSeconds,
          maxErrorLines: options.summaryLines,
          output: hit.value.logContent,
          quiet,
        })
        yield* Console.log(summary)
        return hit.value.meta.exitCode
      }
    }

    const runner = yield* CommandRunner
    const result = yield* runner.run(parsed.argv)
    const logPath = path.resolve(cacheDir, `${label}-${key}.log`)
    const errorsCount = countErrors(result.stdoutStderr)
    const ranAtMillis = yield* Clock.currentTimeMillis
    const meta = buildMeta({
      argv: parsed.argv,
      commandString: argvToString(parsed.argv),
      label,
      key,
      ranAt: new Date(ranAtMillis),
      durationMs: result.durationMs,
      exitCode: result.exitCode,
      errorsCount,
      logPath,
    })

    yield* cache.put({
      key,
      label,
      cacheDir,
      meta,
      log: result.stdoutStderr,
    })

    const summary = formatRunSummary({
      mode: "fresh",
      key,
      exitCode: result.exitCode,
      errorsCount,
      durationMs: result.durationMs,
      logPath,
      maxErrorLines: options.summaryLines,
      output: result.stdoutStderr,
      quiet,
    })
    yield* Console.log(summary)
    return result.exitCode
  })
