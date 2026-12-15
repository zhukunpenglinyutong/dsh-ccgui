/// <reference lib="dom" />

/**
 * Read ACP context for the selected session without starting a CLI.
 * @module dsh-ccgui/client/context-seat
 */

import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import { CONTEXT_ROUTE_PATH, isCliRoute, readContextUsage } from '../constants.ts'
import type { CliContextUsage } from '../constants.ts'
import type { DirectoryState } from './choices.ts'
import { ContextPill } from './context-pill.tsx'
import { useRemoved, useStarted } from './session-facts.ts'
import type { SessionFacts } from './session-facts.ts'
import { useStore } from './store.ts'
import type { Store } from './store.ts'

const REFRESH_MS = 2_000

interface ContextSeatProps {
  readonly sessionId: string
  readonly directory: Store<DirectoryState>
  readonly session: SessionFacts | undefined
}

interface LoadedContext {
  readonly sessionId: string
  readonly provider: string
  readonly context: CliContextUsage | undefined
}

async function readContext(search: URLSearchParams, signal: AbortSignal): Promise<CliContextUsage | undefined> {
  const response = await window.fetch(`${CONTEXT_ROUTE_PATH}?${search.toString()}`, { signal })
  if (!response.ok) return undefined
  const body: unknown = await response.json()
  if (typeof body !== 'object' || body === null || !('context' in body)) return undefined
  return readContextUsage(body.context)
}

function useContextReport(sessionId: string, provider: string | undefined): CliContextUsage | undefined {
  const [loaded, setLoaded] = useState<LoadedContext>()
  useEffect(() => {
    if (provider === undefined) return
    const search = new URLSearchParams({ sessionId, provider })
    const controller = new AbortController()
    let timer: number | undefined
    const refresh = (): void => {
      readContext(search, controller.signal)
        .then((context) => {
          if (!controller.signal.aborted) setLoaded({ sessionId, provider, context })
        })
        .catch(() => {
          // Context is optional and a temporary network error must not affect the conversation.
        })
        .finally(() => {
          if (!controller.signal.aborted) timer = window.setTimeout(refresh, REFRESH_MS)
        })
    }
    refresh()
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [sessionId, provider])
  return loaded?.sessionId === sessionId && loaded.provider === provider ? loaded.context : undefined
}

export function CliContextSeat({ sessionId, directory, session }: ContextSeatProps): ReactElement | null {
  const { current } = useStore(directory)
  const started = useStarted(session)
  const removed = useRemoved(session)
  const provider = current?.provider
  const show = started && !removed && provider !== undefined && isCliRoute(provider)
  const context = useContextReport(sessionId, show ? provider : undefined)
  return context === undefined ? null : <ContextPill {...context} />
}
