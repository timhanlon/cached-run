import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as FileSystem from "effect/FileSystem"
import * as Layer from "effect/Layer"
import * as Path from "effect/Path"
import * as Schema from "effect/Schema"
import type { CachedRunConfigInput } from "../config/define.js"
import { ConfigError } from "../domain/errors.js"
import { ConfigFileSchema } from "../domain/schemas.js"
import type { CommandPattern, CachedRunConfig } from "../domain/types.js"
import { defaultConfig } from "../config/defaults.js"
import { parseJsonString } from "../json.js"
import { commandPattern } from "../command/parser.js"

/** Supported config files, first match in cwd wins. `.ts` needs Node type stripping (20+). */
const configCandidates = [
  "cached-run.config.ts",
  "cached-run.config.mjs",
  "cached-run.config.js",
  "cached-run.config.json",
] as const

export class CachedRunConfigService extends Context.Service<
  CachedRunConfigService,
  {
    readonly load: Effect.Effect<CachedRunConfig, ConfigError>
  }
>()("@cached-run/Config") {
  static readonly layer = Layer.effect(
    CachedRunConfigService,
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem
      const path = yield* Path.Path
      const cwd = path.resolve(".")

      const load = Effect.gen(function* () {
        const base = defaultConfig()
        for (const name of configCandidates) {
          const filePath = path.join(cwd, name)
          const exists = yield* fs.exists(filePath).pipe(
            Effect.mapError((e) => new ConfigError({ message: `exists ${name}`, cause: e })),
          )
          if (!exists) continue

          if (name.endsWith(".json")) {
            const raw = yield* fs.readFileString(filePath).pipe(
              Effect.mapError(
                (e) => new ConfigError({ message: `read ${name}`, cause: e }),
              ),
            )
            const json = yield* parseJsonString(raw).pipe(
              Effect.mapError(
                (cause) => new ConfigError({ message: `invalid JSON in ${name}`, cause }),
              ),
            )
            const decoded = yield* Schema.decodeUnknownEffect(ConfigFileSchema)(json).pipe(
              Effect.mapError(
                (e) => new ConfigError({ message: `invalid ${name}`, cause: e }),
              ),
            )
            const commands = yield* toPatterns(decoded.commands, name)
            return mergeConfig(base, { ...decoded, commands })
          }

          const url = yield* path.toFileUrl(filePath).pipe(
            Effect.mapError((e) => new ConfigError({ message: `resolve ${name}`, cause: e })),
            Effect.map((fileUrl) => fileUrl.href),
          )
          const mod = (yield* Effect.tryPromise({
            try: () => import(url),
            catch: (e) => new ConfigError({ message: `import ${name}`, cause: e }),
          })) as { default?: CachedRunConfigInput }
          const exported = (mod.default ?? mod) as CachedRunConfigInput
          if (typeof exported === "object" && exported !== null) {
            const commands = yield* toPatterns(exported.commands, name)
            return mergeConfig(base, { ...exported, commands })
          }
        }
        return base
      }).pipe(
        Effect.mapError((cause) =>
          cause instanceof ConfigError
            ? cause
            : new ConfigError({ message: "load config", cause }),
        ),
      )

      return { load }
    }),
  )
}

/** Tokenize user command strings into match patterns, mapping failures to ConfigError. */
const toPatterns = (commands: ReadonlyArray<string> | undefined, name: string) =>
  commands === undefined
    ? Effect.succeed(undefined)
    : Effect.forEach(commands, (command) =>
        Effect.try({
          try: () => commandPattern(command),
          catch: (cause) =>
            new ConfigError({ message: `invalid command in ${name}: ${command}`, cause }),
        }),
      )

const mergeConfig = (
  base: CachedRunConfig,
  input: {
    binary?: string | undefined
    cacheDir?: string | undefined
    ttl?: string | undefined
    commands?: ReadonlyArray<CommandPattern> | undefined
    summary?: { maxErrorLines?: number | undefined; quiet?: boolean | undefined } | undefined
  },
): CachedRunConfig => ({
  binary: input.binary ?? base.binary,
  cacheDir: input.cacheDir ?? base.cacheDir,
  ttl: input.ttl ?? base.ttl,
  commands: input.commands ?? base.commands,
  summary: {
    maxErrorLines: input.summary?.maxErrorLines ?? base.summary.maxErrorLines,
    quiet: input.summary?.quiet ?? base.summary.quiet,
  },
})
