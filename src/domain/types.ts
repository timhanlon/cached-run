export type CommandArgv = ReadonlyArray<string>

export interface CommandPattern {
  readonly name: string
  readonly argv: ReadonlyArray<string>
}

export interface SummaryOptions {
  readonly maxErrorLines: number
  readonly quiet: boolean
}

export interface CachedRunConfig {
  /** Override hook rewrite invocation (default: node <this-cli-absolute-path>). */
  readonly binary?: string | undefined
  readonly cacheDir: string
  readonly ttl: string
  readonly commands: ReadonlyArray<CommandPattern>
  readonly summary: SummaryOptions
}

export interface SourceState {
  readonly head: string | undefined
  readonly trackedDiff: string
  readonly untrackedFingerprint: string
  readonly cwd: string
}

export interface CacheKeyInput {
  readonly argv: CommandArgv
  readonly version: string
  readonly configFingerprint: string
  readonly source: SourceState
}

export type CacheKey = string & { readonly _tag: "CacheKey" }

export const CacheKey = (value: string): CacheKey => value as CacheKey

export interface CacheEntryMeta {
  readonly schemaVersion: 1
  readonly command: CommandArgv
  readonly commandString: string
  readonly label: string
  readonly key: CacheKey
  readonly ranAt: string
  readonly durationMs: number
  readonly exitCode: number
  readonly errorsCount: number
  readonly log: string
}

export interface CommandResult {
  readonly exitCode: number
  readonly durationMs: number
  readonly stdoutStderr: string
}

export type ParseResult =
  | {
      readonly kind: "parsed"
      readonly argv: CommandArgv
      /** Trailing output pipe preserved in hook rewrite (e.g. ` | tail -100`). */
      readonly pipeSuffix?: string | undefined
    }
  | { readonly kind: "pass"; readonly reason: string }

export type MatchResult =
  | {
      readonly kind: "matched"
      readonly pattern: CommandPattern
      /** argv segments captured by each `*` in the pattern, left to right. */
      readonly captures: ReadonlyArray<string>
    }
  | { readonly kind: "unmatched" }

export type RewriteResult =
  | { readonly kind: "pass"; readonly reason: string }
  | { readonly kind: "rewrite"; readonly command: string }

export interface RunOptions {
  readonly argv: CommandArgv
  readonly force: boolean
  readonly quiet: boolean
  readonly summaryLines: number
}

export interface ExplainResult {
  readonly parse: ParseResult
  readonly match: MatchResult
  readonly rewrite: RewriteResult
  readonly cacheKey?: CacheKey | undefined
  readonly label?: string | undefined
}
