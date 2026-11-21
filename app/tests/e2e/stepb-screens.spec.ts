// Screenshots for the Step B report (docs/screenshots/step-b/). Only runs with SCREENSHOTS=1.
import { test, type Browser } from '@playwright/test'
import { login } from './helpers'
import { buildStepBData } from './stepb-data'

test.skip(!process.env.SCREENSHOTS, 'set SCREENSHOTS=1 to take the Step B screenshots')
const OUT = 'docs/screenshots/step-b'

async function shots(browser: Browser, u: { email: string; password: string }, who: string, paths: [string, string][]) {
  for (const [w, h, tag] of [[1280, 900, 'desktop'], [375, 812, 'phone']] as const) {
    const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage()
    await login(page, u)
    for (const [path, name] of paths) {
      await page.goto(path)
      await page.waitForTimeout(900)
      await page.screenshot({ path: `${OUT}/${name}-${who}-${tag}.png`, fullPage: true })
    }
  }
}

test('Step B screenshots', async ({ browser }) => {
  test.setTimeout(300_000)
  const { client, contractor, first, second } = await buildStepBData()
  await shots(browser, client, 'client', [
    ['/dashboard', 'dashboard'], ['/goodtrade', 'goodtrade'], ['/history', 'history'], ['/disputes', 'disputes'],
    [`/contracts/${second}?tab=overview`, 'contract-overview'], [`/contracts/${second}?tab=escrow`, 'contract-escrow'],
    [`/contracts/${second}?tab=disputes`, 'contract-disputes'], [`/contracts/${first}?tab=completion`, 'contract-completion'],
  ])
  await shots(browser, contractor, 'contractor', [['/dashboard', 'dashboard']])
})
