const ERROR_LINE =
  /(?:\berror\b|\bfail(?:ed)?\b|✖|×|\bAssertionError\b|\bTS\d{4,5}\b|\beslint\b)/i

export const isErrorLine = (line: string): boolean => {
  if (/^\s*WARN\b/i.test(line)) return false
  if (/^\s*ℹ\b/.test(line)) return false
  return ERROR_LINE.test(line)
}

export const countErrors = (output: string): number => {
  const lines = output.split("\n")
  return lines.filter((line) => isErrorLine(line)).length
}

export const firstErrorLines = (output: string, maxLines: number): ReadonlyArray<string> => {
  const lines = output.split("\n")
  const picked: string[] = []
  for (const line of lines) {
    if (!isErrorLine(line) && picked.length === 0) continue
    if (isErrorLine(line) || picked.length > 0) {
      picked.push(line)
      if (picked.filter((l) => isErrorLine(l)).length >= maxLines) break
    }
  }
  return picked.slice(0, maxLines * 3)
}

export const lastOutputLines = (output: string, maxLines: number): ReadonlyArray<string> =>
  output
    .split("\n")
    .filter((l) => l.trim().length > 0)
    .slice(-maxLines)

export const formatRunSummary = (options: {
  readonly mode: "fresh" | "cached"
  readonly key: string
  readonly exitCode: number
  readonly errorsCount: number
  readonly durationMs: number
  readonly logPath: string
  readonly ageSeconds?: number | undefined
  readonly maxErrorLines: number
  readonly output: string
  readonly quiet: boolean
}): string => {
  if (options.quiet) {
    return `[cached-run:${options.mode}] key=${options.key} exit=${options.exitCode}\n`
  }

  const age =
    options.mode === "cached" && options.ageSeconds !== undefined
      ? ` age=${options.ageSeconds}s`
      : ""
  const header = `[cached-run:${options.mode}] key=${options.key}${age} exit=${options.exitCode} errors=${options.errorsCount} duration=${options.durationMs}ms`
  const logLine = `LOG: ${options.logPath}`

  let detailBlock = ""
  if (options.errorsCount > 0) {
    const errors = firstErrorLines(options.output, options.maxErrorLines)
    if (errors.length > 0) {
      detailBlock = `\n\nFirst errors:\n${errors.map((l) => `  ${l}`).join("\n")}`
    }
  } else if (options.exitCode !== 0) {
    const tail = lastOutputLines(options.output, options.maxErrorLines)
    if (tail.length > 0) {
      detailBlock = `\n\nLast output:\n${tail.map((l) => `  ${l}`).join("\n")}`
    }
  }

  return `${header}\n${logLine}${detailBlock}\n`
}
