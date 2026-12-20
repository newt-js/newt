export const AUTH_CONTEXT_TS = `import { Auth_Context as Newt_Auth_Context } from '@newt-js/auth'
import type { DataPlace } from '@newt-js/core/application'
import type { Platform } from '@newt-js/core/application'

export class Auth_Context extends Newt_Auth_Context {

  static override open(
    platform: Platform,
    place: DataPlace,
  ): Promise<Auth_Context> {
    const site = {
      host: new URL(Bun.env.PUBLIC_URL || 'http://localhost:3000').hostname,
      subdomains: true,
      app: '',
      api: '/auth/api',
    }
    return super.open(platform, place, site)
  }

}
`
