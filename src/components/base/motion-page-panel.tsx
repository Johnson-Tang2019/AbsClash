import { Box } from '@mui/material'
import { type PointerEvent, type ReactNode, useRef } from 'react'

import { type PageMotion, prefersReducedMotion } from '@/utils/motion'

export function MotionPagePanel({
  id,
  labelledBy,
  direction,
  onStep,
  motion = 'slide',
  children,
}: {
  id: string
  labelledBy: string
  direction: number
  onStep: (step: number) => boolean
  motion?: PageMotion
  children: ReactNode
}) {
  const startRef = useRef<{ x: number; y: number; pointer: number } | null>(
    null,
  )
  const settle = (event: PointerEvent<HTMLDivElement>, canceled: boolean) => {
    const origin = startRef.current
    if (origin?.pointer !== event.pointerId) return
    startRef.current = null
    const element = event.currentTarget
    const delta = event.clientX - origin.x
    const rtl = getComputedStyle(element).direction === 'rtl'
    const swiped =
      !canceled &&
      Math.abs(delta) >= 46 &&
      Math.abs(delta) > Math.abs(event.clientY - origin.y) * 1.35 &&
      onStep((delta < 0 ? 1 : -1) * (rtl ? -1 : 1))
    const offset = element.style.translate
    element.style.removeProperty('translate')
    if (!swiped && offset && !prefersReducedMotion()) {
      element.animate([{ translate: offset }, { translate: '0' }], {
        duration: 165,
        easing: 'ease-out',
      })
    }
  }

  return (
    <Box
      id={id}
      role="tabpanel"
      aria-labelledby={labelledBy}
      className="motion-page-panel"
      data-motion={motion}
      data-direction={direction < 0 ? 'back' : 'forward'}
      tabIndex={0}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return
        if (
          event.target instanceof Element &&
          event.target.closest('button, a, input, select, textarea')
        )
          return
        startRef.current = {
          x: event.clientX,
          y: event.clientY,
          pointer: event.pointerId,
        }
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerMove={(event) => {
        const origin = startRef.current
        if (origin?.pointer !== event.pointerId || prefersReducedMotion())
          return
        const delta = event.clientX - origin.x
        if (
          Math.abs(delta) > 7 &&
          Math.abs(delta) > Math.abs(event.clientY - origin.y)
        ) {
          event.currentTarget.style.translate =
            Math.max(-45, Math.min(45, delta / 3)) + 'px'
        }
      }}
      onPointerUp={(event) => settle(event, false)}
      onPointerCancel={(event) => settle(event, true)}
      onLostPointerCapture={(event) => settle(event, true)}
    >
      {children}
    </Box>
  )
}
