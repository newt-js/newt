import type { Json }          from '../../events/event/event-record'
import type { UseCaseRunner } from '../../use-case/use-case-runner/use-case-runner'
import type { Step }          from '../flows'

/** The name of a flow on the method that runs it, as `@Flow()` leaves it. */
const FLOW_NAME = Symbol('newt.flow')

/** The name a method runs as a flow under, if it is one. */
export function flowNameOf(method: object): string | undefined {
  return (method as { [FLOW_NAME]?: string })[FLOW_NAME]
}

/**
 * A flow of its module: steps that run one after another, each once, started by a save that defers it
 * (`this.flow(this.countMessages, input)`). Run again from the start when it resumes, it takes what each step gave
 * already: what it does between steps does the same each time, with no time, no randomness and no reads of its own.
 */
export function Flow() {
  return function <This extends { readonly name: string, readonly useCaseRunner: UseCaseRunner }, Input extends Json>(
    method: (this: This, step: Step, input: Input) => Promise<void>,
    context: ClassMethodDecoratorContext<This, (this: This, step: Step, input: Input) => Promise<void>>,
  ) {
    const flow = String(context.name)
    context.addInitializer(function (this: This) {
      const flows = this.useCaseRunner.flows
      if (!flows) {
        throw new Error(`${this.name}.${flow} is a flow: its module runs in a context, which keeps its flows`)
      }
      flows.register(`${this.name}.${flow}`, (step, input) => method.call(this, step, input as Input))
    })
    Object.defineProperty(method, FLOW_NAME, { value: flow })
    return method
  }
}
