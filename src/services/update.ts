import {
  check,
  type CheckOptions,
  type Update,
} from '@tauri-apps/plugin-updater'

import getSystem from '@/utils/get-system'

const ABSCLASH_RELEASES =
  'https://github.com/Johnson-Tang2019/AbsClash/releases'
const UPSTREAM_RELEASES =
  'https://github.com/clash-verge-rev/clash-verge-rev/releases'

export const getUpdateReleaseUrl = (version: string) =>
  `${getSystem() === 'windows' ? ABSCLASH_RELEASES : UPSTREAM_RELEASES}/tag/v${encodeURIComponent(version)}`

// The plugin's version comparator is overridden in src-tauri/src/lib.rs, so an update
// returned by `check` is already installable and needs no extra filtering here.
export const checkForUpdate = async (
  options?: CheckOptions,
): Promise<Update | null> => {
  return check(options ?? {})
}
