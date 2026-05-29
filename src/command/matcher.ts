import type { CommandArgv, CommandPattern, MatchResult } from "../domain/types.js"

const specificity = (pattern: CommandPattern): number => pattern.argv.filter((s) => s !== "*").length

export const matchCommand = (
  argv: CommandArgv,
  patterns: ReadonlyArray<CommandPattern>,
): MatchResult => {
  const sorted = [...patterns].sort((a, b) => specificity(b) - specificity(a))
  for (const pattern of sorted) {
    const captures = matchesPattern(argv, pattern.argv)
    if (captures !== undefined) return { kind: "matched", pattern, captures }
  }
  return { kind: "unmatched" }
}

/** Returns the argv segments matched by each `*`, or `undefined` if no match. */
const matchesPattern = (
  argv: CommandArgv,
  pattern: ReadonlyArray<string>,
): ReadonlyArray<string> | undefined => {
  if (argv.length !== pattern.length) return undefined
  const captures: string[] = []
  for (let i = 0; i < pattern.length; i++) {
    const segment = pattern[i]!
    if (segment === "*") {
      captures.push(argv[i]!)
      continue
    }
    if (argv[i] !== segment) return undefined
  }
  return captures
}
