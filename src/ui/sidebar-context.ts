import * as React from "react"

// The state of the Sidebar, which SidebarProvider holds and useSidebar reads.
// It is in a file of its own because sidebar.tsx exports components only.
export type SidebarContextProps = {
  state: "expanded" | "collapsed"
  open: boolean
  setOpen: (open: boolean) => void
  // The narrow layout shows the sidebar as a sheet, with a state of its own.
  openMobile: boolean
  setOpenMobile: (open: boolean) => void
  isMobile: boolean
  toggleSidebar: () => void
}

export const SidebarContext = React.createContext<SidebarContextProps | null>(null)

export function useSidebar() {
  const context = React.useContext(SidebarContext)
  if (!context) {
    throw new Error("useSidebar must be used within a SidebarProvider.")
  }

  return context
}
