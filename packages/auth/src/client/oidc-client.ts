import { createRemoteJWKSet } from 'jose'
import { customFetch }        from 'jose'
import { jwtVerify }          from 'jose'
import { z }                  from 'zod'

/** Who a context is to auth, and where it is: one client of one application. */
export type OidcClientSettings = {
  /** The application's issuer, as its OpenID configuration says it: `https://backoffice.example.com/auth/api`. */
  issuer: string,
  clientId: string,
  clientSecret: string,
  /** Where auth sends the browser back with its code: one of the client's redirect URIs. */
  redirectUri: string,
  /** Where auth sends the browser once signed out: one of the client's post-logout redirect URIs. */
  postLogoutRedirectUri?: string,
  /** What the id_token tells: `openid email profile` unless said. */
  scope?: string,
  /** How it calls auth: `fetch` unless said, as a test that answers in its process. */
  fetch?: (request: Request) => Promise<Response>,
}

/** Who auth says signed in: its id is auth's `sub`, and its email a copy, never how to find it. */
export type OidcUser = { id: string, email: string | null, emailVerified: boolean, name: string }

/** Where to send the browser, and the value of the cookie that keeps the sign-in until it comes back. */
export type OidcSignInStarted = { redirectTo: string, pending: string, maxAgeSeconds: number }

/** Who signed in, the id_token to sign out with later, and where in the context to go. */
export type OidcSignedIn = { user: OidcUser, idToken: string, returnTo: string }

/** Whose sessions auth says to end: those opened until a moment. */
export type OidcLogout = { userId: string, signedInUntil: Date }

/** The callback's query, as the browser came back with it. */
export type OidcCallbackQuery = Record<string, string | undefined>

/** Signing in through auth by OpenID Connect, for a context's backend: it never sees a password. */
export type OidcClient = {
  /** A new sign-in: where in auth to send the browser, and the pending sign-in to keep in a cookie meanwhile. */
  start(options?: { returnTo?: string, loginHint?: string, now?: Date }): Promise<OidcSignInStarted>,
  /** The sign-in the browser came back with, checked whole; null if anything fails, and the code is spent. */
  finish(callback: { query: OidcCallbackQuery, pending: string | null, now?: Date }): Promise<OidcSignedIn | null>,
  /** Who a back-channel logout token signs out; null if auth did not sign it for this client. */
  verifyLogout(input: { logoutToken: string, now?: Date }): Promise<OidcLogout | null>,
  /** Where to send the browser to sign out of auth too, with the id_token as the hint of who. */
  signOutUrl(input: { idToken: string }): Promise<string>,
}

/** What a client needs of auth's OpenID configuration. */
const METADATA = z.object({
  issuer: z.string(),
  authorization_endpoint: z.string(),
  token_endpoint: z.string(),
  jwks_uri: z.string(),
  end_session_endpoint: z.string(),
})

type Metadata = z.infer<typeof METADATA>

/** What an id_token tells of who signed in, by the scopes asked for. */
const CLAIMS = z.object({
  sub: z.string(),
  // Left out, or null, for a user without one, or without the email scope.
  email: z.string().nullish(),
  email_verified: z.boolean().default(false),
  name: z.string().default(''),
})

/** What a logout token says: whose sessions end, and of which, those until a moment; without it, all until now. */
const LOGOUT_CLAIMS = z.object({
  sub: z.string(),
  events: z.object({ 'http://schemas.openid.net/event/backchannel-logout': z.object({}) }),
  // Never one of an id_token: a logout token has none.
  nonce: z.undefined(),
  signed_in_until: z.number().positive().optional(),
})

/** How long auth has to answer: a hung request never holds a sign-in for long. */
const TIMEOUT_MS = 10_000

const DEFAULT_SCOPE = 'openid email profile'

/** A random value of 32 bytes, as base64url: for state, nonce and the PKCE verifier. */
function randomValue(): string {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url')
}

/** PKCE's S256 challenge of a verifier. */
function challengeOf(verifier: string): string {
  return new Bun.CryptoHasher('sha256').update(verifier).digest('base64url')
}

/** A path of the context to go back to, never another site: `//evil.test` and `/\evil.test` are, to a browser. */
function localPath(returnTo: string | undefined): string {
  return returnTo?.startsWith('/') && !returnTo.startsWith('//') && !returnTo.startsWith('/\\') ? returnTo : '/'
}

