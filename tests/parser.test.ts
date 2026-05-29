import { describe, expect, it } from "vitest"
import { parseCommandString } from "../src/command/parser.js"

describe("parseCommandString", () => {
  it("parses simple commands", () => {
    const r = parseCommandString("pnpm --filter @app/web typecheck")
    expect(r.kind).toBe("parsed")
    if (r.kind === "parsed") {
      expect(r.argv).toEqual(["pnpm", "--filter", "@app/web", "typecheck"])
    }
  })

  it("parses cacheable command before tail pipe", () => {
    const r = parseCommandString("pnpm test | tail -100")
    expect(r.kind).toBe("parsed")
    if (r.kind === "parsed") {
      expect(r.argv).toEqual(["pnpm", "test"])
      expect(r.pipeSuffix).toBe(" | tail -100")
    }
  })

  it("parses 2>&1 before tail", () => {
    const r = parseCommandString("pnpm --filter @acme/app typecheck 2>&1 | head -50")
    expect(r.kind).toBe("parsed")
    if (r.kind === "parsed") {
      expect(r.pipeSuffix).toBe(" 2>&1 | head -50")
    }
  })

  it("passes through non-truncation pipes", () => {
    expect(parseCommandString("pnpm test | jq .").kind).toBe("pass")
  })

  it("passes through &&", () => {
    expect(parseCommandString("pnpm test && echo done").kind).toBe("pass")
  })

  it("passes through env assignments", () => {
    expect(parseCommandString("FOO=bar pnpm test").kind).toBe("pass")
  })

  it("passes through subshells", () => {
    expect(parseCommandString("(cd apps/web && pnpm test)").kind).toBe("pass")
  })

  it("passes already-wrapped commands", () => {
    expect(parseCommandString("cached-run run -- pnpm test").kind).toBe("pass")
  })
})
