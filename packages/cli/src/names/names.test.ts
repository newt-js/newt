import { expect }        from 'bun:test'
import { test }          from 'bun:test'
// --------------------------------------------------------
import { checkedName }   from './names'
import { contextNames }  from './names'
import { moduleNames }   from './names'
import { packageNameOf } from './names'
import { pieceNames }    from './names'
import { useCaseNames }  from './names'

test('a name that can name a folder and a package', () => {
  for (const name of ['shop', 'my-shop', 'shop.api', 'shop2', 'a']) {
    expect(checkedName(name)).toBe(name)
  }
})

test('refuses names that cannot, whatever their reason', () => {
  for (const name of ['', 'Shop', 'my shop', '.shop', '_shop', '@acme/shop', 'shop/api', 'a'.repeat(215), 'node_modules', 'x.', '~', '~shop', 'shop-']) {
    expect(() => checkedName(name)).toThrow('cannot name a folder and a package')
  }
})

test('refuses one that cannot, saying one that would', () => {
  expect(() => checkedName('My Shop')).toThrow("'My Shop' cannot name a folder and a package: use lowercase letters, digits and - . _ ~, as in 'my-shop'")
})

test('a valid name stays as it is', () => {
  expect(packageNameOf('shop-api')).toBe('shop-api')
})

test('any text becomes a valid name', () => {
  expect(packageNameOf('My Shop!')).toBe('my-shop')
  expect(packageNameOf('_Tienda Ñandú')).toBe('tienda-and')
  expect(() => checkedName(packageNameOf('  ..Weird__Name  '))).not.toThrow()
})

test('text with nothing to keep is backend', () => {
  expect(packageNameOf('ñ!')).toBe('backend')
})

test('always one a backend takes', () => {
  expect(packageNameOf('node_modules')).toBe('node-modules')
  expect(packageNameOf('x_')).toBe('x')
})

test("a context's names from its folder's", () => {
  expect(contextNames('shop')).toEqual({ folder: 'shop', type: 'Shop', camel: 'shop', env: 'SHOP' })
  expect(contextNames('web-session')).toEqual({ folder: 'web-session', type: 'WebSession', camel: 'webSession', env: 'WEB_SESSION' })
})

test('refuses a name that is not lowercase words joined by -', () => {
  for (const name of ['Shop', 'web_session', '-shop', 'shop-', '2shop', 'web--session', '']) {
    expect(() => contextNames(name)).toThrow(`'${name}' cannot name a context`)
  }
})

test("a module's names from its folder's", () => {
  expect(moduleNames('oauth-signing-key')).toEqual({
    folder: 'oauth-signing-key',
    module: 'oauthSigningKey',
    name: 'oauthSigningKey',
    type: 'OauthSigningKey',
    table: 'oauth_signing_key',
    migration: 'oauth_signing_key',
    words: 'oauth signing key',
    plural: 'oauthSigningKeys',
    path: 'oauth-signing-keys',
  })
})

test('plurals in English', () => {
  expect(['order', 'box', 'category', 'day', 'batch'].map(folder => moduleNames(folder).plural)).toEqual(['orders', 'boxes', 'categories', 'days', 'batches'])
})

test('plurals English makes otherwise, and one given', () => {
  expect(['child', 'person', 'mouse', 'quiz', 'analysis', 'news', 'sales-person'].map(folder => moduleNames(folder).path)).toEqual(['children', 'people', 'mice', 'quizzes', 'analyses', 'news', 'sales-people'])
  expect(moduleNames('cactus', 'cacti')).toMatchObject({ plural: 'cacti', path: 'cacti', table: 'cactus' })
  expect(() => moduleNames('cactus', 'Cacti')).toThrow("'Cacti' cannot be the plural of cactus")
})

test('refuses a name that is not lowercase words joined by -', () => {
  expect(() => moduleNames('Order')).toThrow("'Order' cannot name a module")
  expect(moduleNames('customer-account-statement-line').type).toBe('CustomerAccountStatementLine')
  const longest = 'customer-account-statement-line-entry-adjustment-details'
  expect(moduleNames(longest).type).toHaveLength(50)
  expect(() => moduleNames(`${longest}s`)).toThrow('of more than 50 characters')
  expect(() => moduleNames('sales/order')).toThrow("'sales/order' cannot name a module")
})

const REFUSED: [string, string][] = [
  ['delete', 'a word JavaScript keeps'],
  ['class', 'a word JavaScript keeps'],
  ['event', 'a name newt\'s generated code uses'],
  ['dep', 'a name newt\'s generated code uses'],
  ['router', 'a name newt\'s generated code uses'],
  ['entity', 'a name newt\'s generated code uses'],
  ['repository', 'a name newt\'s generated code uses'],
  ['page-request', 'a name newt\'s generated code uses'],
  ['http-router', 'a name newt\'s generated code uses'],
  ['context-base', 'a name newt\'s generated code uses'],
  ['use-case', 'a name newt\'s generated code uses'],
  ['uses', 'a name newt\'s generated code uses'],
  ['stop', 'its context holds each module as a field'],
  ['newt-outbox', "newt_, and those tables are newt's own"],
  ['file', '/<context>/api/files'],
  [`a${'-b'.repeat(40)}`, 'more than 63 characters'],
]

test.each(REFUSED)('refuses %s', (name, why) => {
  expect(() => moduleNames(name)).toThrow(why)
})

test('takes ordinary names', () => {
  for (const name of ['order', 'price-change', 'invoice-line']) expect(moduleNames(name).folder).toBe(name)
})

test("a piece's names from its file's", () => {
  expect(pieceNames('price-changed', 'an event')).toEqual({ folder: 'price-changed', camel: 'priceChanged', type: 'PriceChanged', words: 'price changed' })
})

test('refuses a name that is not lowercase words joined by -, saying what it names', () => {
  expect(() => pieceNames('Shipped', 'an event')).toThrow("'Shipped' cannot name an event")
})

test('the names of a use case', () => {
  expect(useCaseNames('mark-paid')).toEqual({ folder: 'mark-paid', camel: 'markPaid', type: 'MarkPaid', words: 'mark paid' })
})

test('never a name a module or JavaScript keeps', () => {
  for (const name of ['on', 'deps', 'events', 'name', 'delete']) {
    expect(() => useCaseNames(name)).toThrow(`'${name}' cannot name a use case`)
  }
})
