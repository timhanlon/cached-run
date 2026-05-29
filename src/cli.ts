#!/usr/bin/env node
import { NodeRuntime } from "@effect/platform-node"
import * as Effect from "effect/Effect"
import { runCli } from "./cli/app.js"
import { AppLayer } from "./layers.js"

const program = runCli(process.argv.slice(2)).pipe(
  Effect.provide(AppLayer),
  Effect.catch((error) =>
    Effect.gen(function* () {
      yield* Effect.sync(() => console.error(String(error)))
      process.exitCode = 1
    }),
  ),
)

NodeRuntime.runMain(program)
