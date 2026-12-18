import { createServer } from 'node:http'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { once } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { CONTEXT_ROUTE_PATH } from '../src/constants.ts'
import { registerContextRoute } from '../src/context-route.ts'
import type { ModeWebServer } from '../src/mode-routes.ts'

describe('CLI usage route', () => {
  it('registers with required auth and returns only the selected session’s usage without caching', async () => {
    const snapshot = { context: { used: 238, size: 128_000 } }
    const read = vi.fn((sessionId: string, provider: string) =>
      sessionId === 'session-1' && provider === 'cli-opencode' ? snapshot : undefined,
    )
    const server = createServer()
    let registered: Parameters<ModeWebServer['register']>[0] | undefined
    const dispose = registerContextRoute(
      {
        register: (route) => {
          registered = route
          const handle = (req: IncomingMessage, res: ServerResponse): void => {
            // The host admits the request before the handler runs: `required` refuses
            // anyone who is not the signed-in browser. This stand-in does the same.
            if (req.headers['x-test-auth'] !== 'ok') {
              res.writeHead(401)
              res.end()
              return
            }
            void route.handler(req, res)
          }
          server.on('request', handle)
          return () => {
            server.off('request', handle)
          }
        },
      },
      read,
    )
    expect(registered).toMatchObject({ kind: 'prefix', path: CONTEXT_ROUTE_PATH, auth: 'required' })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    try {
      const address = server.address()
      if (address === null || typeof address === 'string') throw new Error('No test server address')
      const url = `http://127.0.0.1:${address.port}${CONTEXT_ROUTE_PATH}`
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
