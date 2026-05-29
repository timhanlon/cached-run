import type { CachedRunConfig } from "../domain/types.js"

export type CachedRunConfigInput = {
  binary?: string | undefined
  cacheDir?: string | undefined
  ttl?: string | undefined
  /** Commands to cache, written as shell strings (e.g. `"npm run typecheck"`). */
  commands?: ReadonlyArray<string> | undefined
  summary?: Partial<CachedRunConfig["summary"]> | undefined
}

export const defineConfig = (input: CachedRunConfigInput): CachedRunConfigInput => input
