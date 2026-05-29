import { Schema } from "effect"

export class ConfigError extends Schema.TaggedErrorClass<ConfigError>()("ConfigError", {
  message: Schema.String,
  cause: Schema.optional(Schema.Defect),
}) {}

export class HookInputError extends Schema.TaggedErrorClass<HookInputError>()("HookInputError", {
  message: Schema.String,
}) {}

export class CommandParseError extends Schema.TaggedErrorClass<CommandParseError>()("CommandParseError", {
  message: Schema.String,
}) {}

export class CommandMatchError extends Schema.TaggedErrorClass<CommandMatchError>()("CommandMatchError", {
  message: Schema.String,
}) {}

export class CliUsageError extends Schema.TaggedErrorClass<CliUsageError>()("CliUsageError", {
  message: Schema.String,
}) {}

export class CacheError extends Schema.TaggedErrorClass<CacheError>()("CacheError", {
  message: Schema.String,
  cause: Schema.optional(Schema.Defect),
}) {}

export class GitError extends Schema.TaggedErrorClass<GitError>()("GitError", {
  message: Schema.String,
  cause: Schema.optional(Schema.Defect),
}) {}

export class ProcessError extends Schema.TaggedErrorClass<ProcessError>()("ProcessError", {
  message: Schema.String,
  cause: Schema.optional(Schema.Defect),
}) {}

export class FileSystemError extends Schema.TaggedErrorClass<FileSystemError>()("FileSystemError", {
  message: Schema.String,
  cause: Schema.optional(Schema.Defect),
}) {}

export const CachedRunError = Schema.Union([
  ConfigError,
  HookInputError,
  CommandParseError,
  CommandMatchError,
  CliUsageError,
  CacheError,
  GitError,
  ProcessError,
  FileSystemError,
])

export type CachedRunError = typeof CachedRunError.Type

export const ExpectedCliError = Schema.Union([
  CommandParseError,
  CommandMatchError,
  CliUsageError,
])

export type ExpectedCliError = typeof ExpectedCliError.Type
