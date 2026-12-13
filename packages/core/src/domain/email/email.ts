/** Who an email is from: what is left out is the context's own. */
export type EmailFrom = {
  /** As it is shown: `Shop`. */
  name?: string | undefined
  address?: string | undefined
}

/** An email to send: its text always, and its HTML for who shows it. */
export type EmailMessage = {
  /** One address, or several: each as it is, `ana@example.com`, with no name. */
  to: string | string[]
  from?: EmailFrom | undefined
  subject: string
  text: string
  html?: string | undefined
  replyTo?: string | undefined
}

/** Sends emails. It rejects when one could not be handed over, so that a worker's job tries again. */
export interface EmailSender {
  send(message: EmailMessage): Promise<void>
}
