/** How long a client has to take it. */
const TIMEOUT_MS = 10_000

/** Whether a client took its logout token (OpenID Connect Back-Channel Logout §2.5). */
export async function sendLogoutToken({ address, token }: { address: string, token: string }): Promise<boolean> {
  try {
    const response = await fetch(address, {
      method: 'POST',
      body: new URLSearchParams({ logout_token: token }),
      redirect: 'error',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    return response.ok
  } catch {
    return false
  }
}
