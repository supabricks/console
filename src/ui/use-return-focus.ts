import * as React from "react"

// For a Dialog or a Sheet that is opened by state and not by its trigger.
//
// Radix returns focus to the trigger when one closes. Without a trigger it
// leaves focus on the page's body, so the next Tab starts from the top of
// the page. These two handlers, given to the content, keep the element that
// had focus when it opened and give focus back to it:
//
//   const returnFocus = useReturnFocus()
//   <DialogContent {...returnFocus}>
export function useReturnFocus() {
  const opener = React.useRef<Element | null>(null)
  return React.useMemo(
    () => ({
      onOpenAutoFocus: () => {
        opener.current = document.activeElement
      },
      onCloseAutoFocus: (event: Event) => {
        const element = opener.current
        opener.current = null
        if (element instanceof HTMLElement && element.isConnected) {
          event.preventDefault()
          element.focus()
        }
      },
    }),
    []
  )
}
