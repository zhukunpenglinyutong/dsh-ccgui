/**
 * Serve client-measured speed for the selected harness session through its authenticated web connection.
 * @module dsh-ccgui/timing-route
 */

import type { IncomingMessage, ServerResponse } from 'node:http'
import { CLI_TIMING_PATH } from './constants.ts'
import type { CliDecodeStats } from './constants.ts'
import type { ModeConnection, ModeWebServer } from './mode-routes.ts'

type ReadTiming = (sessionId: string, provider: string) => Promise<CliDecodeStats | undefined>

function respond(res: ServerResponse, code: number, timing: CliDecodeStats | null): Promise<void> {
  const headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  res.writeHead(code, code === 405 ? { ...headers, allow: 'GET' } : headers)
  return new Promise((resolve) => res.end(JSON.stringify(timing), resolve))
}

export function registerTimingRoute(server: ModeWebServer, connection: ModeConnection, read: ReadTiming): () => void {
  const handler = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const rejected = connection.requestRejection(req)
    if (rejected !== undefined) return respond(res, rejected, null)
    if (req.method !== 'GET') return respond(res, 405, null)
    const [path, query] = (req.url ?? '').split('?', 2)
    if (path !== CLI_TIMING_PATH) return respond(res, 404, null)
    const params = new URLSearchParams(query)
    const sessionId = params.get('sessionId')
    const provider = params.get('provider')
    if (!sessionId || !provider) return respond(res, 400, null)
    let timing: CliDecodeStats | undefined
    try {
      timing = await read(sessionId, provider)
    } catch {
      // Metrics are optional; do not return internal storage details to the client.
      return respond(res, 500, null)
    }
    return respond(res, 200, timing ?? null)
  }
  return server.register({ kind: 'prefix', path: CLI_TIMING_PATH, handler })
}