/** How long a browser has to go to auth and come back: as auth's own attempts. */
const PENDING_LIFETIME_MS = 10 * 60 * 1000

/** What a sign-in keeps while the browser is at auth: never seen by it, as it travels sealed in a cookie. */
const PENDING = z.object({
  state: z.string(),
  nonce: z.string(),
  codeVerifier: z.string(),
  returnTo: z.string(),
  expiresAt: z.number(),
})

type PendingSignIn = z.infer<typeof PENDING>

/** AES-GCM's nonce, 12 bytes. */
const IV_BYTES = 12

/** What tells these keys apart from any other made from the same secret. */
const KEY_INFO = new TextEncoder().encode('newt-auth-client pending sign-in')

/**
 * The key that seals pending sign-ins, made from the client's secret: only its backend has it (auth keeps only its hash),
 * so no one else can make or read one, and there is no other secret to set.
 */
async function keyOf(clientSecret: string): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(clientSecret), 'HKDF', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: KEY_INFO },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

/** A pending sign-in, encrypted and signed for one client: a cookie's value. */
async function seal(pending: PendingSignIn, { clientId, clientSecret }: { clientId: string, clientSecret: string }): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES))
  const plain = new TextEncoder().encode(JSON.stringify(pending))
  const key = await keyOf(clientSecret)
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(clientId) }, key, plain)
  return Buffer.concat([iv, new Uint8Array(sealed)]).toString('base64url')
}

/** The pending sign-in of a cookie's value, if this client sealed it; null if anyone touched it or it is not one. */
async function unseal(value: string, { clientId, clientSecret }: { clientId: string, clientSecret: string }): Promise<PendingSignIn | null> {
  const bytes = Buffer.from(value, 'base64url')
  // A tag of 16 bytes at least, after the nonce: anything shorter is no sealed value.
  if (bytes.length <= IV_BYTES + 16 || value.length > 2048) {
    return null
  }
  try {
    const key = await keyOf(clientSecret)
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytes.subarray(0, IV_BYTES), additionalData: new TextEncoder().encode(clientId) },
      key,
      bytes.subarray(IV_BYTES),
    )
    const parsed = PENDING.safeParse(JSON.parse(new TextDecoder().decode(plain)))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

