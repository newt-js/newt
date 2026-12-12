import { describe }      from 'bun:test'
import { expect }        from 'bun:test'
import { test }          from 'bun:test'
// --------------------------------------------------------
import { Module }        from '../../module/module/module'
import { defineScope }   from '../../scope/define-scope'
import { UseCaseRunner } from '../../use-case/use-case-runner/use-case-runner'
import type { FlowCall } from '../flow-call'
import type { FlowRun }  from '../flow-run'
import type { Flows }    from '../flows'
import type { Step }     from '../step'
import { Flow }          from './flow'

const shop = defineScope<string>('flow-shop')

class KeptFlows implements Flows {
  readonly runs = new Map<string, FlowRun>()

  register(name: string, run: FlowRun): void {
    this.runs.set(name, run)
  }

  guardsOf(): string[] {
    return []
  }

  async defer(_calls: readonly FlowCall[]): Promise<void> {}

  async purge(_before: string): Promise<void> {}
}

class Invoice extends Module {
  readonly totals: number[] = []

  constructor(flows?: Flows) {
    super('invoice', { useCaseRunner: new UseCaseRunner({ context: 'shop', flows }), bus: { publish: () => {}, subscribe: () => () => {} } })
  }

  @Flow()
  async total(step: Step, { id }: { id: string }): Promise<void> {
    this.totals.push(await step('count', async () => id.length))
  }

  async plain(_step: Step, _input: { id: string }): Promise<void> {}

  totalOf(id: string, key?: string): FlowCall {
    return this.flow(this.total, { id }, { key })
  }

  plainOf(id: string): FlowCall {
    return this.flow(this.plain, { id })
  }
}

describe('Flow', () => {
  test('registers the flow under its module, to run with its module as this', async () => {
    const flows = new KeptFlows()
    const invoice = new Invoice(flows)

    await flows.runs.get('invoice.total')!(async (_name, fn) => fn(), { id: 'abc' })

    expect([...flows.runs.keys()]).toEqual(['invoice.total'])
    expect(invoice.totals).toEqual([3])
  })

  test('is said as what is to run, its name, input and key, with the scopes it is asked in', () => {
    const invoice = new Invoice(new KeptFlows())

    expect(shop.run('s1', () => invoice.totalOf('abc', 'invoice:1'))).toEqual({ flow: 'invoice.total', input: { id: 'abc' }, key: 'invoice:1', scopes: expect.objectContaining({ 'flow-shop': 's1' }) })
    expect(invoice.totalOf('abc')).toMatchObject({ key: null })
    expect(invoice.totalOf('abc').scopes).not.toHaveProperty('flow-shop')
  })

  test('runs nothing when said', () => {
    const invoice = new Invoice(new KeptFlows())

    invoice.totalOf('abc')

    expect(invoice.totals).toEqual([])
  })

  test('is said only of a method that is a flow', () => {
    const invoice = new Invoice(new KeptFlows())

    expect(() => invoice.plainOf('abc')).toThrow('invoice.flow is given a method that is not a @Flow()')
  })

  test('has a key with no dots or spaces', () => {
    const invoice = new Invoice(new KeptFlows())

    expect(() => invoice.totalOf('abc', 'invoice.1')).toThrow("The key of a flow has no dots or spaces, as proposal:42, not 'invoice.1'")
  })

  test('belongs to a module that runs where flows are kept', () => {
    expect(() => new Invoice()).toThrow('invoice.total is a flow: its module runs in a context, which keeps its flows')
  })
})
