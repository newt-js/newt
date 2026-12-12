import { ORDER }             from '../../testing/testing'
import { asRule }            from '../../testing/testing'
import { tester }            from '../../testing/testing'
import { reactionOwnEvents } from './reaction-own-events'

const WORKERS = `${ORDER}/order.workers.ts`

tester.run('reaction-own-events', asRule(reactionOwnEvents), {
  valid: [
    { code: "(orders: Order_Module, deps: Order_Deps) => orders.on(deps.customer.events.created, 'welcome', c => [c.id])", filename: WORKERS },
    { code: "(orders: Order_Module, deps: Order_Deps) => orders.on(deps.auth.user.events.deleted, 'forget', u => [u.id])", filename: WORKERS },
    { code: "this.on(this.nightly, 'purge')", filename: `${ORDER}/order.module.ts` },
    { code: "orders.on(orders.nightly, 'purge')", filename: WORKERS },
    { code: "orders.events.placed.subscribe(() => cache.clear(), { strategy: 'fire-and-forget' })", filename: WORKERS },
    { code: "orders.events.placed.subscribe(o => mailer.tell(o.id), { strategy: 'handler', queue: 'order.tell_on_order.placed' })", filename: WORKERS },
    { code: "emitter.on('placed', () => {})", filename: WORKERS },
    { code: "orders.on(orders.events.placed, 'fulfil', o => [o.id])", filename: '/repo/src/order.workers.ts' },
    // A worker on an event of another module, of its context or of another.
    { code: '', filename: `${ORDER}/workers/order.welcome.on.customer.created.ts` },
    { code: '', filename: `${ORDER}/workers/order.forget.on.order.user.deleted.ts` },
  ],
  invalid: [
    { code: '', filename: `${ORDER}/workers/order.fulfil.on.order.placed.ts`, errors: [{ messageId: 'own', data: { module: 'order', event: 'placed' } }] },
    { code: "orders.on(orders.events.placed, 'fulfil', o => [o.id])", filename: WORKERS, errors: [{ messageId: 'own' }] },
    { code: "(orders: Order_Module) => orders.on(orders.events.placed, 'fulfil', o => [o.id], { when: o => o.paid })", filename: WORKERS, errors: [{ messageId: 'own' }] },
    { code: "this.on(this.events.placed, 'fulfil', o => [o.id])", filename: `${ORDER}/order.module.ts`, errors: [{ messageId: 'own' }] },
    { code: "orders.on(orders.events.placed as never, 'fulfil')", filename: WORKERS, errors: [{ messageId: 'own' }] },
    { code: "orders.events.placed.subscribe(o => orders.fulfil(o.id), { strategy: 'handler', queue: 'order.fulfil_on_order.placed' })", filename: WORKERS, errors: [{ messageId: 'own' }] },
    { code: "this.events.placed.subscribe(o => this.fulfil(o.id), { strategy: 'handler', queue: 'order.fulfil_on_order.placed' })", filename: `${ORDER}/order.module.ts`, errors: [{ messageId: 'own' }] },
  ],
})
