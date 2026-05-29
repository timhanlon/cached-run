import { Schema } from "effect"

export const ClaudeHookInput = Schema.Struct({
  tool_name: Schema.String,
  tool_input: Schema.Struct({
    command: Schema.String,
  }),
})

export type ClaudeHookInput = typeof ClaudeHookInput.Type

export const ClaudeHookRewriteOutput = Schema.Struct({
  hookSpecificOutput: Schema.Struct({
    hookEventName: Schema.Literal("PreToolUse"),
    permissionDecision: Schema.Literal("allow"),
    updatedInput: Schema.Struct({
      command: Schema.String,
    }),
  }),
})

export const CacheEntryMetaSchema = Schema.Struct({
  schemaVersion: Schema.Literal(1),
  command: Schema.Array(Schema.String),
  commandString: Schema.String,
  label: Schema.String,
  key: Schema.String,
  ranAt: Schema.String,
  durationMs: Schema.Number,
  exitCode: Schema.Number,
  errorsCount: Schema.Number,
  log: Schema.String,
})

export const ConfigFileSchema = Schema.Struct({
  binary: Schema.optional(Schema.String),
  cacheDir: Schema.optional(Schema.String),
  ttl: Schema.optional(Schema.String),
  commands: Schema.optional(Schema.Array(Schema.String)),
  summary: Schema.optional(
    Schema.Struct({
      maxErrorLines: Schema.optional(Schema.Number),
      quiet: Schema.optional(Schema.Boolean),
    }),
  ),
})
