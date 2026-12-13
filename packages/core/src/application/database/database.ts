import type { Records }      from '../../domain/repository/records'
import type { StoredRow }    from '../../domain/repository/records'
import type { Transactions } from '../../domain/repository/transactions/transactions'

export interface Database extends Transactions {
  readonly outbox: Outbox
  readonly inTransaction: boolean
  afterCommit(fn: () => void): void
  records<Row extends StoredRow>(name: string): Records<Row>
  close(): Promise<void>
}

export interface Outbox {
  add(jobs: Job[]): Promise<void>
  claim(queues: string[], limit: number, worker: string, leaseUntil: string, now: string): Promise<Job[]>
  renew(claimed: Job, leaseUntil: string, now: string): Promise<boolean>
  close(claimed: Job, closing: JobClosing, now: string): Promise<boolean>
  retry(id: string, now: string): Promise<boolean>
  seen(queues: JobQueueRegistration[], now: string): Promise<void>
  purge(before: string): Promise<void>
  list(query?: JobQuery): Promise<Job[]>
  get(id: string): Promise<Job | undefined>
  waiting(): Promise<{ queue: string, jobs: number }[]>
  depth(now: string): Promise<QueueDepth[]>
  queues(): Promise<(JobQueueRegistration & { lastSeenAt: string })[]>
}

export type Job = {
  id: string
  queue: string
  event: string
  status: 'pending' | 'running' | 'done' | 'dead'
  attempts: number
  runAfter: string
  lockedBy: string | null
  lockedUntil: string | null
  lastError: string | null
  createdAt: string
  updatedAt: string
}

export type JobClosing = Pick<Job, 'lastError'> & { status: 'pending' | 'done' | 'dead', runAfter?: string | undefined, giveBack?: boolean | undefined }

export type JobQuery = {
  status?: Job['status'] | undefined
  after?: string | undefined
  limit?: number | undefined
}

export type JobQueueRegistration = {
  name: string
  event: string
  attempts: number
}

export type QueueDepth = {
  queue: string
  ready: number
  retrying: number
  running: number
  dead: number
  oldestDueAt: string | null
}
