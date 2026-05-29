import { describe, expect, it } from "vitest"
import { computeCacheKey } from "../src/cache/key.js"
import {
  formatUntrackedFingerprint,
  parseUntrackedPaths,
} from "../src/cache/untracked-fingerprint.js"
import type { SourceState } from "../src/domain/types.js"

describe("parseUntrackedPaths", () => {
  it("parses null-separated paths and sorts them", () => {
    expect(parseUntrackedPaths("b.ts\0a.ts\0")).toEqual(["a.ts", "b.ts"])
  })

  it("returns empty array for empty input", () => {
    expect(parseUntrackedPaths("")).toEqual([])
  })
})

describe("formatUntrackedFingerprint", () => {
  it("combines path and content hash, sorted by path", () => {
    const fingerprint = formatUntrackedFingerprint([
      { path: "b.ts", hash: "bbb" },
      { path: "a.ts", hash: "aaa" },
    ])
    expect(fingerprint).toBe("a.ts\taaa\nb.ts\tbbb")
  })

  it("is stable for identical content", () => {
    const entries = [{ path: "foo.ts", hash: "deadbeef" }]
    expect(formatUntrackedFingerprint(entries)).toBe(
      formatUntrackedFingerprint(entries),
    )
  })

  it("changes when content hash changes", () => {
    const before = formatUntrackedFingerprint([{ path: "foo.ts", hash: "aaa" }])
    const after = formatUntrackedFingerprint([{ path: "foo.ts", hash: "bbb" }])
    expect(before).not.toBe(after)
  })

  it("changes when paths are added, removed, or renamed", () => {
    const one = formatUntrackedFingerprint([{ path: "a.ts", hash: "1" }])
    const two = formatUntrackedFingerprint([
      { path: "a.ts", hash: "1" },
      { path: "b.ts", hash: "2" },
    ])
    const renamed = formatUntrackedFingerprint([{ path: "c.ts", hash: "1" }])
    expect(one).not.toBe(two)
    expect(one).not.toBe(renamed)
  })
})

describe("computeCacheKey with untracked content", () => {
  const baseSource = (untrackedFingerprint: string): SourceState => ({
    head: "abc",
    trackedDiff: "",
    untrackedFingerprint,
    cwd: "/repo",
  })

  const keyFor = (untrackedFingerprint: string) =>
    computeCacheKey({
      argv: ["npm", "test"],
      version: "0.1.0",
      configFingerprint: "cfg",
      source: baseSource(untrackedFingerprint),
    })

  it("changes when untracked file content changes", () => {
    const before = keyFor(formatUntrackedFingerprint([{ path: "foo.ts", hash: "aaa" }]))
    const after = keyFor(formatUntrackedFingerprint([{ path: "foo.ts", hash: "bbb" }]))
    expect(before).not.toBe(after)
  })

  it("is stable for identical untracked content", () => {
    const fingerprint = formatUntrackedFingerprint([{ path: "foo.ts", hash: "aaa" }])
    expect(keyFor(fingerprint)).toBe(keyFor(fingerprint))
  })
})
