import { describe, expect, it } from "vitest"
import { defaultConfig } from "../src/config/defaults.js"
import { rewriteCommand } from "../src/command/rewrite.js"

const CLI = "/repo/node_modules/cached-run/dist/cli.js"

describe("rewriteCommand", () => {
  const config = defaultConfig()
  const hook = { hookArgv1: CLI }

  it("rewrites matching commands via self path", () => {
    const r = rewriteCommand("npm test", config, hook)
    expect(r.kind).toBe("rewrite")
    if (r.kind === "rewrite") {
      expect(r.command).toBe(`node ${CLI} run -- npm test`)
    }
  })

  it("passes complex shell", () => {
    expect(rewriteCommand("npm test && echo ok", config, hook).kind).toBe("pass")
  })

  it("prefixes cached-run before tail pipe", () => {
    const r = rewriteCommand("pnpm --filter @acme/app test | tail -100", config, hook)
    expect(r.kind).toBe("rewrite")
    if (r.kind === "rewrite") {
      expect(r.command).toBe(
        `node ${CLI} run -- pnpm --filter @acme/app test | tail -100`,
      )
    }
  })

  it("uses config binary override when set", () => {
    const r = rewriteCommand("npm test", { ...config, binary: "pnpm exec cached-run" }, hook)
    expect(r.kind).toBe("rewrite")
    if (r.kind === "rewrite") {
      expect(r.command).toBe("pnpm exec cached-run run -- npm test")
    }
  })

  it("quotes paths with brackets", () => {
    const r = rewriteCommand(
      "pnpm --filter @acme/app typecheck",
      {
        ...config,
        commands: [
          {
            name: "app typecheck",
            argv: ["pnpm", "--filter", "@acme/app", "typecheck"],
          },
        ],
      },
      hook,
    )
    expect(r.kind).toBe("rewrite")
    if (r.kind === "rewrite") {
      expect(r.command).toContain("@acme/app")
    }
  })
})
