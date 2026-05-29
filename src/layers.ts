import * as Layer from "effect/Layer"
import { NodeServices } from "@effect/platform-node"
import { CacheStore } from "./services/CacheStore.js"
import { CommandRunner } from "./services/CommandRunner.js"
import { CachedRunConfigService } from "./services/Config.js"
import { GitService } from "./services/Git.js"

const ServicesLayer = Layer.mergeAll(
  CachedRunConfigService.layer,
  GitService.layer,
  CacheStore.layer,
  CommandRunner.layer,
)

/** App services with Node platform implementations (FileSystem, Path, ChildProcessSpawner, …). */
export const AppLayer = Layer.provideMerge(ServicesLayer, NodeServices.layer)
