import { describe, expect, it, vi } from 'vitest'
import type { ContentBlock } from '@agentclientprotocol/sdk'
import {
  collect,
  gate,
  never,
  setup,
  text,
  textOf,
  toolCall,
  toolCallOf,
  toolResult,
  user,
} from './fixtures/cli-session-helpers.ts'

async function runningPrompt() {
  const turn = gate()
  const { fake, session } = setup(
    async (t) => {
      t.update(toolCall('checkpoint', { status: 'completed' }))
      await turn.wait
      return 'end_turn' as const
    },
    (t) => {
      t.update(text('received on a separate prompt'))
      return 'end_turn'
    },
  )
  const first = user('1', 'keep working')
  const step = await collect(session.stream({ messages: [first] }))
  await session.waitForTool(toolCallOf(step).id, never)
  return { fake, session, turn, messages: [first, toolResult(), user('2', 'change direction')] }
}

describe('native CLI steering', () => {
  it('delivers steering to the active native prompt without cancel or a second prompt', async () => {
    const { fake, session, turn, messages } = await runningPrompt()
    const steer = vi.fn((_id: string, _blocks: readonly ContentBlock[]) => {
      fake.update(text('received in the same native prompt'))
      turn.open()
      return Promise.resolve(true)
    })
    Object.assign(fake, { steer })
    const chunks = collect(session.stream({ messages }))
    try {
      await vi.waitFor(() => expect(steer).toHaveBeenCalledOnce(), { timeout: 300 })
    } finally {
      turn.open()
    }
    expect(steer.mock.calls[0]?.slice(0, 2)).toEqual(['acp-1', [{ type: 'text', text: 'change direction' }]])
    expect(textOf(await chunks)).toBe('received in the same native prompt')
    expect(fake.prompts).toHaveLength(1)
    expect(fake.cancelled).toEqual([])
    expect(session.sentMessageIds.has('2')).toBe(true)
  })

  it('queues safely when the CLI says there is no running native prompt to steer', async () => {
    const { fake, session, turn, messages } = await runningPrompt()
    const steer = vi.fn(() => {
      turn.open()
      return Promise.resolve(false)
    })
    Object.assign(fake, { steer })
    const chunks = collect(session.stream({ messages }))
    try {
      await vi.waitFor(() => expect(steer).toHaveBeenCalledOnce(), { timeout: 300 })
    } finally {
      turn.open()
    }
    expect(textOf(await chunks)).toBe('received on a separate prompt')
    expect(fake.prompts).toHaveLength(2)
    expect(fake.cancelled).toEqual([])
  })
})
