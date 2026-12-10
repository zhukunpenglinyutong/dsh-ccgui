/**
 * Keep explicit CLI preferences with their DSH sessions across a host restart.
 * @module dsh-ccgui/session/mode-picks
 */

import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { isCliRoute } from '../constants.ts'

const VERSION = 1

interface ModePick {
  readonly provider: string
  readonly mode: string
}

export type ModePicks = ReadonlyMap<string, ModePick>

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function readPicks(text: string): ModePicks {
  const data: unknown = JSON.parse(text)
  if (!isObject(data) || data.version !== VERSION || !isObject(data.picks)) return new Map()
  return new Map(
    Object.entries(data.picks).flatMap(([id, pick]): [string, ModePick][] => {
      if (!isObject(pick)) return []
      const { provider, mode } = pick
      return id !== '' &&
        typeof provider === 'string' &&
        isCliRoute(provider) &&
        typeof mode === 'string' &&
        mode !== ''
        ? [[id, { provider, mode }]]
        : []
    }),
  )
}

/** Read only at startup; save on a mode change so the next prompt never races a reload. */
export class ModePicksFile {
  constructor(private readonly path: string) {}

  read(): ModePicks {
    try {
      return readPicks(readFileSync(this.path, 'utf8'))
    } catch (error: unknown) {
      if (isObject(error) && error.code === 'ENOENT') return new Map()
      throw error
    }
  }

  save(picks: ModePicks): void {
    const temporary = `${this.path}.${randomUUID()}.tmp`
    mkdirSync(dirname(this.path), { recursive: true })
    try {
      writeFileSync(temporary, JSON.stringify({ version: VERSION, picks: Object.fromEntries(picks) }), 'utf8')
      renameSync(temporary, this.path)
    } finally {
      rmSync(temporary, { force: true })
    }
  }
}
