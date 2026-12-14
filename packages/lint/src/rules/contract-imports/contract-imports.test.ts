import { MODULE }          from '../../testing/testing'
import { asRule }          from '../../testing/testing'
import { tester }          from '../../testing/testing'
import { contractImports } from './contract-imports'

const CONTRACT = `${MODULE}/price-change.contract.ts`
const FIELDS = `${MODULE}/price-change.fields.ts`

tester.run('contract-imports', asRule(contractImports), {
  valid: [
    { code: "import { z } from 'zod'", filename: CONTRACT },
    { code: "import { defineFilter } from '@newt-js/core'", filename: CONTRACT },
    { code: "import type { Page } from '@newt-js/core'", filename: CONTRACT },
    { code: "import { PriceChangeId } from './attributes/price-change-id'", filename: CONTRACT },
    { code: "import type { ProductDTO } from '../product'", filename: CONTRACT },
    { code: "import type { UserDTO } from '../../../../../auth/modules/user/index.ts'", filename: CONTRACT },
    // Another context's DTO types: which ones it may take, newt/published-modules says.
    { code: "import type { CustomerDTO } from '../../../../customers/modules/customer'", filename: CONTRACT },
    // The contract takes its own fields; the fields, what the contract takes but the contract.
    { code: "import { PriceChangeFields } from './price-change.fields'", filename: CONTRACT },
    { code: "import { z } from 'zod'", filename: FIELDS },
    { code: "import { PriceChangeId } from './attributes/price-change-id'", filename: FIELDS },
    { code: "import type { ProductDTO } from '../product'", filename: FIELDS },
    // The rest of a module is not its contract: it may.
    { code: "import { HttpRouter } from '@newt-js/core/http'", filename: `${MODULE}/price-change.routes.ts` },
    { code: "import { PriceChange } from './price-change'", filename: `${MODULE}/price-change.module.ts` },
  ],
  invalid: [
    { code: "import { HttpRouter } from '@newt-js/core/http'", filename: CONTRACT, errors: [{ messageId: 'package' }] },
    { code: "export * from '@newt-js/core/database/postgres'", filename: CONTRACT, errors: [{ messageId: 'package' }] },
    { code: "import { slugify } from 'slugify'", filename: CONTRACT, errors: [{ messageId: 'package' }] },
    { code: "import { PriceChange } from './price-change'", filename: CONTRACT, errors: [{ messageId: 'file' }] },
    { code: "import { PriceChange_Repository } from './price-change.repository'", filename: CONTRACT, errors: [{ messageId: 'file' }] },
    { code: "import { PriceNotFound } from './errors/price-not-found'", filename: CONTRACT, errors: [{ messageId: 'file' }] },
    { code: "import type { Product_Module } from '../product/product.module'", filename: CONTRACT, errors: [{ messageId: 'file' }] },
    { code: "import type { ProductDTO } from '../product/product.contract'", filename: CONTRACT, errors: [{ messageId: 'file' }] },
    { code: "import { ProductNotFound } from '../product'", filename: CONTRACT, errors: [{ messageId: 'type' }] },
    { code: "import { ProductId } from '../product/attributes/product-id'", filename: CONTRACT, errors: [{ messageId: 'file' }] },
    { code: "import { money } from '../../../../../../shared/money'", filename: CONTRACT, errors: [{ messageId: 'file' }] },
    { code: "import type { PriceChangeDTO } from './price-change.contract'", filename: FIELDS, errors: [{ messageId: 'file' }] },
    { code: "import { PriceChange } from './price-change'", filename: FIELDS, errors: [{ messageId: 'file' }] },
    { code: "import { HttpRouter } from '@newt-js/core/http'", filename: FIELDS, errors: [{ messageId: 'package' }] },
    // Of another context, its class; of its own, nothing but its contract.
    { code: "import { Customers_Context } from '../../../../customers/customers.context'", filename: CONTRACT, errors: [{ messageId: 'file' }] },
    { code: "import type { PricesDTO } from '../../index'", filename: CONTRACT, errors: [{ messageId: 'file' }] },
    { code: "import type { Customer_Module } from '../../../../customers/modules/customer/customer.module'", filename: CONTRACT, errors: [{ messageId: 'file' }] },
    { code: "const core = await import('@newt-js/core/http')", filename: '/repo/examples/shop/modules/order/order.contract.ts', errors: [{ messageId: 'package' }] },
  ],
})
