/**
 * Read stream intervals measured by the OpenCode client in its own session store.
 * @module dsh-ccgui/session/opencode-timing
 */

import { join } from 'node:path'
import { isMetricCount } from '../constants.ts'
import type { CliDecodeStats } from '../constants.ts'

const EMPTY: CliDecodeStats = { output: 0, decodeMs: 0, modelMs: 0, ttftMs: 0, samples: 0 }

function fields(value: unknown): Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
}

function parse(value: unknown): unknown {
  return typeof value === 'string' ? (JSON.parse(value) as unknown) : undefined
}

function addTiming(stats: CliDecodeStats, row: Readonly<Record<string, unknown>>): CliDecodeStats {
  const { output, reasoning } = fields(parse(row.tokens))
  const { created, firstToken, streamed } = fields(parse(row.timing))
  if (!isMetricCount(output) || !isMetricCount(reasoning) || !isMetricCount(created)) return stats
  if (!isMetricCount(firstToken) || !isMetricCount(streamed) || firstToken < created || streamed <= firstToken)
    return stats
  // Together these are the output tokens from the request whose stream was timed.
  return {
    output: stats.output + output + reasoning,
    decodeMs: stats.decodeMs + streamed - firstToken,
    modelMs: stats.modelMs + streamed - created,
    ttftMs: stats.ttftMs + firstToken - created,
    samples: stats.samples + 1,
  }
}

/** Read only accounting fields; no transcript, credentials, or model request is needed. */
export async function readOpenCodeTiming(dataHome: string, nativeId: string): Promise<CliDecodeStats | undefined> {
  try {
    const { DatabaseSync } = await import('node:sqlite')
    const db = new DatabaseSync(join(dataHome, 'opencode', 'opencode.db'), { readOnly: true })
    try {
      const rows = db
        .prepare(
          `select json_extract(data, '$.tokens') as tokens, json_extract(data, '$.time') as timing
           from session_message where session_id = ? and type = 'assistant' and json_valid(data)`,
        )
        .all(nativeId)
      const stats = rows.reduce(addTiming, EMPTY)
      return stats.samples > 0 ? stats : undefined
    } finally {
      db.close()
    }
  } catch {
    // An absent SQLite API or a different storage layout cannot supply reliable timing.
    return undefined
  }
}
