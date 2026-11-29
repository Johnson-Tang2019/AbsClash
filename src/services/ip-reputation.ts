import { fetch } from '@tauri-apps/plugin-http'
import isIP from 'validator/es/lib/isIP'

import { parseIpReputation, type IpReputation } from '@/utils/ip-reputation'

import { resolveIpProxy } from './api'

const CACHE_KEY = 'clash-verge-ip-reputation-v1'
const CACHE_MAX_AGE = 3 * 24 * 60 * 60 * 1000
const CACHE_LIMIT = 32
const LOOKUP_TIMEOUT = 8000

const isCachedRecord = (value: unknown): value is IpReputation => {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<IpReputation>
  return (
    typeof item.ip === 'string' &&
    isIP(item.ip) &&
    item.source === 'IPQuery' &&
    typeof item.checkedAt === 'number' &&
    item.checkedAt <= Date.now() &&
    Date.now() - item.checkedAt < CACHE_MAX_AGE &&
    ['hosting', 'mobile', 'unclassified', 'unknown'].includes(
      item.networkType ?? '',
    ) &&
    [item.isVpn, item.isProxy, item.isTor].every(
      (flag) => flag === null || typeof flag === 'boolean',
    ) &&
    (item.riskScore === null ||
      (typeof item.riskScore === 'number' &&
        Number.isInteger(item.riskScore) &&
        item.riskScore >= 0 &&
        item.riskScore <= 100))
  )
}

const readCache = (): IpReputation[] => {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(CACHE_KEY) ?? '[]')
    return Array.isArray(data)
      ? data.filter(isCachedRecord).slice(0, CACHE_LIMIT)
      : []
  } catch {
    return []
  }
}

export const readCachedIpReputation = (ip: string) =>
  readCache().find((record) => record.ip === ip)

export async function checkIpReputation(
  ip: string,
  signal: AbortSignal,
): Promise<IpReputation> {
  if (!isIP(ip)) throw new Error('A valid outbound IP is required')
  if (signal.aborted) throw new Error('IP lookup was cancelled')

  const controller = new AbortController()
  const abort = () => controller.abort()
  signal.addEventListener('abort', abort, { once: true })
  const timer = setTimeout(abort, LOOKUP_TIMEOUT)

  try {
    const proxy = await resolveIpProxy()
    if (controller.signal.aborted) throw new Error('IP lookup timed out')
    const response = await fetch(
      `https://api.ipquery.io/${encodeURIComponent(ip)}?format=json`,
      {
        method: 'GET',
        proxy,
        signal: controller.signal,
        connectTimeout: LOOKUP_TIMEOUT,
      },
    )
    if (!response.ok) {
      throw new Error(`IPQuery returned HTTP ${response.status}`)
    }
    const result = parseIpReputation(ip, await response.json())
    if (controller.signal.aborted) throw new Error('IP lookup was cancelled')
    try {
      const records = readCache().filter((record) => record.ip !== ip)
      localStorage.setItem(
        CACHE_KEY,
        JSON.stringify([result, ...records].slice(0, CACHE_LIMIT)),
      )
    } catch (error) {
      console.warn('Could not cache the IPQuery result', error)
    }
    return result
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', abort)
  }
}
