import { describe, expect, it } from 'vitest'
import { PromptUsage } from '../../src/session/prompt-usage.ts'

const COUNTS = { totalTokens: 150, inputTokens: 20, cachedReadTokens: 100, cachedWriteTokens: 0 }

describe('ACP prompt accounting', () => {
  it.each([25, 30])('keeps reasoning inside output for both ACP conventions (%s)', (outputTokens) => {
    const usage = new PromptUsage()
    usage.observe({ ...COUNTS, outputTokens, thoughtTokens: 5 }, 'actual-model')
    expect(usage.finish()).toMatchObject({
      usage: { total: 150, output: 30, uncachedInput: 20, cacheRead: 100, reasoning: 5 },
      models: ['actual-model'],
    })
  })

  it('keeps complete prompt sums separate from any prior reply', () => {
    const usage = new PromptUsage()
    const report = { ...COUNTS, outputTokens: 30 }
    usage.observe(report, 'one')
    usage.observe(report, 'two')
    expect(usage.finish()).toMatchObject({ usage: { total: 300, output: 60 }, models: ['one', 'two'] })
    expect(usage.finish()).toEqual({})
  })

  it('does not fill missing or inconsistent prompt totals', () => {
    const usage = new PromptUsage()
    usage.observe({ ...COUNTS, outputTokens: 31 }, 'model')
    usage.observe({ ...COUNTS, outputTokens: 30 }, 'model')
    expect(usage.finish()).toEqual({})
    usage.observe(undefined, 'model')
    expect(usage.finish()).toEqual({})
  })
})
