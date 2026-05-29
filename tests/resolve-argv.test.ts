import { describe, expect, it } from "vitest"
import { argvAfterDoubleDash, resolveSubcommandArgv } from "../src/command/resolve-argv.js"

describe("resolveSubcommandArgv", () => {
  it("uses parsed argv when present", () => {
    expect(resolveSubcommandArgv("run", ["npm", "test"], ["run", "npm", "test"])).toEqual([
      "npm",
      "test",
    ])
  })

  it("recovers argv after -- for run subcommand", () => {
    const raw = ["run", "--", "pnpm", "--filter", "@acme/app", "typecheck"]
    expect(resolveSubcommandArgv("run", [], raw)).toEqual([
      "pnpm",
      "--filter",
      "@acme/app",
      "typecheck",
    ])
  })

  it("recovers argv with run flags before --", () => {
    const raw = ["run", "--force", "--", "pnpm", "test"]
    expect(argvAfterDoubleDash("run", raw)).toEqual(["pnpm", "test"])
  })
})
