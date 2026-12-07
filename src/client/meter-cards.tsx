/// <reference lib="dom" />

/**
 * Cards for a measured CLI reply and native client stream timing.
 * @module dsh-ccgui/client/meter-cards
 */

import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties, ReactElement, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { IconDatabaseOutlineRegular, IconGaugeOutlineRegular, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import { isMetricCount } from '../constants.ts'
import type { CliDecodeStats, CliTokenUsage } from '../constants.ts'

const count = new Intl.NumberFormat('zh-CN')
const compactCount = (value: number): string => {
  if (value < 1_000) return String(value)
  const [scale, suffix] = value < 1_000_000 ? [1_000, 'K'] : [1_000_000, 'M']
  const scaled = value / scale
  return `${scaled >= 100 ? Math.round(scaled) : Math.round(scaled * 10) / 10}${suffix}`
}
const tokens = (value: number): string => `${count.format(value)} tok`

function cachePercent({ total, output, cacheRead }: CliTokenUsage, digits: number): string | undefined {
  const input = total - output
  if (input === 0 || cacheRead === undefined) return undefined
  const scale = 10 ** digits
  const percent = Math.round((cacheRead / input) * 100 * scale) / scale
  if (percent < 100 || cacheRead === input) return `${percent}%`
  // Keep even a tiny miss distinct from a full hit, as in the host's own cards.
  const missed = ((input - cacheRead) / input) * 100
  const places = Math.floor(-Math.log10(missed)) + 1
  return `${(100 - missed).toFixed(places)}%`
}

type StatKind = 'activity' | 'turn'

interface StatProps {
  readonly kind: StatKind
  readonly label: string
  readonly title: string
  readonly icon: ReactNode
  readonly children: ReactNode
}

function useStatDialog() {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLSpanElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const id = useId()
  const style = { '--ccgui-meter-anchor': `--ccgui-meter-${id.replaceAll(':', '')}` } as CSSProperties
  useEffect(() => {
    if (!open) return
    const outside = (event: MouseEvent): void => {
      if (
        event.target instanceof Node &&
        !trigger.current?.contains(event.target) &&
        !panel.current?.contains(event.target)
      ) {
        setOpen(false)
      }
    }
    const escape = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('click', outside, true)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('click', outside, true)
      document.removeEventListener('keydown', escape)
    }
  }, [open])
  return { open, setOpen, trigger, panel, id, style }
}

function StatPill({ kind, label, title, icon, children }: StatProps): ReactElement {
  const { open, setOpen, trigger, panel, id, style } = useStatDialog()
  const button = (
    <button
      type="button"
      className="dsh-ccgui-meter-button"
      aria-label={label}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-controls={open ? id : undefined}
      onClick={() => setOpen(!open)}
    >
      {icon}
      <span>{label}</span>
    </button>
  )
  return (
    <span
      ref={trigger}
      style={style}
      className={`dsh-ccgui-meter dsh-ccgui-meter--${kind}`}
      data-composer-stat={kind === 'turn' ? undefined : kind}
    >
      {kind === 'turn' ? (
        button
      ) : (
        <Tooltip label={label} side="top" delayMs={200} disabled={open}>
          {button}
        </Tooltip>
      )}
      {open &&
        createPortal(
          <div
            ref={panel}
            id={id}
            style={style}
            className={`dsh-ccgui-meter-panel dsh-ccgui-meter-panel--${kind}`}
            role="dialog"
            aria-label={title}
          >
            {children}
          </div>,
          document.body,
        )}
    </span>
  )
}

function StatRow({ label, children }: { readonly label: string; readonly children: ReactNode }): ReactElement {
  return (
    <>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </>
  )
}

function TokenDetails({
  usage,
  route,
  hit,
}: {
  readonly usage: CliTokenUsage
  readonly route: string
  readonly hit?: string
}) {
  return (
    <dl data-turn-usage-details>
      <StatRow label="提供方 / 模型">{route}</StatRow>
      {hit !== undefined && <StatRow label="缓存命中">{hit}</StatRow>}
      <StatRow label="未缓存输入">{tokens(usage.uncachedInput)}</StatRow>
      {usage.cacheRead !== undefined && <StatRow label="缓存读取">{tokens(usage.cacheRead)}</StatRow>}
      {usage.cacheWrite !== undefined && <StatRow label="缓存写入">{tokens(usage.cacheWrite)}</StatRow>}
      <StatRow label="输出">
        {tokens(usage.output)}
        {usage.reasoning !== undefined && (
          <span className="dsh-ccgui-meter-reasoning">（其中推理 {tokens(usage.reasoning)}）</span>
        )}
      </StatRow>
    </dl>
  )
}

export function TokenPill({
  usage,
  route,
}: {
  readonly usage: CliTokenUsage
  readonly route: string
}): ReactElement | null {
  if (usage.total === 0) return null
  const hit = cachePercent(usage, 1)
  const label = `用量 ${compactCount(usage.total)} tok`
  const title = '本轮用量'
  const icon = <IconDatabaseOutlineRegular size={14} />
  return (
    <StatPill kind="turn" label={label} title={title} icon={icon}>
      <div className="dsh-ccgui-meter-title">
        <span>
          {icon}
          {title}
        </span>
        <span>{tokens(usage.total)}</span>
      </div>
      <TokenDetails usage={usage} route={route} hit={hit} />
    </StatPill>
  )
}

function duration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}毫秒`
  const seconds = ms / 1000
  if (seconds < 60) return `${Math.round(seconds * 10) / 10}秒`
  const rounded = Math.round(seconds)
  return `${Math.floor(rounded / 60)}分${rounded % 60}秒`
}

function activityCounts(value: unknown): { turns: number; steps: number; toolMs?: number } | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const { turns, steps, toolMs } = value as Record<string, unknown>
  if (!isMetricCount(turns) || !isMetricCount(steps) || steps === 0) return undefined
  return { turns, steps, ...(isMetricCount(toolMs) ? { toolMs } : {}) }
}

export function ActivityPill({
  counts,
  performance,
  compact,
}: {
  readonly counts: unknown
  readonly performance: CliDecodeStats
  readonly compact: boolean
}): ReactElement | null {
  const stats = activityCounts(counts)
  if (stats === undefined) return null
  const speed = `${Math.round((performance.output * 10000) / performance.decodeMs) / 10} tok/s`
  const reading = `${stats.turns} 轮 ${stats.steps} 步`
  const icon = <IconGaugeOutlineRegular size={14} />
  if (compact)
    return (
      <span className="dsh-ccgui-meter dsh-ccgui-meter--activity" data-composer-stat="activity">
        <span className="dsh-ccgui-meter-button">
          {icon}
          <span>{speed}</span>
        </span>
      </span>
    )
  return (
    <StatPill kind="activity" label={`${reading} · ${speed}`} title="会话统计" icon={icon}>
      <div className="dsh-ccgui-meter-title">
        <span>{icon}会话统计</span>
        <span>{reading}</span>
      </div>
      <dl data-session-stats-details>
        <StatRow label="模型用时">{duration(performance.modelMs)}</StatRow>
        {stats.toolMs !== undefined && stats.toolMs > 0 && (
          <StatRow label="工具调用用时">{duration(stats.toolMs)}</StatRow>
        )}
        <StatRow label="首 token 平均（TTFT）">{duration(performance.ttftMs / performance.samples)}</StatRow>
        <StatRow label="输出速度（TPS）">{speed}</StatRow>
      </dl>
    </StatPill>
  )
}
