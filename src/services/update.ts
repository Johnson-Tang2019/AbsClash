import {
  check,
  type CheckOptions,
  type Update,
} from '@tauri-apps/plugin-updater'

import getSystem from '@/utils/get-system'

// The plugin's version comparator is overridden in src-tauri/src/lib.rs, so an update
// returned by `check` is already installable and needs no extra filtering here.
export const checkForUpdate = async (
  options?: CheckOptions,
): Promise<Update | null> => {
  if (getSystem() === 'windows') return null
  return check(options ?? {})
}
