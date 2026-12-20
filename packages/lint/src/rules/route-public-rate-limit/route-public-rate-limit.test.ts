import { asRule }               from '../../testing/testing'
import { tester }               from '../../testing/testing'
import { routePublicRateLimit } from './route-public-rate-limit'

const ROUTES = '/repo/src/contexts/ws/modules/order/order.routes.ts'
const API = '/repo/src/contexts/ws/modules/order/order.api.ts'

tester.run('route-public-rate-limit', asRule(routePublicRateLimit), {
  valid: [
    { code: "router.post('/orders', handler, { public: true, rateLimit: { limit: tries, by: 'ip' } })", filename: ROUTES },
    { code: "router.post('/orders', handler)", filename: ROUTES },
    { code: "router.post('/orders', handler, { public: false })", filename: ROUTES },
    // A GET only reads.
    { code: "router.get('/orders', handler, { public: true })", filename: ROUTES },
    { code: "const options = { public: true, rateLimit }; router.delete('/orders/current', handler, options)", filename: ROUTES },
    // Options it cannot see say nothing.
    { code: "router.post('/orders', handler, optionsFromElsewhere)", filename: ROUTES },
    { code: "router.post('/orders', handler, { public: true, ...limited })", filename: ROUTES },
    { code: "endpoint.post('/orders', { public: true, rateLimit: { limit: tries, by: 'ip' }, handler })", filename: API },
    { code: "endpoint.post('/orders', { handler })", filename: API },
    { code: "endpoint.get('/orders/start', { public: true, handler })", filename: API },
    { code: "endpoint.post('/orders', { public: true, ...limited, handler })", filename: API },
    { code: "endpoint.post('/orders', { public: true, handler })", filename: '/repo/src/contexts/ws/modules/order/order.module.ts' },
    { code: "contact.api.item.patch('/labels', { public: true, rateLimit, handler })", filename: API },
    { code: "const spec = { public: true, rateLimit, handler }; endpoint.post('/orders', spec)", filename: API },
    { code: "group('/orders', { public: true, rateLimit }).post('/x', { handler })", filename: API },
    { code: "group('/orders', { public: true }).post('/x', { rateLimit, handler })", filename: API },
    { code: "group('/orders', { public: true }).post('/x', { public: false, handler })", filename: API },
    { code: "const orders = group('/orders', { rateLimit }); orders.group('/:id', { public: true }).post('/x', { handler })", filename: API },
    // A group whose options it cannot see says nothing.
    { code: "group('/orders', options).post('/x', { handler })", filename: API },
    // A router's route takes its handler, not an object that holds it.
    { code: "router.post('/orders', handler)", filename: API },
    // Only routes and API files.
    { code: "client.post('/orders', body, { public: true })", filename: '/repo/src/contexts/ws/modules/order/order.module.ts' },
  ],
  invalid: [
    { code: "router.post('/orders', handler, { public: true })", filename: ROUTES, errors: [{ messageId: 'limit', data: { method: 'POST' } }] },
    { code: "router.delete('/sessions/current', handler, { public: true, crossOrigin: true })", filename: ROUTES, errors: [{ messageId: 'limit', data: { method: 'DELETE' } }] },
    { code: "const options = { public: true }; router.put('/orders/:id', handler, options)", filename: ROUTES, errors: [{ messageId: 'limit' }] },
    { code: "group.patch('/x', handler, { 'public': true })", filename: ROUTES, errors: [{ messageId: 'limit' }] },
    { code: "endpoint.post('/user-sessions/backchannel-logout', { public: true, crossOrigin: true, handler })", filename: API, errors: [{ messageId: 'limit', data: { method: 'POST' } }] },
    { code: "endpoint.delete('/sessions/current', { public: true, handler })", filename: '/repo/src/contexts/ws/ws.api.ts', errors: [{ messageId: 'limit', data: { method: 'DELETE' } }] },
    { code: "contact.api.collection.post('/labels', { public: true, handler })", filename: API, errors: [{ messageId: 'limit', data: { method: 'POST' } }] },
    { code: "const spec = { public: true, handler }; endpoint.post('/x', spec)", filename: API, errors: [{ messageId: 'limit', data: { method: 'POST' } }] },
    { code: "group('/notes', { public: true }).post('/x', { handler })", filename: API, errors: [{ messageId: 'limit', data: { method: 'POST' } }] },
    { code: "const notes = group('/notes', { public: true }); notes.delete('/x', { handler })", filename: API, errors: [{ messageId: 'limit', data: { method: 'DELETE' } }] },
    { code: "const free = { public: true }; group('/notes').group('/:id', free).patch('/x', { handler })", filename: API, errors: [{ messageId: 'limit', data: { method: 'PATCH' } }] },
    { code: "const notes = { collection: group('/notes', { public: true }) }; notes.collection.put('/x', { handler })", filename: API, errors: [{ messageId: 'limit', data: { method: 'PUT' } }] },
  ],
})
