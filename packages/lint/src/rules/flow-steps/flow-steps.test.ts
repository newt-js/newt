import { ORDER }     from '../../testing/testing'
import { asRule }    from '../../testing/testing'
import { tester }    from '../../testing/testing'
import { flowSteps } from './flow-steps'

const MODULE = `${ORDER}/order.module.ts`
const IMPORTS = "import { Flow } from '@newt-js/core'\n"
const flow = (body: string) => `${IMPORTS}class Order_Module extends Module {\n  @Flow()\n  private async total(step: Step, { id }: { id: string }) {\n${body}\n  }\n}`

tester.run('flow-steps', asRule(flowSteps), {
  valid: [
    { code: flow("    const count = await step('count', () => this.repository.count({ id }))\n    await step('tell', () => this.deps.customer.tell({ id, count }))"), filename: MODULE },
    { code: flow("    const { input } = await this.turn(id)\n    if (input === null) {\n      return\n    }\n    await step('reply', async () => {\n      await this.deps.message.reply(input)\n    })"), filename: MODULE },
    { code: flow("    if (id) {\n      await step('one', () => this.deps.a.go(id))\n    } else {\n      await step('other', () => this.deps.b.go(id))\n    }"), filename: MODULE },
    { code: flow("    await step('count', () => this.repository.count({ id }))"), filename: `${ORDER}/order.workers.ts` },
    { code: `${IMPORTS}class Order_Module extends Module {\n  @UseCase()\n  async total(id: string) {\n    await this.deps.customer.tell({ id })\n  }\n}`, filename: MODULE },
    { code: `import { Flow as Kept } from '@newt-js/core'\nclass Order_Module extends Module {\n  @Kept()\n  private async total(go: Step) {\n    await go('count', () => this.base.clock.now())\n  }\n}`, filename: MODULE },
  ],
  invalid: [
    { code: flow("    const order = await this.deps.order.get(id)\n    await step('tell', () => this.deps.customer.tell(order))"), filename: MODULE, errors: [{ messageId: 'outside' }] },
    { code: flow("    const now = this.base.clock.now()\n    await step('tell', () => this.repository.persist(now))"), filename: MODULE, errors: [{ messageId: 'outside' }] },
    { code: flow("    const name = 'count'\n    await step(name, () => this.repository.count({ id }))"), filename: MODULE, errors: [{ messageId: 'name' }] },
    { code: flow("    await step('count', () => this.repository.count({ id }))\n    await step('count', () => this.repository.count({ id }))"), filename: MODULE, errors: [{ messageId: 'repeated' }] },
    { code: flow("    await step('outer', () => step('inner', () => this.repository.count({ id })))"), filename: MODULE, errors: [{ messageId: 'nested' }] },
    { code: `import { Flow as Kept } from '@newt-js/core'\nclass Order_Module extends Module {\n  @Kept()\n  private async total(go: Step) {\n    await this.deps.order.get('1')\n  }\n}`, filename: MODULE, errors: [{ messageId: 'outside' }] },
  ],
})
