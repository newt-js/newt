import { join } from 'node:path'

/** The Datastar newt serves, pinned: its bundle as released, kept in `vendor/`, never fetched from a CDN. */
export const DATASTAR_VERSION = '1.0.5'

/** Where its bundle is on disk: `bundles/datastar.js` of its release, as it is. */
export const DATASTAR_FILE = join(import.meta.dir, '../../vendor', `datastar@${DATASTAR_VERSION}.js`)

/** The SHA-256 of that bundle as released: a bundle changed by hand, or of another version, fails the tests. */
export const DATASTAR_SHA256 = '7380e0344b7f937d80ad70ededa1c28578173157ee4748be1850991491d911fd'
