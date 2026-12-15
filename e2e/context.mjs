import { openHarness } from './lib.mjs'

const { page, newCliSession, send, openSession, scenario, finish } = await openHarness()

await scenario('CLI context: use the ACP window and reopen the saved session', async () => {
  await newCliSession('Fake CLI')
  await send('REPORT CONTEXT')
  const dock = page.locator('[data-composer-dock]')
  const button = dock.getByRole('button', { name: 'CLI 上下文 59%' })
  await button.click()
  const panel = page.getByRole('dialog', { name: 'CLI 上下文' })
  if (!(await panel.getByText('~75.5K / 128K').isVisible())) throw new Error('Wrong reported context window')
  await page.keyboard.press('Escape')
  await newCliSession('Fake CLI')
  await openSession('REPORT CONTEXT')
  if (!(await button.isVisible())) await button.waitFor({ state: 'visible' })
})

await finish()
