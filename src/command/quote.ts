/** Quote argv segments for safe Bash execution (zsh/bash glob-safe). */
export const quoteArgv = (argv: ReadonlyArray<string>): string =>
  argv.map(quoteSegment).join(" ")

const needsQuoting = (segment: string): boolean =>
  segment.length === 0 ||
  /[\s'"\\$`!#&|;<>()[\]{}*?~]/.test(segment) ||
  segment.includes("[")

export const quoteSegment = (segment: string): string => {
  if (!needsQuoting(segment)) return segment
  return `'${segment.replace(/'/g, `'\\''`)}'`
}
