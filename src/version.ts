import { readFileSync } from "node:fs"

// Single source of truth: read the version straight from package.json.
// Resolves to the package root in dev (src/version.ts) and when published
// (dist/version.js), and npm always includes package.json in the tarball.
const pkg = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
) as { version: string }

export const PACKAGE_VERSION: string = pkg.version
