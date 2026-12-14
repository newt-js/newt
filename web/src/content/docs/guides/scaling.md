---
title: Running several instances
description: Run the same backend in several processes or machines, and what they must share.
sidebar:
  order: 8
---

Running several instances means starting the same backend more than once, usually on different machines behind a load balancer. It gives you more capacity and keeps the app up when one machine goes down, as long as every instance sees the same data.

## What must be shared

Every instance runs the same code and reaches the same three services:

```mermaid
flowchart TD
  lb[Load balancer] --> a[Instance 1]
  lb --> b[Instance 2]
  a --> db[(Postgres or MySQL)]
  b --> db
  a --> s3[(S3)]
  b --> s3
  a --> valkey[(Valkey)]
  b --> valkey
```

| What | One instance | Several instances |
|---|---|---|
| Database | SQLite | Postgres or MySQL |
| Files | Local folder | S3 |
| Cluster | `MemoryCluster` | `ValkeyCluster` |

- Database: every instance must read and write the same database. A SQLite file lives on one machine's disk, so use [Postgres](/guides/databases/postgres/) or [MySQL](/guides/databases/mysql/).
- Files: a file uploaded through one instance must be readable from the others. A local folder is on one disk; use S3 or a service that speaks its API. See [Files](/concepts/files/).
- Cluster: the small piece of shared state that lets instances talk to each other. Use Valkey, as explained in [The cluster](#the-cluster).

:::tip
You can start on one machine with SQLite and move later. [Switching databases](/guides/databases/switching/) explains the database part.
:::

## Create a backend ready for several instances

Pass all three choices to `newt init`:

```sh
newt init newthub --db postgres --files s3 --cluster valkey
```

| Flag | Values | Default |
|---|---|---|
| `--db` | `sqlite`, `postgres`, `mysql`, `memory` | `sqlite` |
| `--files` | `local`, `s3`, `memory` | `local` |
| `--cluster` | `memory`, `valkey` | `memory` |

`newt add backend` takes the same flags.

## The cluster

The cluster is what the instances of one backend share outside the database. newt uses it for four things:

1. Waking workers. When a use case saves new jobs, the instance tells the others through the cluster, and their workers look for work at once.
2. Rate limits. Each [rate limit](/concepts/http/) counts requests in the cluster, so the limit holds across all instances.
3. Broadcast subscriptions. Once a transaction commits, its instance runs its `{ strategy: 'broadcast' }` handlers at once and tells every event to the others, and each runs the ones it has for it once. Valkey keeps no message: an instance whose connection is down when the event is told never hears it, and its subscription's `missed()` is called once it connects again; an event its instance cannot send is lost for the others, and their `missed()` is not called: it is logged.
4. Live pages. The regions of [pages](/concepts/pages/) are broadcast subscriptions: the instance where a change is saved repaints the pages open on it, and every other instance repaints the ones open on it. After an instance reconnects, every live region (those with `on`) of every page open on it is repainted whole.

newt offers two clusters:

| Cluster | Import | For |
|---|---|---|
| `MemoryCluster` | `@newt-js/core/cluster/memory` | One instance, and tests |
| `ValkeyCluster` | `@newt-js/core/cluster/valkey` | Several instances |

A `Platform` given no cluster uses a `MemoryCluster`, so `new Platform()` is a backend on one instance.

With `MemoryCluster` on several instances, nothing breaks, but:

- Each instance counts its own rate limits: with 3 instances, a limit of 10 lets up to 30 requests through.
- The instance that saves new jobs still runs them at once, but the other instances only notice them at their next look, every 5 seconds.
- A broadcast subscription runs only on the instance that published the event.
- A page open on one instance is not repainted by what another instance does.

### Use Valkey

Valkey is a fast in-memory store that speaks the Redis protocol. `--cluster valkey` writes this in `src/index.ts`:

```ts title="src/index.ts"
import { MemoryCluster } from '@newt-js/core/cluster/memory'
import { ValkeyCluster } from '@newt-js/core/cluster/valkey'

export async function startBackend(
  port: number,
  { data = 'configured' }: { data?: DataPlace } = {},
): Promise<RunningContexts> {
  const cluster = data === 'memory'
    ? new MemoryCluster()
    : new ValkeyCluster(Bun.env.VALKEY_URL)
  const platform = new Platform({ cluster })
  const contexts = await openContexts(platform, data)
  return runContexts(contexts, {
    platformWithoutContexts: platform,
    serve: { port, development: DEVELOPMENT },
  })
}
```

And this in `.env`:

```sh title=".env"
VALKEY_URL=redis://localhost:6379
```

- `new ValkeyCluster(url?, options?)` takes the server's URL and, optionally, the options of Bun's Redis client.
- If the connection drops, it connects again on its own and logs a warning.
- Tests keep `MemoryCluster`: `data: 'memory'` never needs Valkey.

To add Valkey to an existing backend, change `src/index.ts` as shown and add `VALKEY_URL` to `.env` and `.env.example`.

:::note
The cluster holds no data you need to keep: counters that expire and messages. Losing the Valkey server does not lose any of your data. While it is away, each instance still runs its own broadcast handlers, so a single instance keeps its pages live; once it reconnects, its live regions repaint whole. Events sent while Valkey is away may be lost, or arrive late.
:::

## What newt keeps right across instances

These work without anything extra, as long as the instances share the database:

- Each job runs on one instance. A worker takes a job with a lease (60 seconds, renewed while it runs). If an instance dies mid-job, another takes the job once the lease runs out.
- Each scheduled task runs once per due time. Before it fires, an instance records the due time in the context's database; the other instances see it is taken and skip it.
- Migrations run once. Every instance runs them on start, but newt holds a lock while it migrates, so only the first applies them.
- Idempotency keys are kept in the database, so a repeated request is recognised whichever instance gets it.

With `ValkeyCluster` too, live pages: a page repaints what changes on any instance, and if its instance may have missed changes, it repaints its live regions (those with `on`) whole. A change its instance could not send to the others is not repainted there; it is logged.

This is how two instances agree on a schedule due at 9:00:

```mermaid
sequenceDiagram
  participant A as Instance 1
  participant DB as Context database
  participant B as Instance 2
  A->>DB: 9:00 is due: record it, save the job
  B->>DB: 9:00 is due: record it?
  DB-->>B: already recorded
  Note over B: skips it
```

:::caution
A scheduled task runs once only if every instance uses the same database. Instances with their own SQLite files would each run it.
:::

## Checklist

1. Each context on Postgres or MySQL, with the same `<CONTEXT>_DATABASE_URL` on every instance.
2. Files on S3, with the same bucket variables on every instance.
3. `ValkeyCluster`, with the same `VALKEY_URL` on every instance.
4. The same other variables and secrets on every instance.
5. A load balancer that checks `/health-check` at an address that is not a context's host, and `trustProxy` set in `src/index.ts`. See [Deploying](/guides/deploy/#behind-a-reverse-proxy).
