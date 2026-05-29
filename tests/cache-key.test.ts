import { describe, expect, it } from "vitest"
import { computeCacheKey, configFingerprint, labelFromPattern } from "../src/cache/key.js"
import { CacheKey, type SourceState } from "../src/domain/types.js"

const baseSource = (overrides?: Partial<SourceState>): SourceState => ({
  head: "abc",
  trackedDiff: "",
  untrackedFingerprint: "",
  cwd: "/repo",
  ...overrides,
})

describe("computeCacheKey", () => {
  it("is stable for same inputs", () => {
    const input = {
      argv: ["npm", "test"],
      version: "0.1.0",
      configFingerprint: configFingerprint({
        cacheDir: ".cache/cached-run",
        commands: [{ name: "npm test", argv: ["npm", "test"] }],
      }),
      source: baseSource(),
    }
    expect(computeCacheKey(input)).toBe(computeCacheKey(input))
  })

  it("changes when tracked diff changes", () => {
    const a = computeCacheKey({
      argv: ["npm", "test"],
      version: "0.1.0",
      configFingerprint: "cfg",
      source: baseSource({ trackedDiff: "a" }),
    })
    const b = computeCacheKey({
      argv: ["npm", "test"],
      version: "0.1.0",
      configFingerprint: "cfg",
      source: baseSource({ trackedDiff: "b" }),
    })
    expect(a).not.toBe(b)
  })

  it("changes when untracked fingerprint changes", () => {
    const a = computeCacheKey({
      argv: ["npm", "test"],
      version: "0.1.0",
      configFingerprint: "cfg",
      source: baseSource({ untrackedFingerprint: "a.js" }),
    })
    const b = computeCacheKey({
      argv: ["npm", "test"],
      version: "0.1.0",
      configFingerprint: "cfg",
      source: baseSource({ untrackedFingerprint: "b.js" }),
    })
    expect(a).not.toBe(b)
  })
})

describe("labelFromPattern", () => {
  const key = CacheKey("deadbeefdeadbeef")

  it("slugifies the pattern name when there are no captures", () => {
    expect(labelFromPattern("pnpm --filter * typecheck", [], key)).toBe("pnpm-filter-typecheck")
  })

  it("appends each capture, sanitizing @ and /", () => {
    expect(labelFromPattern("pnpm --filter * typecheck", ["@app/web"], key)).toBe(
      "pnpm-filter-typecheck-app-web",
    )
  })

  it("appends multiple captures left to right", () => {
    expect(
      labelFromPattern("pnpm --filter * exec * run", ["@app/web", "vitest"], key),
    ).toBe("pnpm-filter-exec-run-app-web-vitest")
  })

  it("ignores captures that slugify to empty", () => {
    expect(labelFromPattern("npm test", ["@/"], key)).toBe("npm-test")
  })

  it("falls back to the key when nothing slugifies", () => {
    expect(labelFromPattern("***", [], key)).toBe(`cmd-${key}`)
  })
})
