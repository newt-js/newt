import { expect }        from 'bun:test'
import { test }          from 'bun:test'
// --------------------------------------------------------
import { MemoryCluster } from '../cluster/memory-cluster/memory-cluster'
import { captureLines }  from '../platform/log/log'
import { platformScope } from '../platform/platform-scope/platform-scope'
import { Platform }      from '../platform/platform/platform'
import { ConsoleEmail }  from './email'
import { MemoryEmail }   from './email'

test('writes to the log whom it was for, its subject and its text', async () => {
  const platform = new Platform({ cluster: new MemoryCluster() })
  const logs = captureLines(platform)

  await platformScope.run(platform, () => new ConsoleEmail().send({ to: ['ana@example.com', 'eva@example.com'], subject: 'Hi', text: 'Hello' }))

  expect(logs.said('info')).toEqual(['[email] to ana@example.com, eva@example.com: Hi\nHello'])
  logs.restore()
})

test('says whom it is from when it is not from the context', async () => {
  const platform = new Platform({ cluster: new MemoryCluster() })
  const logs = captureLines(platform)

  await platformScope.run(platform, () => new ConsoleEmail().send({ to: 'ana@example.com', from: { name: 'Panel' }, subject: 'Hi', text: 'Hello' }))

  expect(logs.said('info')).toEqual(['[email] to ana@example.com from Panel: Hi\nHello'])
  logs.restore()
})

test('keeps the emails in the order they were sent', async () => {
  const email = new MemoryEmail()

  await email.send({ to: 'ana@example.com', subject: 'First', text: 'Hello' })
  await email.send({ to: 'eva@example.com', subject: 'Second', text: 'Hello' })

  expect(email.sent.map(each => each.subject)).toEqual(['First', 'Second'])
})
