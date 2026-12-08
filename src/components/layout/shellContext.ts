import { createContext, useContext } from 'react'

/** Ações do shell compartilhadas por header, rail, sidebar, drawer e bottom nav. */
export interface ShellApi {
  openDrawer: () => void
  drawerOpen: boolean
  openSwitchAccount: () => void
  logout: () => void
  sidebarCollapsed: boolean
  toggleSidebar: () => void
}

const noop = () => {}

export const ShellContext = createContext<ShellApi>({
  openDrawer: noop,
  drawerOpen: false,
  openSwitchAccount: noop,
  logout: noop,
  sidebarCollapsed: false,
  toggleSidebar: noop,
})

export const useShell = () => useContext(ShellContext)
