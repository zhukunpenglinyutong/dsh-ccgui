/// <reference lib="dom" />

/**
 * Display a CLI's reported context usage in the composer's native dock.
 * @module dsh-ccgui/client/context-pill
 */

import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties, ReactElement, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import type { CliContextUsage } from '../constants.ts'

const CONTEXT_LABEL = 'CLI 上下文'
const TOOLTIP_DELAY_MS = 200
const RADIUS = 5
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

const compactCount = (value: number): string => {
  if (value < 1_000) return String(value)
  const [scale, suffix] = value < 1_000_000 ? [1_000, 'K'] : [1_000_000, 'M']
  const scaled = value / scale
  return `${scaled >= 100 ? Math.round(scaled) : Math.round(scaled * 10) / 10}${suffix}`
}
interface StatProps {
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
  const style = { '--ccgui-stat-anchor': `--ccgui-stat-${id.replaceAll(':', '')}` } as CSSProperties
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

function StatPill({ label, title, icon, children }: StatProps): ReactElement {
  const { open, setOpen, trigger, panel, id, style } = useStatDialog()
  const accessible = `${title} ${label}`
  const button = (
    <button
      type="button"
      className="dsh-ccgui-stat-button"
      aria-label={accessible}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-controls={open ? id : undefined}
      onClick={() => setOpen(!open)}
    >
      {icon}
      <span>{accessible}</span>
    </button>
  )
  return (
    <span
      ref={trigger}
      style={style}
      className="dsh-ccgui-stat dsh-ccgui-stat--context"
      data-composer-stat="cli-context"
    >
      <Tooltip label={accessible} side="top" delayMs={TOOLTIP_DELAY_MS} disabled={open}>
        {button}
      </Tooltip>
      {open &&
        createPortal(
          <div
            ref={panel}
            id={id}
            style={style}
            className="dsh-ccgui-stat-panel dsh-ccgui-stat-panel--context"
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

function ContextIcon({ percent }: { readonly percent: number }): ReactElement {
  return (
    <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true" fill="none" strokeWidth="2">
      <circle cx="7" cy="7" r={RADIUS} className="dsh-ccgui-context-track" />
      <circle
        cx="7"
        cy="7"
        r={RADIUS}
        className="dsh-ccgui-context-fill"
        strokeLinecap="round"
        strokeDasharray={`${(CIRCUMFERENCE * percent) / 100} ${CIRCUMFERENCE}`}
        transform="rotate(-90 7 7)"
      />
    </svg>
  )
}

export function ContextPill({ used, size }: CliContextUsage): ReactElement {
  const percent = Math.min(100, Math.round((used / size) * 100))
  const label = `${percent}%`
  return (
    <StatPill title={CONTEXT_LABEL} label={label} icon={<ContextIcon percent={percent} />}>
      <div className="dsh-ccgui-context-heading">
        <span>{CONTEXT_LABEL}</span>
        <strong>{label}</strong>
        <strong>{`~${compactCount(used)} / ${compactCount(size)}`}</strong>
      </div>
      <div
        className="dsh-ccgui-context-bar"
        role="progressbar"
        aria-label={CONTEXT_LABEL}
        aria-valuemin={0}
        aria-valuemax={size}
        aria-valuenow={Math.min(used, size)}
      >
        <div style={{ width: label }} />
      </div>
    </StatPill>
  )
}
