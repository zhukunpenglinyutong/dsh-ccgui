/**
 * Match one complete ACP summary to the host's closing reply for that turn.
 * @module dsh-ccgui/client/prompt-usage-history
 */

import { isCliRoute, isMetricCount, readPromptTokens } from '../constants.ts'
import type { CliTokenUsage } from '../constants.ts'
import { useStore } from './store.ts'
import type { Store } from './store.ts'

interface Entry {
  readonly event: { readonly type: string; readonly data?: unknown }
}

export type MeterEvents = Store<{
  readonly entries: readonly Entry[]
  readonly revision: number
  readonly change: { readonly kind: string; readonly entries?: readonly Entry[]; readonly entry?: Entry }
}>

interface ReplyUsage {
  readonly usage: CliTokenUsage
  readonly route: string
}

interface OpenTurn {
  readonly lastReply?: string
  readonly reply?: ReplyUsage
  readonly finished?: ReadonlySet<number>
  readonly incomplete?: boolean
}

interface UsageSource {
  readonly provider?: unknown
  readonly model?: unknown
  readonly replayState?: { readonly response?: { readonly dshSessionId?: unknown; readonly cliPromptUsage?: unknown } }
}

type ChatBlock = { readonly type?: unknown; readonly text?: unknown } | null

function report(source: UsageSource | undefined, sessionId: string): ReplyUsage | undefined {
  const { provider, model, replayState } = source ?? {}
  const response = replayState?.response
  if (typeof provider !== 'string' || !isCliRoute(provider) || response?.dshSessionId !== sessionId) return undefined
  const summary = response.cliPromptUsage as { readonly usage?: unknown; readonly models?: unknown } | undefined
  const usage = readPromptTokens(summary?.usage)
  if (usage === undefined) return undefined
  const models = Array.isArray(summary?.models)
    ? summary.models.filter((value): value is string => typeof value === 'string')
    : []
  const routes = models.map((id) => `${provider}/${id}`)
  return {
    usage,
    route: routes.length ? routes.join(', ') : typeof model === 'string' ? `${provider}/${model}` : provider,
  }
}

function isPromptFinish(source: UsageSource | undefined, blocks: readonly ChatBlock[]): boolean {
  const provider = source?.provider
  if (typeof provider !== 'string' || !isCliRoute(provider)) return false
  // Earlier replies without tool calls can be separate prompts, even when their counters are missing.
  return source?.replayState?.response?.cliPromptUsage != null || !blocks.some((block) => block?.type === 'tool-call')
}

function readReply(data: Record<string, unknown>, turn: OpenTurn, sessionId: string): OpenTurn {
  if (data.interrupted === true) return { ...turn, incomplete: true }
  const message = data.message as { id?: string; source?: UsageSource; content?: readonly ChatBlock[] } | undefined
  const blocks = message?.content ?? []
  const finished = isPromptFinish(message?.source, blocks)
  const step = finished && isMetricCount(data.step) ? data.step : undefined
  const hasText = blocks.some(
    (block) => block?.type === 'text' && typeof block.text === 'string' && block.text.trim() !== '',
  )
  return {
    lastReply: hasText ? message?.id : turn.lastReply,
    reply: report(message?.source, sessionId),
    finished: step === undefined ? turn.finished : new Set([...(turn.finished ?? []), step]),
    incomplete: turn.incomplete === true || (finished && step === undefined),
  }
}

function repliesFrom(entries: readonly Entry[], sessionId: string): ReadonlyMap<string, ReplyUsage> {
  const open = new Map<number, OpenTurn>()
  const replies = new Map<string, ReplyUsage>()
  for (const { event } of entries) {
    const data = event.data as Record<string, unknown> | undefined
    if (typeof data?.turn !== 'number') continue
    if (event.type === 'turn/start') {
      open.set(data.turn, {})
    } else if (event.type === 'assistant/message') {
      // A window that starts mid-turn cannot establish that this report is the only one.
      const turn = open.get(data.turn)
      if (turn !== undefined) open.set(data.turn, readReply(data, turn, sessionId))
    } else if (event.type === 'turn/end') {
      const turn = open.get(data.turn)
      open.delete(data.turn)
      const reason = data.reason as { readonly kind?: string } | undefined
      if (reason?.kind !== 'completed' && reason?.kind !== 'max-tokens') continue
      if (turn?.incomplete === true || turn?.finished?.size !== 1) continue
      if (turn.lastReply !== undefined && turn.reply !== undefined) replies.set(turn.lastReply, turn.reply)
    }
  }
  return replies
}

const NONE: ReadonlyMap<string, ReplyUsage> = new Map()
const EMPTY: Store<ReadonlyMap<string, ReplyUsage>> = { getSnapshot: () => NONE, subscribe: () => () => undefined }
const histories = new WeakMap<MeterEvents, Store<ReadonlyMap<string, ReplyUsage>>>()
const changesUsage = ({ event }: Entry): boolean =>
  event.type === 'assistant/message' || event.type === 'turn/start' || event.type === 'turn/end'

function historyOf(events: MeterEvents, sessionId: string): Store<ReadonlyMap<string, ReplyUsage>> {
  const existing = histories.get(events)
  if (existing !== undefined) return existing
  let lastRevision = -1
  let replies = NONE
  const store = {
    subscribe: (listener: () => void) => events.subscribe(listener),
    getSnapshot: () => {
      const { revision, change, entries } = events.getSnapshot()
      if (lastRevision === revision) return replies
      const incremental = change.kind === 'append' || change.kind === 'settle-assistant'
      const changed = change.entries?.some(changesUsage) ?? (change.entry === undefined || changesUsage(change.entry))
      if (lastRevision < 0 || lastRevision + 1 !== revision || !incremental || changed)
        replies = repliesFrom(entries, sessionId)
      lastRevision = revision
      return replies
    },
  }
  histories.set(events, store)
  return store
}

/** Reads completed, unambiguous reply counters; streaming deltas do not recompute history. */
export function usePromptUsage(events: MeterEvents | undefined, sessionId: string): ReadonlyMap<string, ReplyUsage> {
  return useStore(events === undefined ? EMPTY : historyOf(events, sessionId))
}
