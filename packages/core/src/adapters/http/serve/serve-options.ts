import { HttpRouter }                 from '../../../application/http/router/http-router/http-router'
import type { ContentSecurityPolicy } from '../frontend/content-security-policy'
import type { Hsts }                  from './security-headers'
import type { SecurityHeaders }       from './security-headers'

/** A frontend at a path: a built app's folder, or a server's address, a dev server's, asked for it. */
export type FrontendMount = {
  path: string
  app: string
}

export type ServeOptions = {
  port: number
  routers?: HttpRouter[]
  routes?: Bun.Serve.Routes<undefined, string>
  frontend?: string | FrontendMount[]
  proxy?: Record<string, string>
  development?: boolean
  health?: boolean
  drainMs?: number
  trustProxy?: number
  securityHeaders?: SecurityHeaders | false
  hsts?: Hsts | boolean
  csp?: ContentSecurityPolicy | false
  maxBodyBytes?: number
  idleTimeoutSeconds?: number
}
