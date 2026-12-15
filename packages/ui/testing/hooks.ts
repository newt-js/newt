// jest's hooks as globals, where Angular's testing and @testing-library/angular look for them as they load to clean up after each test.
import { afterEach }  from 'bun:test'
import { beforeEach } from 'bun:test'
import { mock }       from 'bun:test'

Object.assign(globalThis, { afterEach, beforeEach })

// bun keeps a spy alive from one file to the next: each test ends with the functions as they were.
afterEach(() => mock.restore())
