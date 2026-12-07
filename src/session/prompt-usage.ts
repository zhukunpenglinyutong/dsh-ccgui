/**
 * Collect only the counters from prompts whose adapter reports request-scoped usage.
 * @module dsh-ccgui/session/prompt-usage
 */

import type { Usage } from '@agentclientprotocol/sdk'
import { isMetricCount, readPromptTokens } from '../constants.ts'
import type { CliPromptReport, CliTokenUsage } from '../constants.ts'

function fromAcp(usage: Usage | null | undefined): CliTokenUsage | undefined {
  if (usage == null) return undefined
  const { totalTokens: total, inputTokens, outputTokens, cachedReadTokens, cachedWriteTokens, thoughtTokens } = usage
  const cacheRead = cachedReadTokens ?? undefined
  const cacheWrite = cachedWriteTokens ?? undefined
  if (!isMetricCount(inputTokens) || !isMetricCount(outputTokens)) return undefined
  const output = total - inputTokens - (cacheRead ?? 0) - (cacheWrite ?? 0)
  // An adapter may include reasoning in output or report it separately.
  if (output !== outputTokens && output !== outputTokens + (thoughtTokens ?? 0)) return undefined
  return readPromptTokens({
    total,
    output,
    uncachedInput: inputTokens,
    cacheRead,
    cacheWrite,
    reasoning: thoughtTokens ?? undefined,
  })
}

function sum(a: number | undefined, b: number | undefined): number | undefined {
  return a === undefined || b === undefined ? undefined : a + b
}

function combine(first: CliTokenUsage, second: CliTokenUsage): CliTokenUsage | undefined {
  return readPromptTokens({
    total: first.total + second.total,
    output: first.output + second.output,
    uncachedInput: first.uncachedInput + second.uncachedInput,
    cacheRead: sum(first.cacheRead, second.cacheRead),
    cacheWrite: sum(first.cacheWrite, second.cacheWrite),
    reasoning: sum(first.reasoning, second.reasoning),
  })
}

/** Summarizes consecutive native prompts before the bridge finishes its current reply. */
export class PromptUsage {
  private pending: CliTokenUsage | undefined
  private complete = true
  private models: readonly string[] = []

  observe(value: Usage | null | undefined, model: string | undefined): void {
    const usage = fromAcp(value)
    this.pending = this.pending === undefined || usage === undefined ? usage : combine(this.pending, usage)
    this.complete &&= this.pending !== undefined
    if (model !== undefined && !this.models.includes(model)) this.models = [...this.models, model]
  }

  finish(): CliPromptReport {
    const { pending, complete, models } = this
    this.reset()
    return complete && pending !== undefined ? { usage: pending, models } : {}
  }

  reset(): void {
    this.pending = undefined
    this.complete = true
    this.models = []
  }
}
