import * as Effect from "effect/Effect"
import * as Schema from "effect/Schema"
import { HookInputError } from "../domain/errors.js"
import { ClaudeHookInput, ClaudeHookRewriteOutput } from "../domain/schemas.js"
import { parseJsonString } from "../json.js"
import { rewriteCommand } from "../command/rewrite.js"
import { CachedRunConfigService } from "../services/Config.js"

export const decodeHookInput = (
  raw: string,
): Effect.Effect<typeof ClaudeHookInput.Type, HookInputError> =>
  Effect.gen(function* () {
    const json = yield* parseJsonString(raw).pipe(
      Effect.mapError(() => new HookInputError({ message: "invalid hook input JSON" })),
    )
    return yield* Schema.decodeUnknownEffect(ClaudeHookInput)(json).pipe(
      Effect.mapError((e) => new HookInputError({ message: `invalid hook input: ${e}` })),
    )
  })

const readStdin = Effect.callback<string, HookInputError>((resume) => {
  const chunks: Buffer[] = []
  const onData = (chunk: Buffer) => chunks.push(chunk)
  const onEnd = () => resume(Effect.succeed(Buffer.concat(chunks).toString("utf8")))
  const onError = (e: Error) => resume(Effect.fail(new HookInputError({ message: String(e) })))
  process.stdin.on("data", onData)
  process.stdin.on("end", onEnd)
  process.stdin.on("error", onError)
  return Effect.sync(() => {
    process.stdin.removeListener("data", onData)
    process.stdin.removeListener("end", onEnd)
    process.stdin.removeListener("error", onError)
  })
})

export const hookClaudeProgram = Effect.gen(function* () {
  const raw = yield* readStdin
  if (raw.trim().length === 0) return 0

  const input = yield* decodeHookInput(raw)

  if (input.tool_name !== "Bash") return 0

  const configSvc = yield* CachedRunConfigService
  const config = yield* configSvc.load
  const result = rewriteCommand(input.tool_input.command, config, {
    hookArgv1: process.argv[1],
  })

  if (result.kind === "pass") {
    if (process.env["CACHED_RUN_DEBUG"] === "1") {
      yield* Effect.sync(() => console.error(`[cached-run:hook] pass: ${result.reason}`))
    }
    return 0
  }

  const output = {
    hookSpecificOutput: {
      hookEventName: "PreToolUse" as const,
      permissionDecision: "allow" as const,
      updatedInput: { command: result.command },
    },
  }

  const encoded = yield* Schema.encodeEffect(ClaudeHookRewriteOutput)(output)
  yield* Effect.sync(() => process.stdout.write(`${JSON.stringify(encoded)}\n`))
  return 0
})
