import { describe, expect, it } from "vitest"
import { quoteArgv } from "../src/command/quote.js"

describe("quoteArgv", () => {
  it("quotes brackets for glob safety", () => {
    expect(quoteArgv(["pnpm", "--filter", "@app/[web]", "typecheck"])).toBe(
      "pnpm --filter '@app/[web]' typecheck",
    )
  })

  it("leaves simple segments unquoted", () => {
    expect(quoteArgv(["npm", "test"])).toBe("npm test")
  })
})
