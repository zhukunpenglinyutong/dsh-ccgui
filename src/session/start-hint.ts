/**
 * What to tell the user after a CLI fails to start. The default asks them to
 * install and log in, but an adapter pulled by `npx` can fail because npm left
 * its cache half-installed (a skipped optional dependency, an interrupted
 * download). Reinstalling globally does not help there: npx keeps reusing the
 * broken cache until that directory is deleted.
 * @module dsh-ccgui/session/start-hint
 */

import { fileURLToPath } from 'node:url'

const INSTALL_HINT = '请确认它已安装并完成登录。'
const REINSTALL_HINT = '它的安装不完整，请按上面的提示重新安装。'

/**
 * Errors that mean files are missing from the install, not that the CLI itself refused.
 * `Could not read package.json` is npm's own: npx found an entry whose install never finished
 * and does not install again until that directory is gone.
 */
const INCOMPLETE_INSTALL =
  /Missing optional dependency|Cannot find module|ERR_MODULE_NOT_FOUND|Could not read package\.json/

/** Match the manifest npm tried to open, rather than another path in a stack trace. */
const NPX_ROOT_MANIFEST =
  /(?:npm (?:error|ERR!) path |ENOENT: no such file or directory, open ['"])[^\r\n]*?[\\/]_npx[\\/]([a-f0-9]{16})[\\/]package\.json(?=['"\r\n]|$)/i

/**
 * @param message - the probe's exit reason, including npm's stderr tail.
 * @returns a recovery hint naming only the cache entry, safe to include in the model catalog.
 */
function npxManifestHint(message: string): string | undefined {
  if (!/\bENOENT\b/.test(message)) return undefined
  const entry = NPX_ROOT_MANIFEST.exec(message)?.[1]
  if (entry === undefined) return undefined
  return `npx 缓存缺少 package.json。退出 DSH，在 npm config get cache 显示的目录中移走 _npx/${entry}，再打开 DSH 重新选择此 CLI。`
}

/**
 * A CLI that answered the protocol but refused a session because nobody is signed in,
 * and a command that never started because it is not installed. Both are actionable;
 * neither is a corrupt model list, which is what the generic hint says.
 */
const AUTH_REQUIRED = /authentication required|not authenticated|unauthorized|\b401\b/i
const MISSING_EXECUTABLE = /(?:spawn\s+[^\s]+\s+ENOENT|\bcommand not found\b|posix_spawn)/i

/**
 * The recovery hint for a model-list probe that failed.
 * @param message - the probe's failure text, including the CLI's stderr tail.
 * @returns the specific hint, or `undefined` when only the generic one fits.
 */
export function modelListHint(message: string): string | undefined {
  const manifestHint = npxManifestHint(message)
  if (manifestHint !== undefined) return manifestHint
  if (AUTH_REQUIRED.test(message))
    return 'CLI 需要先登录：在终端运行它完成登录或配置 API Key，然后在新会话中重新选择此 CLI。'
  if (MISSING_EXECUTABLE.test(message))
    return '找不到这个 CLI：请先安装并确认它在 PATH 中，然后在新会话中重新选择此 CLI。'
  return undefined
}

/**
 * An npx cache entry, `<npm cache>/_npx/<hash>`, as a path or a `file://` URL. A Windows
 * path is taken from its drive letter so that `Program Files` keeps its space.
 */
const NPX_ENTRY = /(?:[A-Za-z]:[\\/](?:[^\\/\n'"()]+[\\/])*?|[^\s'"()]*[\\/])_npx[\\/][0-9a-f]+/

function npxEntry(message: string): string | undefined {
  const found = NPX_ENTRY.exec(message)?.[0]
  if (found === undefined) return undefined
  return found.startsWith('file:') ? fileURLToPath(found) : found
}

/**
 * @param message - the startup error's text.
 * @returns the sentence to append to the startup failure.
 */
export function startHint(message: string): string {
  if (!INCOMPLETE_INSTALL.test(message)) return INSTALL_HINT
  const entry = npxEntry(message)
  if (entry === undefined) return REINSTALL_HINT
  return `npx 缓存里的安装不完整，请删除 ${entry} 后重试，下次启动会重新下载。`
}
