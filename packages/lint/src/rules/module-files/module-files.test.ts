import { mkdirSync }     from 'node:fs'
import { mkdtempSync }   from 'node:fs'
import { writeFileSync } from 'node:fs'
import { tmpdir }        from 'node:os'
import { join }          from 'node:path'
// --------------------------------------------------------
import { MODULE }        from '../../testing/testing'
import { TEMPLATE }      from '../../testing/testing'
import { asRule }        from '../../testing/testing'
import { tester }        from '../../testing/testing'
import { moduleFiles }   from './module-files'

/** A module whose other entity, a board's counter, has its repository beside it; its orphan has none. */
const CARD = join(mkdtempSync(join(tmpdir(), 'newt-lint-files-')), 'src/contexts/boards/modules/card')
mkdirSync(CARD, { recursive: true })
for (const file of ['card-counter.ts', 'card-counter.repository.ts', 'card-orphan.ts']) writeFileSync(join(CARD, file), '')

const FILES = ['price-change.module.ts', 'price-change.ts', 'price-change.fields.ts', 'price-change.contract.ts', 'price-change.repository.ts', 'price-change.routes.ts', 'price-change.deps.ts', 'price-change-options.ts', 'price-change.test.ts', 'events/price-change-recorded.ts', 'errors/price-not-found.ts', 'attributes/price-change-id.ts', 'services/price-rounding.ts', 'clients/rates/rates-client.ts', 'clients/rates/adapters/ecb/ecb-rates-client.ts']

tester.run('module-files', asRule(moduleFiles), {
  valid: [
    ...FILES.map(file => ({ code: '', filename: `${MODULE}/${file}` })),
    // A worker on an event of its context's, and of another context's, and a task: each class named after its file.
    { code: 'export class PriceChange_Record_On_Rate_Changed extends Worker {}', filename: `${MODULE}/workers/price-change.record.on.rate.changed.ts` },
    { code: 'export class PriceChange_Record_On_Fx_RateFeed_Published extends Worker {}', filename: `${MODULE}/workers/price-change.record.on.fx.rate-feed.published.ts` },
    { code: 'export class PriceChange_PurgeOld_Task extends Task {}', filename: `${MODULE}/tasks/price-change.purge-old.ts` },
    { code: '', filename: '/repo/src/contexts/ws/ws.context.ts' },
    // Any module is made of the same files.
    ...['template.module.ts', 'template.ts', 'events/template-created.ts', 'attributes/template-id.ts'].map(file => ({ code: '', filename: `${TEMPLATE}/${file}` })),
  ],
  invalid: [
    { code: '', filename: `${MODULE}/helpers.ts`, errors: [{ messageId: 'file' }] },
    { code: '', filename: `${TEMPLATE}/helpers.ts`, errors: [{ messageId: 'file', data: { file: 'helpers.ts', module: 'template' } }] },
    { code: '', filename: `${TEMPLATE}/events/created.ts`, errors: [{ messageId: 'event' }] },
    // A second entity of the module, with or without its repository: a module keeps one.
    { code: '', filename: join(CARD, 'card-counter.ts'), errors: [{ messageId: 'file' }] },
    { code: '', filename: join(CARD, 'card-counter.repository.ts'), errors: [{ messageId: 'file' }] },
    { code: '', filename: join(CARD, 'card-orphan.ts'), errors: [{ messageId: 'file' }] },
    { code: '', filename: join(CARD, 'card-ghost.repository.ts'), errors: [{ messageId: 'file' }] },
    { code: '', filename: join(CARD, 'board-counter.ts'), errors: [{ messageId: 'file' }] },
    { code: '', filename: `${MODULE}/utils/format.ts`, errors: [{ messageId: 'folder' }] },
    { code: '', filename: `${MODULE}/infrastructure/price-change.table.ts`, errors: [{ messageId: 'folder' }] },
    { code: '', filename: `${MODULE}/events/recorded.ts`, errors: [{ messageId: 'event' }] },
    ...['constructor', 'toString', '__proto__'].map(folder => ({ code: '', filename: `${MODULE}/${folder}/x.ts`, errors: [{ messageId: 'folder' }] })),
    { code: '', filename: `${process.cwd()}/modules/order/helpers.ts`, errors: [{ messageId: 'file' }] },
    // Workers are classes of workers/ now.
    { code: '', filename: `${MODULE}/price-change.workers.ts`, errors: [{ messageId: 'file' }] },
    { code: '', filename: `${MODULE}/workers/on-rate-changed.ts`, errors: [{ messageId: 'worker' }] },
    { code: '', filename: `${MODULE}/workers/price-change.record.on.rate.ts`, errors: [{ messageId: 'worker' }] },
    { code: 'export class RecordOnRateChanged extends Worker {}', filename: `${MODULE}/workers/price-change.record.on.rate.changed.ts`, errors: [{ messageId: 'className', data: { file: 'price-change.record.on.rate.changed.ts', expected: 'PriceChange_Record_On_Rate_Changed', found: 'RecordOnRateChanged' } }] },
    { code: '', filename: `${MODULE}/tasks/purge.ts`, errors: [{ messageId: 'task' }] },
    { code: 'export class PriceChange_Purge extends Task {}', filename: `${MODULE}/tasks/price-change.purge.ts`, errors: [{ messageId: 'className', data: { file: 'price-change.purge.ts', expected: 'PriceChange_Purge_Task', found: 'PriceChange_Purge' } }] },
  ],
})
