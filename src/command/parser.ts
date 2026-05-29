import type { CommandArgv, CommandPattern, ParseResult } from "../domain/types.js"

/** Single pipe to common output slicers agents use after verification commands. */
const OUTPUT_TRUNCATION_PIPE =
  /\s+(?:2>&1\s+)?\|\s+(tail|head|grep)(?:\s+.*)?$/i

const UNSUPPORTED =
  /(?:^|[\s;])(?:[A-Za-z_][A-Za-z0-9_]*=|\(|\)|`|\$\(|\|\||&&|>>?|<<?|\||&\s|;\s*&)/
const WATCH_OR_LONG_RUNNING =
  /\b(--watch|dev|serve|start|watch)\b/
const MUTATING =
  /\b(npm\s+(i|install|ci|publish)|pnpm\s+(add|i|install|ci)|yarn\s+(add|install)|git\s+(commit|push|pull|merge|rebase|checkout|reset|stash)|prisma\s+migrate|db\s+(push|migrate)|deploy)\b/i
const ALREADY_WRAPPED = /^\s*cached-run\s+run\b/

export const parseCommandString = (input: string): ParseResult => {
  const trimmed = input.trim()
  if (trimmed.length === 0) return { kind: "pass", reason: "empty command" }
  if (ALREADY_WRAPPED.test(trimmed)) return { kind: "pass", reason: "already wrapped with cached-run run" }

  const piped = splitOutputTruncationPipe(trimmed)
  if (piped !== undefined) {
    const inner = parseSimpleCommand(piped.core)
    if (inner.kind === "parsed") {
      return { ...inner, pipeSuffix: piped.suffix }
    }
    return inner
  }

  return parseSimpleCommand(trimmed)
}

const splitOutputTruncationPipe = (
  trimmed: string,
): { readonly core: string; readonly suffix: string } | undefined => {
  const match = OUTPUT_TRUNCATION_PIPE.exec(trimmed)
  if (match?.index === undefined) return undefined
  const core = trimmed.slice(0, match.index).trim()
  if (core.length === 0) return undefined
  const suffix = trimmed.slice(match.index)
  return { core, suffix }
}

const parseSimpleCommand = (trimmed: string): ParseResult => {
  if (UNSUPPORTED.test(trimmed)) return { kind: "pass", reason: "unsupported shell construct" }
  if (WATCH_OR_LONG_RUNNING.test(trimmed)) return { kind: "pass", reason: "watch or long-running command" }
  if (MUTATING.test(trimmed)) return { kind: "pass", reason: "mutating or install command" }

  try {
    const argv = tokenize(trimmed)
    if (argv.length === 0) return { kind: "pass", reason: "no argv" }
    return { kind: "parsed", argv }
  } catch {
    return { kind: "pass", reason: "failed to tokenize command" }
  }
}

const tokenize = (input: string): CommandArgv => {
  const tokens: string[] = []
  let current = ""
  let quote: "'" | '"' | null = null
  let escaped = false

  for (let i = 0; i < input.length; i++) {
    const ch = input[i]!
    if (escaped) {
      current += ch
      escaped = false
      continue
    }
    if (quote !== null) {
      if (ch === "\\" && quote === '"') {
        escaped = true
        continue
      }
      if (ch === quote) {
        quote = null
        continue
      }
      current += ch
      continue
    }
    if (ch === "\\") {
      escaped = true
      continue
    }
    if (ch === "'" || ch === '"') {
      quote = ch
      continue
    }
    if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current)
        current = ""
      }
      continue
    }
    current += ch
  }

  if (quote !== null) throw new Error("unclosed quote")
  if (current.length > 0) tokens.push(current)
  return tokens
}

export const argvToString = (argv: CommandArgv): string => argv.join(" ")

/**
 * Turn a user-written command string (e.g. `"npm run typecheck"`) into an
 * internal match pattern. `*` survives tokenization as a literal segment and
 * acts as the single-segment wildcard the matcher understands. Throws on an
 * empty command or unclosed quote. Unlike `parseCommandString`, this applies no
 * cacheability guards — config patterns are not runtime commands.
 */
export const commandPattern = (command: string): CommandPattern => {
  const argv = tokenize(command)
  if (argv.length === 0) throw new Error(`empty command pattern: ${JSON.stringify(command)}`)
  return { name: command.trim(), argv }
}
