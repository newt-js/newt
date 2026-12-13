import { noObservability }    from '../../../domain/observability/no-observability/no-observability'
import type { Observability } from '../../../domain/observability/observability'
import type { Cluster }       from '../../cluster/cluster'
import { MemoryCluster }      from '../../cluster/memory-cluster/memory-cluster'
import { ConsoleLogger }      from '../log/log'
import type { Logger }        from '../log/log'
import { log }                from '../log/log'
import { platformScope }      from '../platform-scope/platform-scope'

export type PlatformOptions = {
  logger?: Logger | undefined
  observability?: Observability | undefined
  /** Shared state across the backend's instances; an in-memory one, for a single instance, unless told. */
  cluster?: Cluster | undefined
}

export class Platform {

  readonly cluster: Cluster

  private loggerInUse: Logger
  private observabilityInUse: Observability

  constructor(options: PlatformOptions = {}) {
    this.loggerInUse = options.logger ?? new ConsoleLogger()
    this.observabilityInUse = options.observability ?? noObservability
    this.cluster = options.cluster ?? new MemoryCluster()
  }

  get logger(): Logger {
    return this.loggerInUse
  }

  get observability(): Observability {
    return this.observabilityInUse
  }

  useLogger(logger: Logger): void {
    this.loggerInUse = logger
  }

  useObservability(observability: Observability): void {
    this.observabilityInUse = observability
  }
}

/** How a platform observes a context's use cases: each runs in its scope, and each warning is said in its log too. */
export function observedBy(platform: Platform): Observability {
  return {
    useCase: (call, run) => platformScope.run(platform, () => platform.observability.useCase(call, run)),
    warn: (message, fields) => {
      platformScope.run(platform, () => log.warn(message, fields))
      platform.observability.warn(message, fields)
    },
  }
}
