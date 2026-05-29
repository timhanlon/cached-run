import * as Cause from "effect/Cause"
import * as Effect from "effect/Effect"

export const parseJsonString = (raw: string): Effect.Effect<unknown, Cause.UnknownError> =>
  Effect.try({
    try: () => JSON.parse(raw) as unknown,
    catch: (cause) => new Cause.UnknownError(cause, "JSON.parse failed"),
  })
