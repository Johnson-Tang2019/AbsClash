import type { AppTrafficRow_Serialize as AppTrafficRow } from '@/services/bindings'

export type AppTrafficFilter = 'proxy' | 'direct' | 'all'

export interface AppTrafficSummary {
  appId: string
  name: string
  path: string | null
  upload: number
  download: number
  activeConnections: number
  uploadRate: number
  downloadRate: number
  lastSeenAt: number
}

export const formatAppBytes = (value: number) => {
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB']
  const bytes = Math.max(0, Number.isFinite(value) ? value : 0)
  const index =
    bytes < 1
      ? 0
      : Math.min(Math.floor(Math.log2(bytes) / 10), units.length - 1)
  const amount = bytes / 1024 ** index
  return `${amount.toLocaleString(undefined, { maximumFractionDigits: index === 0 ? 0 : 2 })} ${units[index]}`
}

export const aggregateAppTraffic = (
  rows: readonly AppTrafficRow[],
  route: AppTrafficFilter,
): AppTrafficSummary[] => {
  const apps = new Map<string, AppTrafficSummary>()
  for (const row of rows) {
    if (route !== 'all' && row.route !== route) continue
    const current = apps.get(row.appId)
    if (current) {
      current.upload += row.upload
      current.download += row.download
      current.activeConnections += row.activeConnections
      current.uploadRate += row.uploadRate
      current.downloadRate += row.downloadRate
      current.lastSeenAt = Math.max(current.lastSeenAt, row.lastSeenAt)
    } else {
      apps.set(row.appId, { ...row })
    }
  }
  return [...apps.values()].sort(
    (a, b) => b.upload + b.download - a.upload - a.download,
  )
}

const csvCell = (value: string | number) => {
  let text = String(value)
  // Executable names and paths are untrusted spreadsheet input.
  if (typeof value === 'string' && /^[\s]*[=+@-]/.test(text)) text = `'${text}`
  return `"${text.replaceAll('"', '""')}"`
}

export const appTrafficCsv = (
  rows: readonly AppTrafficSummary[],
  route: AppTrafficFilter,
  days: number,
) => {
  const header = [
    'Application',
    'Executable path',
    'Route filter',
    'Calendar days',
    'Upload bytes',
    'Download bytes',
    'Total bytes',
    'Active connections',
    'Upload bytes/s',
    'Download bytes/s',
    'Last observed (ISO)',
  ]
  return (
    '\uFEFF' +
    [
      header,
      ...rows.map((row) => [
        row.name,
        row.path ?? '',
        route,
        days,
        row.upload,
        row.download,
        row.upload + row.download,
        row.activeConnections,
        row.uploadRate,
        row.downloadRate,
        new Date(row.lastSeenAt).toISOString(),
      ]),
    ]
      .map((record) => record.map(csvCell).join(','))
      .join('\r\n')
  )
}
