/**
 * Failures this plugin raises for a CLI route. DSH 0.3.0 narrowed `LlmError`'s
 * constructor to the built-in LLM taxonomy, so a plugin-owned code goes through
 * `fromFailure`, which keeps the same message, code, and cause.
 * @module dsh-ccgui/cli-errors
 */

import { LlmError } from '@deepseek-ai/dsh-llm'

/** Failure codes this plugin raises for a CLI route. */
export type CliFailureCode =
  | 'CLI_START_FAILED'
  | 'CLI_PROMPT_FAILED'
  | 'CLI_MODE_FAILED'
  | 'CLI_MODEL_FAILED'
  | 'CLI_EFFORT_FAILED'
  | 'CLI_WRONG_PRESET'

/**
 * Build a CLI failure.
 * @param message - human-readable failure summary, shown to the user.
 * @param code - the plugin's own failure code.
 * @param options - optional cause, retained on the failure for diagnostics.
 * @returns the error to throw.
 */
export function cliError(message: string, code: CliFailureCode, options?: ErrorOptions): LlmError {
  return LlmError.fromFailure({ message, code }, options)
}
