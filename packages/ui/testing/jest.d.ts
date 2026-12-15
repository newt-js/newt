// The types of jest's mocks that zardui's tests name, over bun's.
import type { Mock as BunMock } from 'bun:test'

declare global {
  namespace jest {
    type Mock<R = any, A extends any[] = any[]> = BunMock<(...args: A) => R>
    type Mocked<T> = T & { [K in keyof T]: T[K] extends (...args: infer A) => infer R ? T[K] & Mock<R, A> : T[K] }
  }
}
