// Before anything else: zone.js patches the DOM's timers and events, and @testing-library/dom looks for the document as it loads.
import { GlobalRegistrator } from '@happy-dom/global-registrator'
import { beforeEach }        from 'bun:test'

// The timers stay bun's, which its fake clock controls. happy-dom's batch every zero-delay timeout into one timer:
// once a fake clock drops that timer, no zero-delay timeout fires again.
const { setTimeout, clearTimeout, setInterval, clearInterval } = globalThis
GlobalRegistrator.register({ url: 'http://localhost/' })
Object.assign(globalThis, { setTimeout, clearTimeout, setInterval, clearInterval })

// user-event turns HTMLElement's focus and blur into getters for good, which bun's spyOn cannot spy on: each test starts with
// the DOM's own.
const { focus, blur } = Object.getOwnPropertyDescriptors(HTMLElement.prototype)
beforeEach(() => Object.defineProperties(HTMLElement.prototype, { focus: focus!, blur: blur! }))

// bun prints a node by walking its whole window, which grows as the tests go by: a failing expect in a waitFor would take a second
// to print. A node prints as its HTML.
Object.defineProperty(Node.prototype, Bun.inspect.custom, {
  value(this: Node) {
    return (this as Element).outerHTML ?? this.textContent ?? this.nodeName
  },
})
