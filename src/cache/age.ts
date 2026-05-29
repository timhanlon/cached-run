import { parseDuration } from "./duration.js"

/** Whole seconds since `ranAtIso`, using wall-clock millis from Effect `Clock`. */
export const cacheAgeSeconds = (ranAtIso: string, nowMillis: number): number =>
  Math.floor((nowMillis - new Date(ranAtIso).getTime()) / 1000)

/** True when an entry's age exceeds `ttl`. An unparseable `ttl` never expires. */
export const cacheEntryExpired = (
  ranAtIso: string,
  nowMillis: number,
  ttl: string,
): boolean => {
  const ttlMs = parseDuration(ttl)
  if (ttlMs === undefined) return false
  return nowMillis - new Date(ranAtIso).getTime() > ttlMs
}
