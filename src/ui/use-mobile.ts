import * as React from "react"

// The width below which the console uses its narrow layout. It is Tailwind's
// "md" breakpoint, which the class names of the Sidebar use.
const MOBILE_BREAKPOINT = 768

// Whether the window is narrower than that. False until the first effect.
export function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState<boolean | undefined>(undefined)

  React.useEffect(() => {
    const onChange = () => {
      setIsMobile(window.innerWidth < MOBILE_BREAKPOINT)
    }
    onChange()
    const query = window.matchMedia?.(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
    query?.addEventListener("change", onChange)
    return () => query?.removeEventListener("change", onChange)
  }, [])

  return !!isMobile
}
