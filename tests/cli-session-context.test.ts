import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ContextSnapshots } from '../src/session/context-snapshots.ts'
import {
  assistantWithReplay,
  collect,
  gate,
  never,
  setupWith,
  toolCall,
  toolCallOf,
  toolResult,
  toolUpdate,
  user,
} from './fixtures/cli-session-helpers.ts'

const CONTEXT = { used: 75_520, size: 128_000 }

function snapshots() {
  const directory = mkdtempSync(join(tmpdir(), 'ccgui-context-'))
  return () => new ContextSnapshots(directory, () => undefined)
}

describe('ACP context snapshots', () => {
  it('persists a context update before the native prompt finishes, scoped to the session and CLI', async () => {
    const store = snapshots()
    const ended = gate()
    const { session } = setupWith({ contextCheckpoint: store().forSession('dsh-1', 'cli-x') }, async (t) => {
      t.update({ sessionUpdate: 'usage_update', ...CONTEXT })
      t.update(toolCall('a', { status: 'in_progress' }))
      await ended.wait
      t.update(toolUpdate('a', { status: 'completed' }))
      return 'end_turn' as const
    })
    const messages = [user('1', 'go')]
    const step = await collect(session.stream({ messages }))
    try {
      expect(session.contextSnapshot()).toEqual({ context: CONTEXT })
      expect(store().snapshotFor('dsh-1', 'cli-x')).toEqual({ context: CONTEXT })
      expect(store().snapshotFor('dsh-2', 'cli-x')).toBeUndefined()
      expect(store().snapshotFor('dsh-1', 'cli-y')).toBeUndefined()
    } finally {
      ended.open()
      await session.waitForTool(toolCallOf(step).id, never)
      await collect(session.stream({ messages: [...messages, toolResult()] }))
    }
  })

  it('keeps missing and invalid windows hidden but accepts zero usage', async () => {
    const { session } = setupWith({}, (t) => {
      t.update({ sessionUpdate: 'usage_update', used: 1, size: 0 })
      expect(session.contextSnapshot()).toEqual({})
      t.update({ sessionUpdate: 'usage_update', used: 0, size: 128_000 })
      t.update({ sessionUpdate: 'usage_update', used: -1, size: 128_000 })
      return 'end_turn' as const
    })
    await collect(session.stream({ messages: [user('1', 'go')] }))
    expect(session.contextSnapshot()).toEqual({ context: { used: 0, size: 128_000 } })
  })

  it.each([true, false])('only restores context for a reattached native session (%s)', async (canResume) => {
    const store = snapshots()
    store().forSession('dsh-1', 'cli-x').save('acp-old', CONTEXT)
    const { fake, session } = setupWith({ contextCheckpoint: store().forSession('dsh-1', 'cli-x') }, () => 'end_turn')
    fake.capabilities = { loadSession: canResume }
    const messages = [assistantWithReplay('acp-old', 'dsh-1'), user('2', 'continue')]
    await collect(session.stream({ messages }))
    const expected = canResume ? { context: CONTEXT } : {}
    expect(session.contextSnapshot()).toEqual(expected)
    expect(store().snapshotFor('dsh-1', 'cli-x')).toEqual(expected)
  })
})
