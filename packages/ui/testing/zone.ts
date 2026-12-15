// zone.js, and of zone.js/testing all but its patch of jest, whose globals bun does not have: zoned.ts puts each test in its zone.
// Imported one after another: bun does not keep the order of imports that only run a file.
// zone.js would turn happy-dom's observers and FileReader into classes without methods: they stay as they are.
Object.assign(globalThis, { __Zone_disable_MutationObserver: true, __Zone_disable_IntersectionObserver: true, __Zone_disable_FileReader: true })
await import('zone.js')
for (const plugin of ['proxy', 'sync-test', 'async-test', 'fake-async-test', 'zone-patch-promise-test']) await import(`zone.js/plugins/${plugin}`)