/** A client of one application of auth: its configuration and keys are asked once, and again after a failure. */
export function oidcClient(settings: OidcClientSettings): OidcClient {
  const { issuer, clientId, clientSecret, redirectUri, postLogoutRedirectUri, scope = DEFAULT_SCOPE } = settings
  const send = settings.fetch ?? ((request: Request) => fetch(request))
  const secrets = { clientId, clientSecret }

  let discovered: Promise<Metadata> | null = null
  let keys: ReturnType<typeof createRemoteJWKSet> | null = null

  function metadata(): Promise<Metadata> {
    if (!discovered) {
      discovered = discover()
      // A failure is not kept: the next sign-in asks again.
      discovered.catch(() => (discovered = null))
    }
    return discovered
  }

  async function discover(): Promise<Metadata> {
    const response = await send(new Request(`${issuer}/.well-known/openid-configuration`, { signal: AbortSignal.timeout(TIMEOUT_MS) }))
    if (!response.ok) {
      throw new Error(`auth answered ${response.status} to the OpenID configuration of ${issuer}`)
    }
    const found = METADATA.parse(await response.json())
    // OpenID Connect Discovery §4.3: the configuration must be of the issuer asked.
    if (found.issuer !== issuer) {
      throw new Error(`auth gave the OpenID configuration of ${found.issuer}, not of ${issuer}`)
    }
    return found
  }

  async function authKeys(): Promise<ReturnType<typeof createRemoteJWKSet>> {
    const { jwks_uri } = await metadata()
    keys ??= createRemoteJWKSet(new URL(jwks_uri), {
      timeoutDuration: TIMEOUT_MS,
      [customFetch]: (url, options) => send(new Request(url, options as RequestInit)),
    })
    return keys
  }

  /** The id_token auth gives for a code, proving the client with its secret (client_secret_basic); null if it refuses. */
  async function redeem(code: string, codeVerifier: string): Promise<string | null> {
    const { token_endpoint } = await metadata()
    // Each half is form-urlencoded first (RFC 6749 §2.3.1).
    const credentials = Buffer.from(`${encodeURIComponent(clientId)}:${encodeURIComponent(clientSecret)}`).toString('base64')
    const response = await send(new Request(token_endpoint, {
      method: 'POST',
      headers: { 'authorization': `Basic ${credentials}`, 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: redirectUri, code_verifier: codeVerifier }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }))
    if (!response.ok) {
      return null
    }
    const { id_token } = await response.json() as { id_token?: unknown }
    return typeof id_token === 'string' ? id_token : null
  }

  /** Who an id_token says signed in, checked as OpenID Connect Core §3.1.3.7 says; null if anything fails. */
  async function userOf(idToken: string, nonce: string, now: Date): Promise<OidcUser | null> {
    try {
      const { payload } = await jwtVerify(idToken, await authKeys(), {
        issuer,
        audience: clientId,
        algorithms: ['RS256'],
        // An id_token, never an access token (at+jwt).
        typ: 'JWT',
        requiredClaims: ['exp', 'iat', 'sub'],
        currentDate: now,
      })
      // With more than one audience, the one it was given to must be this client (§3.1.3.7, rule 4).
      const givenToThisClient = !Array.isArray(payload.aud) || payload.azp === clientId
      if (payload.nonce !== nonce || !givenToThisClient) {
        return null
      }
      const { sub, email, email_verified, name } = CLAIMS.parse(payload)
      return { id: sub, email: email ?? null, emailVerified: email_verified, name }
    } catch {
      return null
    }
  }

  return {
    async start({ returnTo, loginHint, now = new Date() } = {}) {
      const { authorization_endpoint } = await metadata()
      const pending = {
        state: randomValue(),
        nonce: randomValue(),
        codeVerifier: randomValue(),
        returnTo: localPath(returnTo),
        expiresAt: now.getTime() + PENDING_LIFETIME_MS,
      }
      const query = new URLSearchParams({
        response_type: 'code',
        client_id: clientId,
        redirect_uri: redirectUri,
        scope,
        state: pending.state,
        nonce: pending.nonce,
        code_challenge: challengeOf(pending.codeVerifier),
        code_challenge_method: 'S256',
        ...loginHint ? { login_hint: loginHint } : {},
      })
      return {
        redirectTo: `${authorization_endpoint}?${query}`,
        pending: await seal(pending, secrets),
        maxAgeSeconds: PENDING_LIFETIME_MS / 1000,
      }
    },

    async finish({ query, pending: sealed, now = new Date() }) {
      // The state in the cookie, not only in the address: a link with someone else's code signs no one in here.
      const pending = sealed === null ? null : await unseal(sealed, secrets)
      if (!pending || pending.expiresAt <= now.getTime() || query.state !== pending.state) {
        return null
      }
      // RFC 9207: auth says who it is, so a code of another issuer is never sent to this one.
      if (query.iss !== issuer || query.error !== undefined || !query.code) {
        return null
      }
      const idToken = await redeem(query.code, pending.codeVerifier)
      const user = idToken === null ? null : await userOf(idToken, pending.nonce, now)
      return idToken !== null && user !== null ? { user, idToken, returnTo: pending.returnTo } : null
    },

    async verifyLogout({ logoutToken, now = new Date() }) {
      try {
        // OpenID Connect Back-Channel Logout §2.6: signed by auth, for this client, alive, and of a logout.
        const { payload } = await jwtVerify(logoutToken, await authKeys(), {
          issuer,
          audience: clientId,
          algorithms: ['RS256'],
          typ: 'logout+jwt',
          requiredClaims: ['exp', 'iat', 'jti', 'sub'],
          currentDate: now,
        })
        const { sub, signed_in_until } = LOGOUT_CLAIMS.parse(payload)
        return { userId: sub, signedInUntil: signed_in_until === undefined ? now : new Date(Math.round(signed_in_until * 1000)) }
      } catch {
        return null
      }
    },

    async signOutUrl({ idToken }) {
      const { end_session_endpoint } = await metadata()
      const query = new URLSearchParams({
        id_token_hint: idToken,
        client_id: clientId,
        ...postLogoutRedirectUri ? { post_logout_redirect_uri: postLogoutRedirectUri } : {},
      })
      return `${end_session_endpoint}?${query}`
    },
  }
}
