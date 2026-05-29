/** Parse a duration like `"5m"`, `"2h"`, `"7d"`, or `"30s"` into milliseconds. */
export const parseDuration = (value: string): number | undefined => {
  const match = /^(\d+)([dhms])$/.exec(value.trim())
  if (!match) return undefined
  const n = Number(match[1])
  const unit = match[2]
  const multipliers: Record<string, number> = {
    d: 86_400_000,
    h: 3_600_000,
    m: 60_000,
    s: 1000,
  }
  const mult = unit !== undefined ? multipliers[unit] : undefined
  return mult !== undefined ? n * mult : undefined
}
