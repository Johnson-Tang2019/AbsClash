import { save } from '@tauri-apps/plugin-dialog'
import { writeTextFile } from '@tauri-apps/plugin-fs'

import { appTrafficCsv } from '@/utils/app-traffic'
import type { AppTrafficFilter, AppTrafficSummary } from '@/utils/app-traffic'

export async function exportAppTraffic(
  rows: readonly AppTrafficSummary[],
  route: AppTrafficFilter,
  days: number,
) {
  const path = await save({
    defaultPath: `app-traffic-${route}-${days}d.csv`,
    filters: [{ name: 'CSV', extensions: ['csv'] }],
  })
  if (!path) return
  await writeTextFile(path, appTrafficCsv(rows, route, days))
}
