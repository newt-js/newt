// jest-dom's matchers, which angular.ts gives bun's expect.
import type { TestingLibraryMatchers } from '@testing-library/jest-dom/matchers'
import type { expect }                 from 'bun:test'

declare module 'bun:test' {
  interface Matchers<T> extends TestingLibraryMatchers<typeof expect.stringContaining, T> {}
  interface AsymmetricMatchers extends TestingLibraryMatchers<unknown, unknown> {}
}
