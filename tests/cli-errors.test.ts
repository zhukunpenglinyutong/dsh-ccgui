import { LlmError } from '@deepseek-ai/dsh-llm'
import { describe, expect, it } from 'vitest'
import { cliError } from '../src/cli-errors.ts'

describe('cliError', () => {
  it('carries the plugin failure code as a real LlmError', () => {
    const error = cliError('这个 CLI 已退出。', 'CLI_START_FAILED')
    expect(error).toBeInstanceOf(LlmError)
    expect(error.code).toBe('CLI_START_FAILED')
    expect(error.failure).toMatchObject({ message: '这个 CLI 已退出。', code: 'CLI_START_FAILED' })
  })

  it('keeps the cause for diagnostics', () => {
    const cause = new Error('socket closed')
    const error = cliError('无法切换模式。', 'CLI_MODE_FAILED', { cause })
    expect(error.cause).toBe(cause)
    expect(error.code).toBe('CLI_MODE_FAILED')
  })
})
