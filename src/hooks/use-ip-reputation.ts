import { useEffect, useMemo, useRef, useState } from 'react'

import {
  checkIpReputation,
  readCachedIpReputation,
} from '@/services/ip-reputation'
import type { IpReputation } from '@/utils/ip-reputation'

interface LookupState {
  ip: string
  phase: 'checking' | 'ready' | 'failed'
  value?: IpReputation
}

export function useIpReputation(ip: string | undefined) {
  const [lookup, setLookup] = useState<LookupState | null>(null)
  const controllerRef = useRef<AbortController | null>(null)
  const cached = useMemo(
    () => (ip ? readCachedIpReputation(ip) : undefined),
    [ip],
  )

  useEffect(
    () => () => {
      controllerRef.current?.abort()
      controllerRef.current = null
    },
    [],
  )

  const check = async () => {
    if (!ip) return
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    setLookup({ ip, phase: 'checking' })
    try {
      const value = await checkIpReputation(ip, controller.signal)
      if (controllerRef.current === controller && !controller.signal.aborted) {
        setLookup({ ip, phase: 'ready', value })
      }
    } catch {
      if (controllerRef.current === controller && !controller.signal.aborted) {
        setLookup({ ip, phase: 'failed' })
      }
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null
    }
  }

  const current = lookup?.ip === ip ? lookup : null
  return {
    reputation: current ? current.value : cached,
    isChecking: current?.phase === 'checking',
    failed: current?.phase === 'failed',
    check,
  }
}
