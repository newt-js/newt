import { mkdtempSync } from 'node:fs'
import { rmSync }      from 'node:fs'
import { tmpdir }      from 'node:os'
import { join }        from 'node:path'

/** A tab of a Chromium run by a test: what it is told over the DevTools protocol, and what it says back. */
export type Tab = {
  /** A command of the protocol, to this tab: what it answers. */
  send(method: string, params?: Record<string, unknown>): Promise<Record<string, unknown>>
  /** An expression run in the page, awaited: its value, as JSON has it. It throws what the page threw. */
  evaluate<T = unknown>(expression: string): Promise<T>
  /** Loads a URL in it, as one types it: once the browser has it, not once the page is done. */
  navigate(url: string): Promise<void>
  /** What the page threw and nobody caught, as it went: kept until read. */
  readonly thrown: string[]
  close(): Promise<void>
}

/** A Chromium run headless by a test, with no library: its DevTools protocol over Bun's WebSocket. */
export type Chromium = {
  /** A new tab, blank. */
  tab(): Promise<Tab>
  close(): Promise<void>
}

/** How long a command waits for the browser's answer. */
const ANSWER_MS = 5_000

type Message = { id?: number, method?: string, params?: Record<string, unknown>, sessionId?: string, result?: Record<string, unknown>, error?: { message: string } }

/**
 * The Chromium at `path`, run headless with a profile of its own, which holds its temporary files too and is removed as
 * it closes: its DevTools on a port the system gives it, which it says as it starts. Each tab is a target of the
 * browser, driven over one WebSocket.
 */
export async function chromium(path: string): Promise<Chromium> {
  const profile = mkdtempSync(join(tmpdir(), 'chromium-'))
  const started = () => Bun.spawn([
    path,
    '--headless=new',
    '--no-sandbox',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--disable-extensions',
    '--disable-background-networking',
    '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    'about:blank',
  ], { stdout: 'ignore', stderr: 'pipe', env: { ...process.env, TMPDIR: profile } })
  let browser: ReturnType<typeof started> | undefined
  // Gone with its profile, as it closes, or as it fails to start.
  const gone = async () => {
    browser?.kill()
    await browser?.exited
    rmSync(profile, { recursive: true, force: true })
  }
  let socket: WebSocket
  try {
    browser = started()
    socket = new WebSocket(await devToolsOf(browser.stderr))
    await new Promise((resolve, reject) => {
      socket.onopen = resolve
      socket.onerror = reject
    })
  } catch (error) {
    await gone()
    throw error
  }
  let last = 0
  const answers = new Map<number, (message: Message) => void>()
  const listeners = new Map<string, (message: Message) => void>()
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(String(data)) as Message
    if (message.id !== undefined) {
      answers.get(message.id)?.(message)
      answers.delete(message.id)
    } else if (message.sessionId !== undefined) {
      listeners.get(message.sessionId)?.(message)
    }
  }
  const send = (method: string, params: Record<string, unknown> = {}, sessionId?: string) => new Promise<Record<string, unknown>>((resolve, reject) => {
    last += 1
    const id = last
    // Never waited for forever: a browser that does not answer fails the test that asked, saying what it asked.
    const late = setTimeout(() => {
      answers.delete(id)
      reject(new Error(`Chromium never answered ${method} in ${ANSWER_MS} ms`))
    }, ANSWER_MS)
    answers.set(id, ({ result, error }) => {
      clearTimeout(late)
      if (error) {
        reject(new Error(`${method}: ${error.message}`))
      } else {
        resolve(result ?? {})
      }
    })
    socket.send(JSON.stringify({ id, method, params, ...sessionId === undefined ? {} : { sessionId } }))
  })
  return {
    async tab() {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }) as { sessionId: string }
      const thrown: string[] = []
      listeners.set(sessionId, ({ method, params }) => {
        if (method === 'Runtime.exceptionThrown') {
          const { exceptionDetails } = params as { exceptionDetails: { text: string, exception?: { description?: string } } }
          thrown.push(exceptionDetails.exception?.description ?? exceptionDetails.text)
        }
      })
      const to = (method: string, params?: Record<string, unknown>) => send(method, params, sessionId)
      await Promise.all([to('Page.enable'), to('Runtime.enable')])
      return {
        send: to,
        thrown,
        async evaluate<T>(expression: string) {
          const { result, exceptionDetails } = await to('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }) as { result: { value?: unknown }, exceptionDetails?: { text: string, exception?: { description?: string } } }
          if (exceptionDetails) {
            throw new Error(`${expression.slice(0, 80)}: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`)
          }
          return result.value as T
        },
        async navigate(url) {
          const { errorText } = await to('Page.navigate', { url })
          if (errorText) {
            throw new Error(`${url}: ${String(errorText)}`)
          }
        },
        async close() {
          listeners.delete(sessionId)
          await send('Target.closeTarget', { targetId })
        },
      }
    },
    async close() {
      await send('Browser.close').catch(() => {})
      socket.close()
      await gone()
    },
  }
}

/** The WebSocket of a browser's DevTools, as it says it on its standard error as it starts: 10 seconds at most. */
async function devToolsOf(stderr: ReadableStream<Uint8Array>): Promise<string> {
  const reader = stderr.getReader()
  const decoder = new TextDecoder()
  let said = ''
  const deadline = setTimeout(() => void reader.cancel(), 10_000)
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) {
        throw new Error(`Chromium never said where its DevTools are: ${said.slice(-500)}`)
      }
      said += decoder.decode(value, { stream: true })
      const url = /DevTools listening on (ws:\/\/\S+)/.exec(said)?.[1]
      if (url !== undefined) {
        // What it says after, unread, would fill its pipe and stop it.
        void (async () => {
          while (!(await reader.read()).done) {
            // Nothing: read to be dropped.
          }
        })().catch(() => {})
        return url
      }
    }
  } finally {
    clearTimeout(deadline)
  }
}
