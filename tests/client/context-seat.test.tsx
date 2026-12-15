// @vitest-environment jsdom
/// <reference lib="dom" />

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DirectoryState } from '../../src/client/choices.ts'
import { CliContextSeat } from '../../src/client/context-seat.tsx'
import { createStore } from '../fixtures/client-store.ts'

const STARTED = createStore({ blank: false })
const directory = (provider: string) =>
  createStore<DirectoryState>({ current: { provider, model: 'default' }, groups: [] })

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('CLI context in the composer', () => {
  it('shows the CLI context report, and drops it when switching to a native route', async () => {
    const fetch = vi
      .spyOn(window, 'fetch')
      .mockResolvedValue(Response.json({ context: { used: 75_520, size: 128_000 } }))
    const seat = (provider: string) => (
      <CliContextSeat sessionId="dsh-1" directory={directory(provider)} session={STARTED} />
    )
    const view = render(seat('cli-opencode'))
    const button = await screen.findByRole('button', { name: 'CLI 上下文 59%' })
    expect(button.textContent).toBe('CLI 上下文 59%')
    fireEvent.click(button)
    const details = within(screen.getByRole('dialog', { name: 'CLI 上下文' }))
    expect(details.getByText('~75.5K / 128K')).toBeTruthy()
    expect(details.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('75520')
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch.mock.calls[0]?.[0]).toBe('/dsh-ccgui/context?sessionId=dsh-1&provider=cli-opencode')
    view.rerender(seat('deepseek-official'))
    expect(screen.queryByRole('button')).toBeNull()
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('does not poll or manufacture a context percentage for a blank session', () => {
    const fetch = vi.spyOn(window, 'fetch')
    render(
      <CliContextSeat sessionId="dsh-1" directory={directory('cli-opencode')} session={createStore({ blank: true })} />,
    )
    expect(fetch).not.toHaveBeenCalled()
    expect(screen.queryByRole('button')).toBeNull()
  })
})
