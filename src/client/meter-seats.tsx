/// <reference lib="dom" />

/**
 * Mount CLI reply counters and client timing in the host's existing statistics seats.
 * @module dsh-ccgui/client/meter-seats
 */

import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import { CLI_TIMING_PATH, isCliRoute, readCliDecodeStats } from '../constants.ts'
import type { CliDecodeStats } from '../constants.ts'
import type { DirectoryState } from './choices.ts'
import { ActivityPill, TokenPill } from './meter-cards.tsx'
import { METER_STYLES } from './meter-styles.ts'
import { usePromptUsage } from './prompt-usage-history.ts'
import type { MeterEvents } from './prompt-usage-history.ts'
import { useRemoved, useStarted } from './session-facts.ts'
import type { SessionFacts } from './session-facts.ts'
import { useStore } from './store.ts'
import type { Store } from './store.ts'

const ACTIVITY_SLOT = 'conversation.composer.dock'
const REPLY_SLOT = 'conversation.chat.assistant-actions'
const REFRESH_MS = 2_000
const EMPTY_SETTINGS = {}
const SETTINGS: UsageSettings = { subscribe: () => () => undefined, getSnapshot: () => EMPTY_SETTINGS }
const EMPTY_ACTIVITY: Store<unknown> = { subscribe: () => () => undefined, getSnapshot: () => undefined }

type UsageSettings = Store<{ readonly value?: { readonly performanceUsage?: string } }>

export interface MeterBinding {
  readonly session: SessionFacts & { projections?: { faceOf(key: 'sessionStats'): Store<unknown> } }
  readonly eventSource?: MeterEvents
}

interface MeterContext {
  effect(run: () => () => void, label?: string): void
  slots: {
    inject(name: string, add: () => unknown): void
    register(options: { name: string; id: string; inject(sessionId: string): unknown }, component: unknown): unknown
  }
  modelDirectories: { directoryFor(sessionId: string): { store: Store<DirectoryState> } }
  sessions: { binding(sessionId: string): MeterBinding | undefined }
  get?(name: 'configForms'): { get(namespace: 'ui-chat'): UsageSettings } | undefined
}

interface ReplyProps {
  readonly sessionId: string
  readonly settings?: UsageSettings
  readonly events?: MeterEvents
  readonly messageId: string
}

export function CliReplyMeter({ sessionId, settings, events, messageId }: ReplyProps): ReactElement | null {
  const { value } = useStore(settings ?? SETTINGS)
  const reply = usePromptUsage(events, sessionId).get(messageId)
  return reply === undefined || value?.performanceUsage === 'compact' ? null : <TokenPill {...reply} />
}

interface TimingProps {
  readonly sessionId: string
  readonly directory: Store<DirectoryState>
  readonly binding?: MeterBinding
  readonly settings?: UsageSettings
}

async function readTiming(query: URLSearchParams, signal: AbortSignal): Promise<CliDecodeStats | undefined> {
  const response = await window.fetch(`${CLI_TIMING_PATH}?${query.toString()}`, { signal })
  return response.ok ? readCliDecodeStats(await response.json()) : undefined
}

function useTiming(sessionId: string, provider: string | undefined): CliDecodeStats | undefined {
  const [loaded, setLoaded] = useState<{ sessionId: string; provider: string; timing?: CliDecodeStats }>()
  useEffect(() => {
    if (provider === undefined) return
    const query = new URLSearchParams({ sessionId, provider })
    const controller = new AbortController()
    let timer: number | undefined
    const refresh = (): void => {
      readTiming(query, controller.signal)
        .then((timing) => {
          if (!controller.signal.aborted) setLoaded({ sessionId, provider, timing })
        })
        .catch(() => {
          // A temporary metrics failure must not interrupt the conversation.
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
  return loaded?.sessionId === sessionId && loaded.provider === provider ? loaded.timing : undefined
}

export function CliTimingSeat({ sessionId, directory, binding, settings }: TimingProps): ReactElement | null {
  const { current } = useStore(directory)
  const { value } = useStore(settings ?? SETTINGS)
  const started = useStarted(binding?.session)
  const removed = useRemoved(binding?.session)
  const counts = useStore(binding?.session.projections?.faceOf('sessionStats') ?? EMPTY_ACTIVITY)
  const provider = current?.provider
  const timing = useTiming(sessionId, started && !removed && isCliRoute(provider) ? provider : undefined)
  return timing === undefined ? null : (
    <ActivityPill counts={counts} performance={timing} compact={value?.performanceUsage === 'compact'} />
  )
}

function installStyles(): () => void {
  const style = document.createElement('style')
  style.dataset.plugin = 'dsh-ccgui-meters'
  style.textContent = METER_STYLES
  document.head.append(style)
  return () => style.remove()
}

export function registerMeterSeats(ctx: MeterContext): void {
  const settings = () => ctx.get?.('configForms')?.get('ui-chat')
  ctx.effect(installStyles, 'ccgui: meters')
  ctx.slots.inject(ACTIVITY_SLOT, () =>
    ctx.slots.register(
      {
        name: ACTIVITY_SLOT,
        id: 'dsh-ccgui.timing',
        inject: (sessionId) => ({
          sessionId,
          directory: ctx.modelDirectories.directoryFor(sessionId).store,
          binding: ctx.sessions.binding(sessionId),
          settings: settings(),
        }),
      },
      CliTimingSeat,
    ),
  )
  ctx.slots.inject(REPLY_SLOT, () =>
    ctx.slots.register(
      {
        name: REPLY_SLOT,
        id: 'dsh-ccgui.reply-usage',
        inject: (sessionId) => ({
          sessionId,
          events: ctx.sessions.binding(sessionId)?.eventSource,
          settings: settings(),
        }),
      },
      CliReplyMeter,
    ),
  )
}
