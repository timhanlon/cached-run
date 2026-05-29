import { describe, expect, it } from "vitest"
import { parseDuration } from "../src/cache/duration.js"

describe("parseDuration", () => {
  it("parses each supported unit into milliseconds", () => {
    expect(parseDuration("30s")).toBe(30_000)
    expect(parseDuration("5m")).toBe(300_000)
    expect(parseDuration("2h")).toBe(7_200_000)
    expect(parseDuration("7d")).toBe(604_800_000)
  })

  it("trims surrounding whitespace", () => {
    expect(parseDuration("  5m  ")).toBe(300_000)
  })

  it("returns undefined for unparseable input", () => {
    expect(parseDuration("forever")).toBeUndefined()
    expect(parseDuration("5")).toBeUndefined()
    expect(parseDuration("5w")).toBeUndefined()
    expect(parseDuration("")).toBeUndefined()
  })
})
