import { describe, expect, it } from "vitest"
import { resolveRewriteBinary } from "../src/command/hook-binary.js"

describe("resolveRewriteBinary", () => {
  it("uses node and absolute argv1 by default", () => {
    expect(
      resolveRewriteBinary({ argv1: "/Users/me/proj/node_modules/cached-run/dist/cli.js" }),
    ).toBe("node /Users/me/proj/node_modules/cached-run/dist/cli.js")
  })

  it("honors config override", () => {
    expect(
      resolveRewriteBinary({
        argv1: "/ignored/cli.js",
        configOverride: "pnpm exec cached-run",
      }),
    ).toBe("pnpm exec cached-run")
  })
})
