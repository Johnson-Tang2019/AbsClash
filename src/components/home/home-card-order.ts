export const HOME_CARDS = {
  ip: 'ip',
  status: 'liveStatus',
  network: 'network',
  mode: 'proxyMode',
  profile: 'profile',
  proxy: 'currentProxy',
  traffic: 'traffic',
  test: 'tests',
  clashinfo: 'clashInfo',
  systeminfo: 'systemInfo',
} as const

type CardId = keyof typeof HOME_CARDS
export const DEFAULT_CARD_ORDER = Object.keys(HOME_CARDS) as CardId[]
export type HomeCardsSettings = Record<CardId, boolean> & { order?: CardId[] }

export const getHomeCardOrder = (saved: unknown): CardId[] => {
  const order = Array.isArray(saved) ? saved : []
  return [...new Set([...order, ...DEFAULT_CARD_ORDER])].filter(
    (key): key is CardId =>
      typeof key === 'string' && Object.hasOwn(HOME_CARDS, key),
  )
}
