import type { StreamChunk } from '@deepseek-ai/dsh-llm'
import { describe, expect, it } from 'vitest'
import {
  collect,
  finishOf,
  gate,
  never,
  setup,
  setupWith,
  text,
  toolCall,
  toolCallOf,
  toolResult,
  toolUpdate,
  user,
} from './fixtures/cli-session-helpers.ts'

const usageOf = (chunks: readonly StreamChunk[]) => chunks.filter((chunk) => chunk.type === 'usage')

// ACP reports one cumulative usage per CLI turn, while the harness reads each step's usage
// as one model request; forwarding it inflated speed and context figures (issue #4).
describe('CliSession token usage', () => {
  it('does not forward the usage a CLI reports with its turn', async () => {
    const { session } = setup((t) => {
      t.update(text('ok'))
      return {
        stopReason: 'end_turn',
        usage: { totalTokens: 130, inputTokens: 10, outputTokens: 20, cachedReadTokens: 100 },
      }
    })
    const chunks = await collect(session.stream({ messages: [user('1', 'hi')] }))
    expect(usageOf(chunks)).toEqual([])
    expect(chunks.at(-1)).toEqual(expect.objectContaining({ type: 'finish' }))
  })

  it('puts complete counters on the reply after a tool step, outside the host meter', async () => {
    const released = gate()
    const { session } = setupWith({ promptUsage: true }, async (t) => {
      t.update(toolCall('a', { status: 'in_progress' }))
      await released.wait
      t.update(toolUpdate('a', { status: 'completed' }))
      return { stopReason: 'end_turn', usage: { totalTokens: 3, inputTokens: 1, outputTokens: 2 } }
    })
    const messages = [user('1', 'go')]
    const first = await collect(session.stream({ messages }))
    released.open()
    await session.waitForTool(toolCallOf(first).id, never)
    const second = await collect(session.stream({ messages: [...messages, toolResult()] }))
    expect(usageOf([...first, ...second])).toEqual([])
    expect(finishOf(first)?.replayState?.response).not.toHaveProperty('cliPromptUsage')
    const finished = finishOf(second)
    expect(finished?.replayState?.response).toMatchObject({
      cliPromptUsage: { usage: { total: 3, uncachedInput: 1, output: 2 } },
    })
    // DSH refuses persisted chunks that change when round-tripped through JSON.
    const fromWire: unknown = JSON.parse(JSON.stringify(finished))
    expect(finished).toStrictEqual(fromWire)
  })
})
