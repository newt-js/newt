import { HttpRouter }           from '../router/http-router/http-router'
import type { Hsts }            from './security-headers'
import type { SecurityHeaders } from './security-headers'

export type ServeOptions = {
  port: number
  routers?: HttpRouter[]
  routes?: Bun.Serve.Routes<undefined, string>
  proxy?: Record<string, string>
  development?: boolean
  health?: boolean
  drainMs?: number
  trustProxy?: number
  securityHeaders?: SecurityHeaders | false
  hsts?: Hsts | boolean
  maxBodyBytes?: number
  idleTimeoutSeconds?: number
}
