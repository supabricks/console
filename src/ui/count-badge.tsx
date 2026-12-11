import type * as React from "react"
import { cn } from "cn"

// The count of things that need attention, as a pill: on a navigation item,
// or on the corner of a button. Nothing is rendered for a count of zero.
//
// Where the number alone would not make sense when read out, give `label`:
// it is read in place of the number.
//
//   <CountBadge count={unseen} label={`${unseen} alerts need attention`} />
//
// On a button that already says so in its own name, leave `label` out.
function CountBadge({
  count,
  max = 99,
  label,
  className,
  ...props
}: Omit<React.ComponentProps<"span">, "children"> & {
  count: number
  // Above this the pill shows it with a plus sign: "99+".
  max?: number
  label?: string
}) {
  if (!(count > 0)) return null
  const shown = count > max ? `${max}+` : String(count)

  return (
    <span
      data-slot="count-badge"
      className={cn(
        // White on the light theme's red. The dark theme's red is lighter,
        // and white on it is under the contrast minimum (2.8 to 1), so there
        // the number is in the page's dark background colour.
        "tabular inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-white dark:text-background",
        className
      )}
      {...props}
    >
      {label ? (
        <>
          <span aria-hidden="true">{shown}</span>
          <span className="sr-only">{label}</span>
        </>
      ) : (
        shown
      )}
    </span>
  )
}

export { CountBadge }
