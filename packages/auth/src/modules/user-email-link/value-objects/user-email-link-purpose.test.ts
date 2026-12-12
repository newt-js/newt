import { expect }                      from 'bun:test'
import { test }                        from 'bun:test'
// --------------------------------------------------------
import { InvalidUserEmailLinkPurpose } from '../errors/invalid-user-email-link-purpose'
import { UserEmailLinkPurpose }        from './user-email-link-purpose'

test('a user email link purpose, as it is kept', () => {
  expect(new UserEmailLinkPurpose('access')).toEqual(UserEmailLinkPurpose.access)
  expect(new UserEmailLinkPurpose('reset')).toEqual(UserEmailLinkPurpose.reset)
})

test('refuses what is not a user email link purpose', () => {
  expect(() => new UserEmailLinkPurpose('other' as never)).toThrow(InvalidUserEmailLinkPurpose)
})
