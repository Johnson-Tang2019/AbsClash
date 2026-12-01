import { createContextState } from 'foxact/create-context-state'

const [ThemeModeProvider, useThemeMode, useSetThemeMode] = createContextState<
  'light' | 'dark'
>()

type UpdateTransfer = {
  phase: 'downloading' | 'installing'
  downloaded: number
  total: number
}

const [UpdateStateProvider, useUpdateState, useSetUpdateState] =
  createContextState<UpdateTransfer | null>(null)

export {
  ThemeModeProvider,
  useThemeMode,
  useSetThemeMode,
  UpdateStateProvider,
  useUpdateState,
  useSetUpdateState,
}
