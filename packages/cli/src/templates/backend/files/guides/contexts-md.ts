import type { DatabaseKind } from '../../../stores/store-databases'
import type { FilesKind }    from '../../../stores/store-files'
import type { Stores }       from '../../../stores/stores'

const DATABASE_ROWS: Record<DatabaseKind, string[]> = {
  sqlite: ['`<CONTEXT>_DATABASE` | its SQLite file'],
  postgres: ['`<CONTEXT>_DATABASE_URL` | its Postgres database'],
  mysql: ['`<CONTEXT>_DATABASE_URL` | its MySQL database'],
  memory: [],
}

const FILES_ROWS: Record<FilesKind, string[]> = {
  local: ['`PUBLIC_URL` | the address the backend is reached at, for the links to files it signs', '`FILES_SECRET` | signs the links to files', '`<CONTEXT>_FILES` | the folder of its files'],
  s3: ['`S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION`, `S3_ENDPOINT` | the S3 its files are kept in', '`<CONTEXT>_S3_BUCKET` | the bucket of its files'],
  memory: [],
}

/** The rows of .env's table, for the backend's database, files and cluster. */
function envRows({ database, files, cluster }: Stores): string {
  const rows = [...DATABASE_ROWS[database], ...FILES_ROWS[files], ...cluster === 'valkey' ? ['`VALKEY_URL` | the Valkey its instances share'] : []]
  return rows.map(row => `| ${row} |\n`).join('')
}

