import * as React from "react"

// Whether the element's content is larger than the element, so that it
// scrolls. Kept up to date as the element or its content changes size.
//
// Table and ScrollArea use it to make their scrolling region focusable only
// while there is something to scroll: the arrow keys then scroll it, and a
// region that fits adds no stop to the Tab order.
export function useOverflows(ref: React.RefObject<HTMLElement | null>) {
  const [overflows, setOverflows] = React.useState(false)
  React.useEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = () =>
      setOverflows(
        element.scrollWidth > element.clientWidth ||
          element.scrollHeight > element.clientHeight
      )
    measure()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    for (const child of element.children) observer.observe(child)
    return () => observer.disconnect()
  }, [ref])
  return overflows
}
