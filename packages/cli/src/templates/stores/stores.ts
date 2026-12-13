export type Stores = { cluster: ClusterName, database: DatabaseKind, files: FilesKind }

/** How the backend gets its cluster: no `expression` for the platform's own, in memory. */
export type ClusterTemplate = { importLines: string[], expression?: string | undefined, env: Record<string, string> }

export const CLUSTERS = {
  memory: {
    importLines: [],
    env: {},
  },
  valkey: {
    importLines: ["import { MemoryCluster } from '@newt-js/core/cluster/memory'", "import { ValkeyCluster } from '@newt-js/core/cluster/valkey'"],
    expression: "data === 'memory'\n    ? new MemoryCluster()\n    : new ValkeyCluster(Bun.env.VALKEY_URL)",
    env: { VALKEY_URL: 'redis://localhost:6379' },
  },
} satisfies Record<string, ClusterTemplate>

export type ClusterName = keyof typeof CLUSTERS

/** A context's variables, from its env prefix, its folder and its backend's package name. */
type ContextVariables = (env: string, folder: string, backend: string) => Record<string, string>

const none: ContextVariables = () => ({})

/** A context's database, `<backend>__<context>`: the two apart by a mark neither name holds, so two backends never share one. */
export const databaseName = (backend: string, folder: string) => [backend, folder].map(name => name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')).join('__')

/** A context's database: the adapter of core its <context>.context.ts opens, `sqlite()`, and its variables in .env. */
export type StoreDatabase = { adapter: string, from: string, needsEnv: boolean, contextEnv: ContextVariables }

export const STORE_DATABASES = {
  sqlite: {
    adapter: 'sqlite',
    from: '@newt-js/core/database/sqlite',
    needsEnv: false,
    contextEnv: (env, folder) => ({ [`${env}_DATABASE`]: `data/databases/${folder}/${folder}.sqlite` }),
  },
  postgres: {
    adapter: 'postgres',
    from: '@newt-js/core/database/postgres',
    needsEnv: true,
    contextEnv: (env, folder, backend) => ({ [`${env}_DATABASE_URL`]: `postgres://postgres:postgres@localhost:5432/${databaseName(backend, folder)}` }),
  },
  mysql: {
    adapter: 'mysql',
    from: '@newt-js/core/database/mysql',
    needsEnv: true,
    contextEnv: (env, folder, backend) => ({ [`${env}_DATABASE_URL`]: `mysql://root:root@localhost:3306/${databaseName(backend, folder)}` }),
  },
  memory: {
    adapter: 'memoryDatabase',
    from: '@newt-js/core/database/memory',
    needsEnv: false,
    contextEnv: none,
  },
} satisfies Record<string, StoreDatabase>

export type DatabaseKind = keyof typeof STORE_DATABASES

/** A context's bucket, `<backend>--<context>`: the two apart by a mark neither name holds, so two backends never share one. */
export const bucketName = (backend: string, folder: string) => [backend, folder].map(name => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')).join('--')

/** A context's files: the adapter of core its <context>.context.ts opens, `localFiles()`, and the backend's and its own variables in .env. */
export type StoreFiles = {
  adapter: string
  from: string
  env: (port: number, example: boolean) => Record<string, string>
  contextEnv: ContextVariables
}

const secret = () => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('hex')

export const STORE_FILES = {
  local: {
    adapter: 'localFiles',
    from: '@newt-js/core/files/local',
    env: (port, example) => ({ PUBLIC_URL: `http://localhost:${port}`, FILES_SECRET: example ? '' : secret() }),
    contextEnv: (env, folder) => ({ [`${env}_FILES`]: `data/files/${folder}` }),
  },
  s3: {
    adapter: 's3Files',
    from: '@newt-js/core/files/s3',
    env: () => ({ S3_ACCESS_KEY_ID: '', S3_SECRET_ACCESS_KEY: '', S3_REGION: 'us-east-1', S3_ENDPOINT: '' }),
    contextEnv: (env, folder, backend) => ({ [`${env}_S3_BUCKET`]: bucketName(backend, folder) }),
  },
  memory: {
    adapter: 'memoryFiles',
    from: '@newt-js/core/files/memory',
    env: () => ({}),
    contextEnv: none,
  },
} satisfies Record<string, StoreFiles>

export type FilesKind = keyof typeof STORE_FILES
