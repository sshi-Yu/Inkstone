/** Windows preview identity shared by the installer, launcher and Electron main process. */
import { join } from 'node:path'
import { homedir } from 'node:os'

/** Windows shortcut and taskbar group for the independent preview. */
export const INKSTONE_PREVIEW_ID = 'Inkstone.Preview'

/** Stable Windows installation and executable name, independent of interface language. */
export const INKSTONE_PREVIEW_PRODUCT = 'Inkstone Preview'

/**
 * Keep preview sessions and Chromium state outside the checkout's migration paths.
 * @param userHome - Current Windows user's home directory.
 * @returns The same profile for the unpackaged and installed preview.
 */
export function inkstonePreviewState(userHome: string = homedir()) {
  const root = join(userHome, '.inkstone', 'preview')
  return { home: join(root, 'home'), userData: join(root, 'electron-user-data') }
}
