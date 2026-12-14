export interface Cluster {
  count(key: string): Promise<number>
  increment(key: string, by: number, ttlMs: number): Promise<number>
  forget(key: string): Promise<void>
  publish(channel: string, message?: string): Promise<void>
  /** `missed` is called when this instance may have missed messages of the channel: its connection dropped and came back. */
  subscribe(channel: string, listener: (message: string) => void, missed?: () => void): () => void
}
