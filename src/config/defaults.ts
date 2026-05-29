import type { CachedRunConfig } from "../domain/types.js"
import { commandPattern } from "../command/parser.js"

export const defaultConfig = (): CachedRunConfig => ({
  cacheDir: ".cache/cached-run",
  ttl: "5m",
  commands: [
    "pnpm --filter * typecheck",
    "pnpm --filter * test",
    "pnpm --filter * exec vitest run",
    "npm test",
    "npm run typecheck",
    "cargo check",
  ].map(commandPattern),
  summary: {
    maxErrorLines: 10,
    quiet: false,
  },
})
