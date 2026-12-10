/**
 * Keep the last ACP context report independently of a prompt's completion.
 * @module dsh-ccgui/session/context-snapshots
 */

import { createHash, randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { readContextUsage } from '../constants.ts'
import type { CliContextUsage, CliContextSnapshot } from '../constants.ts'

const VERSION = 1

function contextCheckpointPath(directory: string, sessionId: string, provider: string): string {
  const name = createHash('sha256')
    .update(JSON.stringify([sessionId, provider]))
    .digest('hex')
  return join(directory, `${name}.json`)
}

interface RecordedContext {
  readonly nativeId: string
  readonly context?: CliContextUsage
}

/** A checkpoint owned by one DSH session and CLI route. */
export interface ContextCheckpoint {
  read(nativeId: string): CliContextUsage | undefined
  save(nativeId: string, context: CliContextUsage | undefined): void
}

function recordedContext(text: string): RecordedContext | undefined {
  const data: unknown = JSON.parse(text)
  if (typeof data !== 'object' || data === null) return undefined
  const { version, nativeId, context } = data as Record<string, unknown>
  if (version !== VERSION || typeof nativeId !== 'string' || nativeId === '') return undefined
  const usage = readContextUsage(context)
  if (context !== undefined && usage === undefined) return undefined
  return { nativeId, ...(usage === undefined ? {} : { context: usage }) }
}

/** Only numeric usage and the native identity are written, one file per session and route. */
export class ContextSnapshots {
  private records: ReadonlyMap<string, RecordedContext | undefined> = new Map()

  constructor(
    private readonly directory: string,
    private readonly warn: (message: string) => void,
  ) {}

  forSession(sessionId: string, provider: string): ContextCheckpoint {
    const file = this.pathFor(sessionId, provider)
    return {
      read: (nativeId) => {
        const record = this.read(file)
        return record?.nativeId === nativeId ? record.context : undefined
      },
      save: (nativeId, context) => this.save(file, { nativeId, context }),
    }
  }

  /** Can show the last report while browsing history without starting a CLI. */
  snapshotFor(sessionId: string, provider: string): CliContextSnapshot | undefined {
    const record = this.read(this.pathFor(sessionId, provider))
    return record === undefined ? undefined : record.context === undefined ? {} : { context: record.context }
  }

  private pathFor(sessionId: string, provider: string): string {
    return contextCheckpointPath(this.directory, sessionId, provider)
  }

  private read(file: string): RecordedContext | undefined {
    if (this.records.has(file)) return this.records.get(file)
    let record: RecordedContext | undefined
    try {
      record = recordedContext(readFileSync(file, 'utf8'))
    } catch (error: unknown) {
      if (!(typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT')) {
        this.warn(`ccgui: could not read saved CLI context: ${String(error)}`)
      }
    }
    this.records = new Map([...this.records, [file, record]])
    return record
  }

  private save(file: string, next: RecordedContext): void {
    const previous = this.read(file)
    const { context } = next
    if (previous === undefined && context === undefined) return
    if (
      previous?.nativeId === next.nativeId &&
      previous.context?.used === context?.used &&
      previous.context?.size === context?.size
    )
      return
    this.records = new Map([...this.records, [file, next]])
    const temporary = `${file}.${randomUUID()}.tmp`
    try {
      mkdirSync(this.directory, { recursive: true })
      writeFileSync(temporary, JSON.stringify({ version: VERSION, ...next }), 'utf8')
      renameSync(temporary, file)
    } catch (error: unknown) {
      this.warn(`ccgui: could not save CLI context: ${String(error)}`)
    } finally {
      try {
        rmSync(temporary, { force: true })
      } catch (error: unknown) {
        this.warn(`ccgui: could not remove a temporary context snapshot: ${String(error)}`)
      }
    }
  }
}
