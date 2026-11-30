import { expect }         from 'bun:test'
import { test }           from 'bun:test'
// --------------------------------------------------------
import { InvalidHomeUrl } from '../errors/invalid-home-url'
import { HomeUrl }        from './home-url'

test.each([
  '/',
  'https://backoffice.example.com',
  'https://example.com/backoffice?start#top',
  'http://localhost:3000/',
  'http://backoffice.localhost:3000/',
])('%p is a home', text => {
  expect<string>(HomeUrl.from(text)).toBe(text)
})

test.each([
  '',
  '//example.com',
  'backoffice.example.com',
  'http://backoffice.example.com',
  'https://angel:secret@example.com/',
  'javascript:alert(1)',
])('refuses %p as a home', text => {
  expect(() => HomeUrl.from(text)).toThrow(InvalidHomeUrl)
})
