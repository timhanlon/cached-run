import { describe, expect, it } from "vitest"
import { matchCommand } from "../src/command/matcher.js"

describe("matchCommand", () => {
  const patterns = [
    { name: "pnpm typecheck", argv: ["pnpm", "--filter", "*", "typecheck"] },
    { name: "npm test", argv: ["npm", "test"] },
  ]

  it("matches wildcard segment and captures it", () => {
    const result = matchCommand(
      ["pnpm", "--filter", "@app/web", "typecheck"],
      patterns,
    )
    expect(result.kind).toBe("matched")
    if (result.kind === "matched") {
      expect(result.pattern.name).toBe("pnpm typecheck")
      expect(result.captures).toEqual(["@app/web"])
    }
  })

  it("captures every wildcard left to right", () => {
    const result = matchCommand(
      ["pnpm", "--filter", "@app/web", "exec", "vitest", "run"],
      [{ name: "pnpm exec", argv: ["pnpm", "--filter", "*", "exec", "*", "run"] }],
    )
    expect(result.kind).toBe("matched")
    if (result.kind === "matched") {
      expect(result.captures).toEqual(["@app/web", "vitest"])
    }
  })

  it("returns unmatched (no captures) when argv length differs", () => {
    expect(matchCommand(["pnpm", "typecheck"], patterns).kind).toBe("unmatched")
  })

  it("prefers more specific patterns", () => {
    const specific = [
      { name: "app typecheck", argv: ["pnpm", "--filter", "@app/web", "typecheck"] },
      { name: "any typecheck", argv: ["pnpm", "--filter", "*", "typecheck"] },
    ]
    const result = matchCommand(
      ["pnpm", "--filter", "@app/web", "typecheck"],
      specific,
    )
    expect(result.kind).toBe("matched")
    if (result.kind === "matched") {
      expect(result.pattern.name).toBe("app typecheck")
      expect(result.captures).toEqual([])
    }
  })
})
