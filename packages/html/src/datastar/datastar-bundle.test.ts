import { expect }           from 'bun:test'
import { test }             from 'bun:test'
// --------------------------------------------------------
import { DATASTAR_FILE }    from './datastar-bundle'
import { DATASTAR_SHA256 }  from './datastar-bundle'
import { DATASTAR_VERSION } from './datastar-bundle'

test('the bundle in vendor/ is the one of its version, as released', async () => {
  const bundle = await Bun.file(DATASTAR_FILE).text()

  expect(bundle).toStartWith(`// Datastar v${DATASTAR_VERSION}\n`)
  expect(new Bun.CryptoHasher('sha256').update(bundle).digest('hex')).toBe(DATASTAR_SHA256)
})
