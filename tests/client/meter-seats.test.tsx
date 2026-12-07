// @vitest-environment jsdom
/// <reference lib="dom" />

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CliPromptReport } from '../../src/constants.ts'
import type { DirectoryState } from '../../src/client/choices.ts'
import { CliReplyMeter, CliTimingSeat } from '../../src/client/meter-seats.tsx'
import { nativeReplayState } from '../../src/request-input.ts'
import { createStore } from '../fixtures/client-store.ts'

const REPORT = {
  usage: { total: 1200, uncachedInput: 150, cacheRead: 1000, output: 50, reasoning: 30 },
  models: ['model-a'],
}
const directory = (provider: string) =>
  createStore<DirectoryState>({ current: { provider, model: 'default' }, groups: [] })

function reply(turn: number, step: number, usage?: CliPromptReport, tool = false) {
  const provider = turn === 51 ? 'cli-codex' : 'cli-opencode'
  return {
    event: {
      type: 'assistant/message',
      data: {
        turn,
        step,
        message: {
          id: `${turn}-${step}`,
          content: [{ type: 'text', text: 'reply' }, ...(tool ? [{ type: 'tool-call' }] : [])],
          source: { provider, model: 'default', replayState: nativeReplayState('native', 'dsh', usage) },
        },
      },
    },
  }
}

const start = (turn: number) => ({ event: { type: 'turn/start', data: { turn } } })
const end = (turn: number, kind = 'completed') => ({ event: { type: 'turn/end', data: { turn, reason: { kind } } } })

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('retained CLI statistics', () => {
  it('keeps the complete tool turn but hides partial, multiply reported and interrupted turns', () => {
    const entries = [
      start(50),
      reply(50, 1, undefined, true),
      reply(50, 2, REPORT),
      end(50),
      start(51),
      reply(51, 1, REPORT),
      reply(51, 2, REPORT),
      end(51),
      start(52),
      reply(52, 1, REPORT),
      end(52, 'aborted'),
      reply(53, 2, REPORT),
      end(53),
      start(54),
      reply(54, 1),
      reply(54, 2, REPORT),
      end(54),
    ]
    const events = createStore({ entries, revision: 1, change: { kind: 'replace' } })
    render(
      <>
        {['50-2', '51-1', '51-2', '52-1', '53-2', '54-2'].map((messageId) => (
          <CliReplyMeter key={messageId} sessionId="dsh" events={events} messageId={messageId} />
        ))}
      </>,
    )
    expect(screen.getAllByRole('button')).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: '用量 1.2K tok' }))
    const details = within(screen.getByRole('dialog', { name: '本轮用量' }))
    expect(details.getByText('cli-opencode/model-a')).toBeTruthy()
    expect(details.getByText('87%')).toBeTruthy()
    expect(details.getByText('（其中推理 30 tok）')).toBeTruthy()
  })

  it('shows client measurements and never invents a Codex speed or a session token total', async () => {
    vi.spyOn(window, 'fetch').mockImplementation((input) =>
      Promise.resolve(
        Response.json(
          typeof input === 'string' && input.includes('cli-opencode')
            ? { output: 30, decodeMs: 1000, ttftMs: 500, modelMs: 1500, samples: 1 }
            : null,
        ),
      ),
    )
    const session = {
      ...createStore({ blank: false }),
      projections: { faceOf: () => createStore({ turns: 1, steps: 2 }) },
    }
    const view = render(<CliTimingSeat sessionId="dsh" directory={directory('cli-opencode')} binding={{ session }} />)
    const button = await screen.findByRole('button', { name: '1 轮 2 步 · 30 tok/s' })
    expect(screen.getAllByRole('button')).toEqual([button])
    fireEvent.click(button)
    expect(within(screen.getByRole('dialog', { name: '会话统计' })).getByText('30 tok/s')).toBeTruthy()
    view.rerender(<CliTimingSeat sessionId="dsh" directory={directory('cli-codex')} binding={{ session }} />)
    expect(screen.queryByRole('button')).toBeNull()
  })
})
