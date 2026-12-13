import type { EmailAdapter } from '../../../application/data/data'
import { MemoryEmail }       from '../../../application/email/email'
// --------------------------------------------------------
export { MemoryEmail }       from '../../../application/email/email'

/** A context's emails kept in memory, configured or not: none goes out. */
export function memoryEmail(): EmailAdapter {
  return { open: async () => new MemoryEmail() }
}
