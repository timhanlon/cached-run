import { expect, it } from "@effect/vitest"
import * as Cause from "effect/Cause"
import * as Effect from "effect/Effect"
import * as Exit from "effect/Exit"
import * as Option from "effect/Option"
import { describe } from "vitest"
import { decodeHookInput } from "../src/programs/hook.js"

describe("decodeHookInput", () => {
  it.effect("returns HookInputError for malformed JSON", () =>
    Effect.gen(function* () {
      const exit = yield* Effect.exit(decodeHookInput("{not json"))
      expect(Exit.isFailure(exit)).toBe(true)
      if (Exit.isFailure(exit)) {
        const error = Cause.findErrorOption(exit.cause)
        expect(Option.isSome(error)).toBe(true)
        if (Option.isSome(error)) {
          expect(error.value._tag).toBe("HookInputError")
          expect(error.value.message).toContain("invalid hook input JSON")
        }
      }
    }),
  )

  it.effect("returns HookInputError for JSON that fails schema decode", () =>
    Effect.gen(function* () {
      const exit = yield* Effect.exit(decodeHookInput(JSON.stringify({ tool_name: "Bash" })))
      expect(Exit.isFailure(exit)).toBe(true)
      if (Exit.isFailure(exit)) {
        const error = Cause.findErrorOption(exit.cause)
        expect(Option.isSome(error)).toBe(true)
        if (Option.isSome(error)) {
          expect(error.value._tag).toBe("HookInputError")
          expect(error.value.message).toContain("invalid hook input")
        }
      }
    }),
  )
})
