export interface IpReputation {
  ip: string
  networkType: 'hosting' | 'mobile' | 'unclassified' | 'unknown'
  isVpn: boolean | null
  isProxy: boolean | null
  isTor: boolean | null
  riskScore: number | null
  source: 'IPQuery'
  checkedAt: number
}

const objectValue = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}

const flagValue = (value: unknown) =>
  typeof value === 'boolean' ? value : null

const normalizedIp = (ip: string) =>
  new URL(`http://${ip.includes(':') ? `[${ip}]` : ip}`).hostname

export function parseIpReputation(
  ip: string,
  response: unknown,
  checkedAt = Date.now(),
): IpReputation {
  const data = objectValue(response)
  if (
    typeof data.ip !== 'string' ||
    normalizedIp(data.ip) !== normalizedIp(ip)
  ) {
    throw new Error('IPQuery returned an answer for a different IP address')
  }

  const risk = objectValue(data.risk)
  const isDatacenter = flagValue(risk.is_datacenter)
  const isMobile = flagValue(risk.is_mobile)
  const score = risk.risk_score

  return {
    ip,
    networkType: isDatacenter
      ? 'hosting'
      : isMobile
        ? 'mobile'
        : isDatacenter === false && isMobile === false
          ? 'unclassified'
          : 'unknown',
    isVpn: flagValue(risk.is_vpn),
    isProxy: flagValue(risk.is_proxy),
    isTor: flagValue(risk.is_tor),
    riskScore:
      typeof score === 'number' &&
      Number.isInteger(score) &&
      score >= 0 &&
      score <= 100
        ? score
        : null,
    source: 'IPQuery',
    checkedAt,
  }
}
