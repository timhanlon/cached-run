import { describe, expect, it } from "vitest"
import { countErrors, formatRunSummary, isErrorLine } from "../src/output/summary.js"

describe("summary", () => {
  it("does not treat WARN as errors", () => {
    expect(isErrorLine(" WARN  Duplicated imports foo")).toBe(false)
    expect(countErrors(" WARN  something\n exit 0")).toBe(0)
  })

  it("detects typescript errors", () => {
    expect(isErrorLine("apps/app/src/foo.ts:12:7 - error TS2322:")).toBe(true)
  })

  it("does not treat identifiers containing 'error' as errors", () => {
    expect(isErrorLine('Duplicated imports "createError"')).toBe(false)
    expect(isErrorLine("import { errorHandler } from './utils'")).toBe(false)
    expect(isErrorLine("export const ErrorBoundary = () => {}")).toBe(false)
    expect(countErrors('Duplicated imports "createError"')).toBe(0)
  })

  it("omits detail block on success with only warnings", () => {
    const output = [
      "> @acme/app@ typecheck",
      " WARN  Duplicated imports",
    ].join("\n")
    const summary = formatRunSummary({
      mode: "fresh",
      key: "abc",
      exitCode: 0,
      errorsCount: 0,
      durationMs: 1000,
      logPath: ".cache/cached-run/foo.log",
      maxErrorLines: 10,
      output,
      quiet: false,
    })
    expect(summary).not.toContain("First errors:")
    expect(summary).not.toContain("Last output:")
    expect(summary).toContain("errors=0")
  })

  it("shows first errors when count is non-zero", () => {
    const output = "src/a.ts:1:1 - error TS2322: Types are wrong"
    const summary = formatRunSummary({
      mode: "cached",
      key: "abc",
      exitCode: 2,
      errorsCount: 1,
      durationMs: 500,
      logPath: ".cache/cached-run/foo.log",
      maxErrorLines: 5,
      output,
      quiet: false,
    })
    expect(summary).toContain("First errors:")
    expect(summary).toContain("TS2322")
  })
})
