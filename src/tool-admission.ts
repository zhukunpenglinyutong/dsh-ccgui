/**
 * Keeps the mirror tool visible only to Agents whose model route is a CLI. DSH 0.3.0
 * removed step-time tool conditions, so visibility is re-derived whenever an Agent is
 * created or its model selection changes. An Agent whose route is not known yet keeps
 * the tool: a CLI must never lose it, while a known harness route hides it.
 * @module dsh-ccgui/tool-admission
 */

import type { Agent } from '@deepseek-ai/dsh-agent'
import type { AgentToolRegistry } from '@deepseek-ai/dsh-tools/pipeline'
import { CLI_TOOL_NAME } from './constants.ts'

/** What admission needs to know about the bridge's configured CLI routes. */
export interface CliRouteDirectory {
  /** Whether a provider route names one of the CLIs this bridge actually configured. */
  isCliRoute(provider: string): boolean
}

/**
 * Admit the mirror tool for exactly the routes it can serve. A `cli-` prefix alone is not
 * enough: a route the bridge has no CLI configured for can never have a session to mirror.
 * @param registry - the Agent-scoped registry the tool is registered in.
 * @param directory - the bridge's configured CLI routes.
 * @param agent - the Agent whose visibility changes.
 * @param provider - the route to judge; omitted reads the Agent's current selection.
 */
export function admitCliTool(
  registry: AgentToolRegistry,
  directory: CliRouteDirectory,
  agent: Agent,
  provider?: string,
): void {
  const route = provider ?? agent.model.current()?.provider
  registry.set(agent, route === undefined || directory.isCliRoute(route) ? [CLI_TOOL_NAME] : [])
}
