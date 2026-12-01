import { useLocalStorage } from 'foxact/use-local-storage'

export type PageMotion = 'fade' | 'slide'

export const usePageMotion = () =>
  useLocalStorage<PageMotion>('absclash-page-motion', 'fade')

export const reducedMotionQuery = '(prefers-reduced-motion: reduce)'

export const prefersReducedMotion = () =>
  window.matchMedia(reducedMotionQuery).matches

export const getAnimatedScrollBehavior = (): ScrollBehavior =>
  prefersReducedMotion() ? 'auto' : 'smooth'
