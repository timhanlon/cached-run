/**
 * Effect CLI puts `--` trailing operands on the root command, not the subcommand.
 * Recover the intended argv for `run` / `explain` from raw process args.
 */
export const argvAfterDoubleDash = (
  subcommand: string,
  rawArgv: ReadonlyArray<string>,
): ReadonlyArray<string> => {
  const subIdx = rawArgv.indexOf(subcommand)
  if (subIdx === -1) return []

  const dashIdx = rawArgv.indexOf("--", subIdx + 1)
  if (dashIdx === -1) return []

  return rawArgv.slice(dashIdx + 1)
}

export const resolveSubcommandArgv = (
  subcommand: string,
  parsedArgv: ReadonlyArray<string>,
  rawArgv: ReadonlyArray<string>,
): ReadonlyArray<string> =>
  parsedArgv.length > 0 ? parsedArgv : argvAfterDoubleDash(subcommand, rawArgv)
