/**
 * Collect the command output and exit status ACP sends as terminal metadata
 * instead of tool content.
 * @module dsh-ccgui/terminal-output
 */

import type { ToolCallUpdate } from '@agentclientprotocol/sdk'

const OUTPUT_LIMIT = 32_768
const TRUNCATED = '…（仅保留末尾输出）'

export interface TerminalReport {
  readonly output: string
  readonly truncated: boolean
  readonly exitCode: number | undefined
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null
}

function chunkText(value: unknown): string | undefined {
  if (!isRecord(value)) return undefined
  const data = value.data
  return typeof data === 'string' ? data : undefined
}

/** Terminal and non-terminal ACP replies can carry an exit code. */
export function exitCodeOf(value: unknown): number | undefined {
  if (!isRecord(value)) return undefined
  const code = value.exit_code
  return typeof code === 'number' && Number.isInteger(code) ? code : undefined
}

/** Keep a bounded tail so a noisy CLI cannot fill the session with terminal output. */
export function mergeTerminalReport(
  previous: TerminalReport | undefined,
  meta: ToolCallUpdate['_meta'],
): TerminalReport | undefined {
  const chunk = chunkText(meta?.terminal_output_delta) ?? chunkText(meta?.terminal_output)
  const exitCode = exitCodeOf(meta?.terminal_exit)
  if (chunk === undefined && exitCode === undefined) return previous
  const text = (previous?.output ?? '') + (chunk ?? '')
  return {
    output: text.slice(-OUTPUT_LIMIT),
    truncated: previous?.truncated === true || text.length > OUTPUT_LIMIT,
    exitCode: exitCode ?? previous?.exitCode,
  }
}

export function terminalText(report: TerminalReport | undefined): string | undefined {
  if (report === undefined || report.output === '') return undefined
  return report.truncated ? `${TRUNCATED}\n${report.output}` : report.output
}
