import { describe, expect, it } from 'vitest'
import { rankByName } from '../../src/client/search.ts'

const rows = [{ name: 'DeepSeek Flash' }, { name: 'Kimi K2' }, { name: 'deepseek-vl' }, { name: 'Claude Code' }]

describe('model menu search', () => {
  it('keeps the menu order for a blank query', () => {
    expect(rankByName(rows, '')).toBe(rows)
    expect(rankByName(rows, '   ')).toBe(rows)
  })

  it('matches characters in order, ignoring case', () => {
    expect(rankByName(rows, 'DSF').map(({ name }) => name)).toEqual(['DeepSeek Flash'])
    expect(rankByName(rows, 'kimi').map(({ name }) => name)).toEqual(['Kimi K2'])
  })

  it('drops rows whose characters never appear in order', () => {
    expect(rankByName(rows, 'zzz')).toEqual([])
    // 'dsk' appears in both DeepSeek rows but not as an ordered subsequence of Kimi K2.
    expect(rankByName(rows, 'dsk').map(({ name }) => name)).toEqual(['DeepSeek Flash', 'deepseek-vl'])
  })

  it('ranks a match at a word start above one inside a word', () => {
    const candidates = [{ name: 'Encode' }, { name: 'Codex' }]
    expect(rankByName(candidates, 'co').map(({ name }) => name)).toEqual(['Codex', 'Encode'])
  })
})
