import { createHash } from "node:crypto"
import type { CacheKey, CacheKeyInput } from "../domain/types.js"

export const computeCacheKey = (input: CacheKeyInput): CacheKey => {
  const payload = JSON.stringify({
    argv: input.argv,
    version: input.version,
    config: input.configFingerprint,
    source: {
      head: input.source.head,
      trackedDiff: input.source.trackedDiff,
      untracked: input.source.untrackedFingerprint,
      cwd: input.source.cwd,
    },
  })
  const digest = createHash("sha256").update(payload).digest("hex").slice(0, 16)
  return digest as CacheKey
}

export const configFingerprint = (config: {
  cacheDir: string
  commands: ReadonlyArray<{ name: string; argv: ReadonlyArray<string> }>
}): string =>
  createHash("sha256")
    .update(JSON.stringify({ cacheDir: config.cacheDir, commands: config.commands }))
    .digest("hex")
    .slice(0, 12)

const slugify = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")

export const labelFromPattern = (
  patternName: string,
  captures: ReadonlyArray<string>,
  key: CacheKey,
): string => {
  const base = slugify(patternName)
  const captureSlug = captures.map(slugify).filter((s) => s.length > 0).join("-")
  const slug = [base, captureSlug].filter((s) => s.length > 0).join("-")
  return slug.length > 0 ? slug : `cmd-${key}`
}
