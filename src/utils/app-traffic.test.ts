import { describe, expect, it } from 'vitest'

import type { AppTrafficRow_Serialize as AppTrafficRow } from '@/services/bindings'

import { aggregateAppTraffic, appTrafficCsv } from './app-traffic'

const row = (patch: Partial<AppTrafficRow>): AppTrafficRow => ({
  appId: 'path:c:\\browser\\browser.exe',
  name: 'browser.exe',
  path: 'C:\\Browser\\browser.exe',
  route: 'proxy',
  upload: 10,
  download: 90,
  activeConnections: 1,
  uploadRate: 1,
  downloadRate: 9,
  lastSeenAt: 1_700_000_000_000,
  ...patch,
})

describe('application traffic presentation', () => {
  it('keeps direct traffic out of proxy usage and distinguishes same-name executables', () => {
    const rows = [
      row({}),
      row({ route: 'direct', upload: 20 }),
      row({
        appId: 'path:d:\\browser\\browser.exe',
        path: 'D:\\Browser\\browser.exe',
      }),
    ]
    const proxy = aggregateAppTraffic(rows, 'proxy')
    expect(proxy).toHaveLength(2)
    expect(proxy.reduce((sum, app) => sum + app.upload, 0)).toBe(20)
    const all = aggregateAppTraffic(rows, 'all')
    expect(all).toHaveLength(2)
    expect(all[0].upload).toBe(30)
    expect(all[0].activeConnections).toBe(2)
    expect(rows[0].upload).toBe(10)
  })

  it('exports executable names as text instead of spreadsheet formulas', () => {
    const csv = appTrafficCsv(
      aggregateAppTraffic([row({ name: '=2+2,"app"' })], 'proxy'),
      'proxy',
      7,
    )
    expect(csv).toContain('"\'=2+2,""app"""')
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain('"10","90","100"')
  })
})
