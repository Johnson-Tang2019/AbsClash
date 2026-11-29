import { expect, it } from 'vitest'

import { parseIpReputation } from './ip-reputation'

it('keeps absent classification and reputation fields unknown', () => {
  const result = parseIpReputation('192.0.2.10', { ip: '192.0.2.10' })
  expect(result.networkType).toBe('unknown')
  expect([result.isVpn, result.isProxy, result.isTor, result.riskScore]).toEqual([
    null,
    null,
    null,
    null,
  ])
})

it('does not infer residential service from negative hosting and mobile flags', () => {
  const result = parseIpReputation('192.0.2.10', {
    ip: '192.0.2.10',
    risk: {
      is_datacenter: false,
      is_mobile: false,
      is_tor: false,
      risk_score: 0,
    },
  })
  expect(result.networkType).toBe('unclassified')
  expect(result.riskScore).toBe(0)
  expect(result.isProxy).toBeNull()
})

it('refuses a different exit but accepts equivalent IPv6 spellings', () => {
  expect(() =>
    parseIpReputation('192.0.2.10', { ip: '192.0.2.11' }),
  ).toThrow('different IP')
  expect(
    parseIpReputation('2001:db8::1', {
      ip: '2001:0db8:0000:0000:0000:0000:0000:0001',
    }).ip,
  ).toBe('2001:db8::1')
})
