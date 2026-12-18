import { describe, expect, it, vi } from 'vitest'
import { mirroredCallId, ptcCall, readPtcWrap } from '../../src/session/ptc-call.ts'
import { mergeToolUpdate, toCliToolArgs } from '../../src/tool-record.ts'
import type { ToolRecord } from '../../src/tool-record.ts'

const runtime = (fields: Record<string, unknown> = {}): Record<string, unknown> => ({
  language: 'typescript',
  programFormat: 'function-body',
  timeout: { defaultMs: 120_000, maxMs: 600_000 },
  ...fields,
})

function record(fields: Partial<ToolRecord> = {}): ToolRecord {
  return {
    ...mergeToolUpdate(undefined, { toolCallId: 'a', title: 'Edit', status: 'pending' }, () => 'cli-1'),
    ...fields,
  }
}

interface RunCodeArgs {
  readonly code: string
  readonly description: string
  readonly timeoutMs?: number
}

const argsOf = (call: { readonly arguments: string }): RunCodeArgs => JSON.parse(call.arguments) as RunCodeArgs

type Binding = (args: unknown) => Promise<unknown>

/** Run the program the way a TypeScript function-body runtime does. */
function runProgram(code: string, cliTool: Binding): Promise<unknown> {
  // eslint-disable-next-line @typescript-eslint/no-implied-eval -- the generated program is the unit under test
  const body = new Function('tools', `return (async () => {\n${code}\n})()`) as (tools: unknown) => Promise<unknown>
  return body({ cli_tool: cliTool })
}

describe('readPtcWrap', () => {
  it('wraps for a TypeScript function-body runtime, with its longest timeout', () => {
    expect(readPtcWrap(runtime())).toEqual({ format: 'function-body', timeoutMs: 600_000 })
  })

  // DSH 0.3.0-rc.2 runs the Node PTC provider as a scoped REPL by default.
  it.each(['scoped-repl', 'repl'])('wraps for the %s syntax the host reports', (programFormat) => {
    expect(readPtcWrap(runtime({ programFormat }))).toEqual({ format: programFormat, timeoutMs: 600_000 })
  })

  it('leaves the timeout out when the runtime has no deadline control', () => {
    expect(readPtcWrap(runtime({ timeout: undefined }))).toEqual({ format: 'function-body' })
    expect(readPtcWrap(runtime({ timeout: { maxMs: 0 } }))).toEqual({ format: 'function-body' })
    expect(readPtcWrap(runtime({ timeout: { maxMs: 'long' } }))).toEqual({ format: 'function-body' })
  })

  // The program is written for function bodies and REPL statements; other syntaxes would not run it.
  it.each([
    ['no runtime', undefined],
    ['a non-object', 'typescript'],
    ['Python', runtime({ language: 'python' })],
    ['a TypeScript script', runtime({ programFormat: 'script' })],
    ['an unknown format', runtime({ programFormat: 'module' })],
  ])('cannot wrap for %s', (_name, value) => {
    expect(readPtcWrap(value)).toBeUndefined()
  })
})

describe('ptcCall', () => {
  it('keeps the call id and sends a run_code call', () => {
    const call = ptcCall(record(), { format: 'function-body', timeoutMs: 600_000 })
    expect(call.id).toBe('cli-1')
    expect(call.name).toBe('run_code')
    const { code, ...rest } = argsOf(call)
    expect(code).toContain('tools.cli_tool(')
    expect(rest).toEqual({ description: 'Edit', timeoutMs: 600_000 })
  })

  it('passes no timeout when the runtime has none', () => {
    expect(argsOf(ptcCall(record(), { format: 'function-body' }))).not.toHaveProperty('timeoutMs')
  })

  it('describes a command by the command, and an untitled call generically', () => {
    const command = record({ kind: 'execute', rawInput: { command: 'npm test' } })
    expect(argsOf(ptcCall(command, { format: 'function-body' })).description).toBe('npm test')
    expect(argsOf(ptcCall(record({ title: '  ' }), { format: 'function-body' })).description).toBe('CLI 工具调用')
  })

  it('runs a program that hands the mirror tool the same arguments and returns its text', async () => {
    const original = record({ title: 'He said "hi"\n\\ 改动 done', locations: ['/a.ts'] })
    const cliTool = vi.fn<Binding>(() => Promise.resolve({ text: 'edited', diffs: [] }))
    await expect(runProgram(argsOf(ptcCall(original, { format: 'function-body' })).code, cliTool)).resolves.toBe(
      'edited',
    )
    expect(cliTool).toHaveBeenCalledWith(toCliToolArgs(original))
  })

  // A failed call must fail run_code too, or the card would show it as a success.
  it('lets a failed mirror call fail the program', async () => {
    const cliTool = vi.fn<Binding>(() => Promise.reject(new Error('denied')))
    await expect(runProgram(argsOf(ptcCall(record(), { format: 'function-body' })).code, cliTool)).rejects.toThrow(
      'denied',
    )
  })

  // A scoped REPL evaluates statements and surfaces only what inspect() is handed.
  it('shows the mirror text through inspect() when the runtime is a REPL', async () => {
    const original = record({ title: 'Edit', locations: ['/a.ts'] })
    const cliTool = vi.fn<Binding>(() => Promise.resolve({ text: 'edited', diffs: [] }))
    const inspect = vi.fn<(value: unknown) => void>()
    const { code } = argsOf(ptcCall(original, { format: 'scoped-repl' }))
    expect(code).not.toContain('return ')
    // eslint-disable-next-line @typescript-eslint/no-implied-eval -- the generated program is the unit under test
    const body = new Function('tools', 'inspect', `return (async () => {\n${code}\n})()`) as (
      tools: unknown,
      inspect: (value: unknown) => void,
    ) => Promise<unknown>
    await body({ cli_tool: cliTool }, inspect)
    expect(cliTool).toHaveBeenCalledWith(toCliToolArgs(original))
    expect(inspect).toHaveBeenCalledWith('edited')
  })

  it('lets a failed mirror call fail a REPL program too', async () => {
    const cliTool = vi.fn<Binding>(() => Promise.reject(new Error('denied')))
    const inspect = vi.fn<(value: unknown) => void>()
    const { code } = argsOf(ptcCall(record(), { format: 'scoped-repl' }))
    // eslint-disable-next-line @typescript-eslint/no-implied-eval -- the generated program is the unit under test
    const body = new Function('tools', 'inspect', `return (async () => {\n${code}\n})()`) as (
      tools: unknown,
      inspect: (value: unknown) => void,
    ) => Promise<unknown>
    await expect(body({ cli_tool: cliTool }, inspect)).rejects.toThrow('denied')
    expect(inspect).not.toHaveBeenCalled()
  })
})

describe('mirroredCallId', () => {
  it('reads the outer call id from a nested PTC call id', () => {
    expect(mirroredCallId('cli-1:ptc:1')).toBe('cli-1')
    expect(mirroredCallId('cli-1:ptc:42')).toBe('cli-1')
  })

  it('returns undefined for an id that is not nested', () => {
    expect(mirroredCallId('cli-1')).toBeUndefined()
    expect(mirroredCallId('cli-1:ptc:')).toBeUndefined()
    expect(mirroredCallId('cli-1:ptc:x')).toBeUndefined()
  })
})
