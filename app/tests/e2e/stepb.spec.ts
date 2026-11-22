// Step B: dashboard tiles (contribution 50/50 and turnover), the GoodTrade hub, shortened Workspaces and
// Contracts lists, History with a filter, the disputes overview, and the contract tabs (?tab=).
import { expect, test, type Browser } from '@playwright/test'
import { login } from './helpers'
import { buildStepBData } from './stepb-data'

async function pageFor(browser: Browser, u: { email: string; password: string }, viewport?: { width: number; height: number }) {
  const page = await (await browser.newContext(viewport ? { viewport } : {})).newPage()
  await login(page, u)
  return page
}

test('dashboard, hub, lists, history, disputes and contract tabs', async ({ browser }) => {
  const { client, contractor, first, second, fee, e } = await buildStepBData()
  const euro = (minor: number) => new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'EUR' }).format(minor / 100)
  const half = euro(Math.floor(fee / 2))
  const clientHalf = euro(fee - Math.floor(fee / 2))

  // Dashboard, contractor: contribution is the equal share, turnover the contract value; money tiles
  const kp = await pageFor(browser, contractor)
  await expect(kp.getByTestId('kpi-contribution')).toContainText(half)
  await expect(kp.getByTestId('kpi-turnover')).toContainText(euro(Number(e.value)))
  await expect(kp.getByTestId('kpi-contracts')).toContainText('1')
  await expect(kp.getByTestId('contractor-money')).toBeVisible()
  await expect(kp.getByTestId('money-paid')).not.toHaveText(euro(0))
  await expect(kp.getByTestId('status-card')).toBeVisible()
  await expect(kp.getByTestId('bank-card')).toContainText(/safety/i)
  expect(await kp.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await kp.evaluate(() => window.innerWidth))

  // Dashboard, client: sees what they deposited, never an escrow balance; the remainder cent goes to the client
  const cp = await pageFor(browser, client)
  await expect(cp.getByTestId('kpi-contribution')).toContainText(clientHalf)
  await expect(cp.getByTestId('client-money')).toContainText('Deposited into escrow')
  await expect(cp.getByTestId('contractor-money')).toHaveCount(0)
  await expect(cp.getByTestId('money-escrow')).toHaveCount(0)
  await expect(cp.getByTestId('jobs-card')).toBeVisible()
  await expect(cp.getByTestId('jobs-responses')).toHaveText('2')
  await cp.getByTestId('info-contribution').click()
  await expect(cp.getByTestId('help-dialog')).toContainText('Your contribution to the Community Bank')
  await cp.getByTestId('help-close').click()

  // GoodTrade hub: sidebar entries, the running contract only, the escrow chart, links with the case count
  await cp.getByTestId('nav-goodtrade').click()
  await expect(cp).toHaveURL(/\/goodtrade$/)
  for (const n of ['workspaces', 'contracts', 'disputes', 'history']) await expect(cp.getByTestId(`nav-${n}`)).toBeVisible()
  await expect(cp.getByTestId('hub-contracts')).toContainText('funded')
  await expect(cp.getByTestId('hub-escrow')).toContainText('SIMULATED')
  await expect(cp.getByTestId('hub-escrow')).toContainText('not part of this chart')
  await expect(cp.getByTestId('hub-links')).toContainText('1 open case')

  // Contracts: running only, with a History link; the closed contract is in History
  await cp.getByTestId('nav-contracts').click()
  await expect(cp.locator('table tbody tr')).toHaveCount(1)
  await expect(cp.locator('table')).toContainText('active')
  await cp.getByTestId('history-link').click()
  await expect(cp).toHaveURL(/\/history$/)
  await expect(cp.getByTestId('history-row').filter({ hasText: 'closed' }).first()).toBeVisible()
  await cp.getByTestId('filter-type').selectOption('dispute')
  await expect(cp.getByTestId('history-row')).toHaveCount(0) // the dispute is still open
  await cp.getByTestId('filter-type').selectOption('contract')
  await cp.getByTestId('filter-role').selectOption('contractor')
  await expect(cp.getByText('Nothing matches these filters.')).toBeVisible()
  await cp.getByTestId('filter-role').selectOption('client')
  await cp.getByTestId('filter-q').fill('Escrow test')
  await expect(cp.getByTestId('history-row')).toHaveCount(1)

  // Disputes overview: the open case, with the contract and the amount; the row opens the case page
  await cp.getByTestId('nav-disputes').click()
  await expect(cp.getByTestId('dispute-row')).toHaveCount(1)
  await expect(cp.getByTestId('dispute-row')).toContainText('objection')
  await expect(cp.getByTestId('dispute-row')).toContainText('€2,800.00')
  await cp.getByTestId('dispute-row').getByRole('link').first().click()
  await expect(cp).toHaveURL(/\/disputes\/[0-9a-f-]+$/)

  // Contract tabs: default Escrow & milestones while active; the tab is in the address; counters on open items
  await cp.goto(`/contracts/${second}`)
  await expect(cp.getByTestId('tab-escrow')).toHaveClass(/active/)
  await expect(cp.getByTestId('tab-count-disputes')).toHaveText('1')
  await cp.getByTestId('tab-disputes').click()
  await expect(cp).toHaveURL(/tab=disputes/)
  await expect(cp.getByTestId('dispute-link')).toBeVisible()
  await cp.goto(`/contracts/${second}?tab=records`)
  await expect(cp.getByTestId('tab-records')).toHaveClass(/active/)
  await expect(cp.getByText('Audit trail')).toBeVisible()
  await cp.goto(`/contracts/${first}`)
  await expect(cp.getByTestId('tab-overview')).toHaveClass(/active/) // closed: Overview by default
  await expect(cp.getByTestId('overview-estimate')).toBeVisible()
  await expect(cp.getByTestId('overview-scope')).toBeVisible()
  await cp.goto(`/contracts/${first}?tab=completion`)
  await expect(cp.getByTestId('evaluation')).toBeVisible()

  // Phone width: the dashboard and the hub do not scroll sideways
  const ph = await pageFor(browser, client, { width: 375, height: 812 })
  for (const path of ['/dashboard', '/goodtrade', '/history', '/disputes', `/contracts/${second}`]) {
    await ph.goto(path)
    await expect(ph.getByTestId('page-heading')).toBeVisible()
    await ph.waitForTimeout(600)
    expect(await ph.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  }
})
