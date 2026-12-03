import { check } from '@tauri-apps/plugin-updater'
import { afterEach, expect, it, vi } from 'vitest'

import { checkForUpdate, getUpdateReleaseUrl } from './update'

vi.mock('@tauri-apps/plugin-updater', () => ({
  check: vi.fn(),
}))

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

it('checks the signed Windows release channel and links to its release', async () => {
  vi.stubGlobal('OS_PLATFORM', 'win32')
  vi.stubGlobal('navigator', { userAgent: 'Windows NT; Win64' })
  vi.mocked(check).mockResolvedValue(null)

  const options = { timeout: 15_000 }
  await expect(checkForUpdate(options)).resolves.toBeNull()
  expect(check).toHaveBeenCalledExactlyOnceWith(options)
  expect(getUpdateReleaseUrl('2.6.2')).toBe(
    'https://github.com/Johnson-Tang2019/AbsClash/releases/tag/v2.6.2',
  )
})
