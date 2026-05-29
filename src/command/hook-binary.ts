import { fileURLToPath } from "node:url"
import { quoteSegment } from "./quote.js"

/**
 * How the Claude hook should invoke cached-run in rewritten Bash commands.
 * Uses the same absolute script path as this process (argv[1]) so PATH is not required.
 */
export const resolveRewriteBinary = (options?: {
  readonly configOverride?: string | undefined
  readonly argv1?: string | undefined
}): string => {
  if (options?.configOverride !== undefined && options.configOverride.length > 0) {
    return options.configOverride
  }

  const script = options?.argv1 ?? process.argv[1]
  if (script !== undefined && script.length > 0) {
    return `node ${quoteSegment(script)}`
  }

  if (typeof import.meta.url === "string") {
    return `node ${quoteSegment(fileURLToPath(import.meta.url))}`
  }

  return "cached-run"
}
