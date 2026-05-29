import type { CachedRunConfig, RewriteResult } from "../domain/types.js"
import { resolveRewriteBinary } from "./hook-binary.js"
import { matchCommand } from "./matcher.js"
import { parseCommandString } from "./parser.js"
import { quoteArgv } from "./quote.js"

export const rewriteCommand = (
  command: string,
  config: CachedRunConfig,
  options?: { readonly hookArgv1?: string | undefined },
): RewriteResult => {
  const parsed = parseCommandString(command)
  if (parsed.kind === "pass") return parsed

  const matched = matchCommand(parsed.argv, config.commands)
  if (matched.kind === "unmatched") {
    return { kind: "pass", reason: "no matching cacheable pattern" }
  }

  const suffix = parsed.pipeSuffix ?? ""
  const binary = resolveRewriteBinary({
    configOverride: config.binary,
    argv1: options?.hookArgv1,
  })
  const wrapped = `${binary} run -- ${quoteArgv(parsed.argv)}${suffix}`
  return { kind: "rewrite", command: wrapped }
}