/** docs/newt/contexts.md: contexts, one using another, auth, files, email and .env. */
export function contextsMd(stores: Stores): string {
  const parts = { envRows: envRows(stores) }
  return `# Contexts, auth, files, email and .env

## Contexts

A context is a part of the app with its own database, migrations, routes and folder: \`src/contexts/<context>/\`.
\`bunx newt add context billing\` writes it and opens it in \`src/contexts/contexts.ts\`. Start with one; add another
when a part has its own data and could live without the rest. A context never reads another's tables.

\`<context>.context.ts\` opens its data in \`open\` and builds its modules in \`initialize\`, each given the ones it uses,
in order. Guards go there too, after the modules (see [http.md](http.md#who-may-go-on-guards)).

## One context using another

A context reaches another only through the modules that one publishes, and never in a cycle.

1. \`bunx newt publish work/workspace\` makes the field that holds the module in \`Work_Context\` public.
2. \`bunx newt add deps billing/invoice work\` gives \`invoice\` the whole \`work\` context, opened before \`billing\`.
3. A use case of \`invoice\` calls \`this.deps.work.workspace.get(id)\`.
4. To react to its events: \`bunx newt add subscription billing/invoice <use-case> --on work/workspace/archived\`.

Of a module of another context, import only what its \`index.ts\` offers.

## Auth

newt's auth is a context of sign-in in its package, \`@newt-js/auth\`: an OpenID Connect provider whose applications each
have their own people. \`bunx newt add auth\` puts it beside the others, in \`src/contexts/auth/\`:

- \`auth.context.ts\` exports \`Auth_Context\`: as a value it opens the package's context where \`auth.site.ts\` says, as
  every context is opened in \`contexts.ts\`; as a type it is that context, which \`newt add deps <context>/<module> auth\`
  hands a module. Its modules and migrations are the package's: the command line and the lint leave them alone.
- \`auth.site.ts\` puts its API at \`/auth/api\`, at the host of \`PUBLIC_URL\` and at a subdomain of it for each
  application, as part of its issuer: \`http://staff.localhost:3000/auth/api\`. A host a context takes is its contexts'
  alone, so the others answer at that host too: \`siteOf('staff', { host, app: '/staff', api: '/staff/api' })\`, as
  \`newt add context\` writes them once auth is there.
- It serves no screens: the apps make their own, with the DTOs \`@newt-js/auth\` exports.

A context signs its people in through auth over OpenID Connect, as a client of one application, never by reading
auth's tables. \`@newt-js/auth/client\` does the protocol: \`oidcClient({ issuer, clientId, clientSecret, redirectUri })\`
gives \`start\`, \`finish\`, \`verifyLogout\` and \`signOutUrl\`. The context keeps what is its own in two modules:

| Module | What it keeps |
|---|---|
| \`user\` | who signed in, by auth's \`sub\` as its id, with a copy of the email and name; made by \`signIn\`, never by a route |
| \`sign-in-session\` | its sessions, by a cookie whose token it keeps hashed, with the id_token to sign out of auth |

- The client is the session module's, in \`clients/auth/auth-client.ts\` (\`type AuthClient = OidcClient\`), with an
  adapter that reads \`<CONTEXT>_AUTH_ISSUER\`, \`_CLIENT_ID\` and \`_CLIENT_SECRET\` on first use, and one in memory for
  its tests. The context takes it as a port: \`initialize(base, router, ports: Partial<<Context>_Ports> = {})\`.
- Its routes: \`GET /sign-in-sessions/start\` (public: to auth, with the sign-in sealed in a cookie),
  \`GET /sign-in-sessions/callback\` (public: \`signInSession.finish\`, then \`user.signIn\`, then \`signInSession.open\`,
  each saving only its module, and then the cookie), \`GET\` and \`DELETE /sign-in-sessions/current\`, and
  \`POST /sign-in-sessions/backchannel-logout\` (public, \`crossOrigin\`: auth posts who signs out).
- The context authenticates by its own cookie, in its \`open\`: \`router.authenticateWith\` reads it and asks
  \`signInSession.actorOf(token)\`, in place of \`src/auth.ts\`.

## Files

A context keeps files in its storage (local folder, S3 or memory, as the backend was made). A module takes its own
folder of it, in its constructor:

\`\`\`ts
private readonly attachments: PrivateFiles

// in the constructor
this.attachments = base.storage.private.in('note')
\`\`\`

- \`put(key, body, { contentType })\`, \`open(key)\`, \`stat(key)\` and \`delete(key)\`; a missing file is \`null\`.
  Keys are names of letters, digits, \`.\`, \`_\` and \`-\`, joined by \`/\`: \`\${noteId}/report.pdf\`.
- A browser uploads straight to the storage, in three use cases named after what they do (the lint holds the names):
  \`uploadStart\` returns \`this.attachments.uploadUrl(key, { expiresIn, contentType, size, maxBytes })\`, the browser
  \`PUT\`s the file there, and \`uploadConfirm\` calls \`this.attachments.verifyUpload(key, { contentType, maxBytes })\`
  and records the file only when it returns \`null\`.
- \`downloadUrl\` returns \`this.attachments.signedUrl(key, { expiresIn, contentType, filename? })\`, a link that expires.
- Several kinds of file in one module take a prefix: \`avatarUploadStart\`, \`avatarUploadConfirm\`, \`avatarDownloadUrl\`.

## Email

\`this.base.email.send({ to, subject, text, html? })\`. During \`bun run dev\` without \`SMTP_URL\`, emails are written to
the console. To send them, give the context \`email: smtpEmail()\` from \`@newt-js/core/email/smtp\` in \`openData\`, pass
\`email\` to its \`ContextBase\`, \`bun add nodemailer\`, and set \`SMTP_URL\` and \`EMAIL_FROM\` in \`.env\`.

## .env

| Variable | What it is |
|---|---|
| \`PORT\` | where the backend listens |
${parts.envRows}| \`<CONTEXT>_HOST\` | a host of its own for a context, if it has one |
| \`AUTH_DATABASE\`, \`AUTH_FILES\`, \`AUTH_SIGNING_KEYS_SECRET\` | auth's SQLite file, its folder, and 32 random bytes in base64url its signing keys are kept with |
| \`<CONTEXT>_AUTH_ISSUER\`, \`_CLIENT_ID\`, \`_CLIENT_SECRET\` | the application in auth a context signs in through, and its client there |

Bun loads \`.env\` by itself. Keep \`.env.example\` with the same names, without secrets. Tests read none of it:
\`startBackend(0, { data: 'memory' })\` keeps everything in memory.
`
}
