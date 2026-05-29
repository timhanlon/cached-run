export const parseUntrackedPaths = (raw: string): ReadonlyArray<string> => {
  if (raw.length === 0) return []
  return raw.split("\0").filter(Boolean).sort()
}

export const formatUntrackedFingerprint = (
  entries: ReadonlyArray<{ readonly path: string; readonly hash: string }>,
): string =>
  entries
    .slice()
    .sort((a, b) => a.path.localeCompare(b.path))
    .map(({ path, hash }) => `${path}\t${hash}`)
    .join("\n")
