import { expect, it } from "@effect/vitest"
import * as Clock from "effect/Clock"
import * as Effect from "effect/Effect"
import { TestClock } from "effect/testing"
import { describe } from "vitest"
import { cacheAgeSeconds, cacheEntryExpired } from "../src/cache/age.js"

const cacheAgeFromClock = (ranAtIso: string) =>
  Effect.gen(function* () {
    const now = yield* Clock.currentTimeMillis
    return cacheAgeSeconds(ranAtIso, now)
  })

describe("cacheAgeSeconds", () => {
  it("floors whole seconds between ranAt ISO and now", () => {
    const ranAt = "2026-01-15T10:00:00.000Z"
    const now = new Date("2026-01-15T10:02:30.500Z").getTime()
    expect(cacheAgeSeconds(ranAt, now)).toBe(150)
  })

  it.effect("uses Effect Clock for now", () =>
    Effect.gen(function* () {
      const ranAt = "2026-01-15T10:00:00.000Z"
      const now = new Date("2026-01-15T10:02:30.500Z").getTime()
      yield* TestClock.setTime(now)
      const age = yield* cacheAgeFromClock(ranAt)
      expect(age).toBe(150)
    }),
  )
})

describe("cacheEntryExpired", () => {
  const ranAt = "2026-01-15T10:00:00.000Z"
  const at = (iso: string) => new Date(iso).getTime()

  it("is false within the ttl window", () => {
    expect(cacheEntryExpired(ranAt, at("2026-01-15T10:04:00.000Z"), "5m")).toBe(false)
  })

  it("is true once age exceeds the ttl", () => {
    expect(cacheEntryExpired(ranAt, at("2026-01-15T10:06:00.000Z"), "5m")).toBe(true)
  })

  it("never expires when ttl is unparseable", () => {
    expect(cacheEntryExpired(ranAt, at("2030-01-01T00:00:00.000Z"), "forever")).toBe(false)
  })
})
