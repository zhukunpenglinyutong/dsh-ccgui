/**
 * Read the CLI context for one conversation through the host's authenticated web server.
 * @module dsh-ccgui/context-route
 */

import type { IncomingMessage, ServerResponse } from 'node:http'
import { CONTEXT_ROUTE_PATH } from './constants.ts'
import type { CliContextSnapshot } from './constants.ts'
import type { ModeConnection, ModeWebServer } from './mode-routes.ts'

type ReadContext = (
  sessionId: string,
  provider: string,
) => CliContextSnapshot | undefined | Promise<CliContextSnapshot | undefined>

function respond(res: ServerResponse, status: number, snapshot: CliContextSnapshot | null): Promise<void> {
  const headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  res.writeHead(status, status === 405 ? { ...headers, allow: 'GET' } : headers)
  return new Promise((resolve) => res.end(JSON.stringify(snapshot), resolve))
}

/** The read endpoint never creates a session or queries a model provider. */
export function registerContextRoute(server: ModeWebServer, connection: ModeConnection, read: ReadContext): () => void {
  const handler = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const rejection = connection.requestRejection(req)
    if (rejection !== undefined) return respond(res, rejection, null)
    if (req.method !== 'GET') return respond(res, 405, null)
    const [path, query] = (req.url ?? '').split('?', 2)
    if (path !== CONTEXT_ROUTE_PATH) return respond(res, 404, null)
    const params = new URLSearchParams(query)
    const sessionId = params.get('sessionId')
    const provider = params.get('provider')
    if (!sessionId || !provider) return respond(res, 400, null)
    return respond(res, 200, (await read(sessionId, provider)) ?? null)
  }
  return server.register({ kind: 'prefix', path: CONTEXT_ROUTE_PATH, handler })
}
