import { mkdtempSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { readOpenCodeTiming } from '../../src/session/opencode-timing.ts'

describe('OpenCode client timing', () => {
  it('uses matching assistant streams and excludes the tool completing afterward', async () => {
    const home = mkdtempSync(join(tmpdir(), 'ccgui-timing-'))
    mkdirSync(join(home, 'opencode'))
    const db = new DatabaseSync(join(home, 'opencode', 'opencode.db'))
    try {
      db.exec('create table session_message (session_id text, type text, data text)')
      const time = { created: 100, firstToken: 140, streamed: 1140, completed: 10140 }
      const data = JSON.stringify({ tokens: { output: 7, reasoning: 3 }, time })
      const put = db.prepare('insert into session_message values (?, ?, ?)')
      put.run('native', 'assistant', data)
      put.run('native', 'assistant', JSON.stringify({ time }))
      put.run('native', 'user', data)
      put.run('other', 'assistant', JSON.stringify({ tokens: { output: 99, reasoning: 0 }, time }))
    } finally {
      db.close()
    }

    await expect(readOpenCodeTiming(home, 'native')).resolves.toEqual({
      output: 10,
      decodeMs: 1000,
      modelMs: 1040,
      ttftMs: 40,
      samples: 1,
    })
    await expect(readOpenCodeTiming(home, 'missing')).resolves.toBeUndefined()
  })
})
