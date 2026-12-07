import { createServer } from 'node:http'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { once } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { CLI_TIMING_PATH } from '../src/constants.ts'
import { registerTimingRoute } from '../src/timing-route.ts'

describe('CLI timing route', () => {
  it('authenticates requests and returns only the selected session’s usage without caching', async () => {
    const snapshot = { output: 10, decodeMs: 1000, ttftMs: 40, modelMs: 1040, samples: 1 }
    const read = vi.fn(async (sessionId: string, provider: string) =>
      sessionId === 'session-1' && provider === 'cli-opencode' ? snapshot : undefined,
    )
    const server = createServer()
    const dispose = registerTimingRoute(
      {
        register: ({ handler }) => {
          const handle = (req: IncomingMessage, res: ServerResponse): void => {
            void handler(req, res)
          }
          server.on('request', handle)
          return () => {
            server.off('request', handle)
          }
        },
      },
      { requestRejection: (req) => (req.headers['x-test-auth'] === 'ok' ? undefined : 401) },
      read,
    )
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    try {
      const address = server.address()
      if (address === null || typeof address === 'string') throw new Error('No test server address')
      const url = `http://127.0.0.1:${address.port}${CLI_TIMING_PATH}`
      const headers = { 'x-test-auth': 'ok' }
      const query = '?sessionId=session-1&provider=cli-opencode'
      expect((await fetch(url + query)).status).toBe(401)
      expect((await fetch(url + query, { method: 'POST', headers })).status).toBe(405)
      expect((await fetch(`${url}/extra${query}`, { headers })).status).toBe(404)
      expect((await fetch(`${url}?sessionId=session-1`, { headers })).status).toBe(400)
      expect(read).not.toHaveBeenCalled()

      const reply = await fetch(url + query, { headers })
      expect(reply.headers.get('cache-control')).toBe('no-store')
      expect(await reply.json()).toEqual(snapshot)
      expect(read).toHaveBeenCalledWith('session-1', 'cli-opencode')
      const other = await fetch(`${url}?sessionId=session-2&provider=cli-opencode`, { headers })
      expect(await other.json()).toBeNull()
    } finally {
      dispose()
      server.closeAllConnections()
      await new Promise<void>((resolve) => server.close(() => resolve()))
    }
  })
})
