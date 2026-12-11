import type * as React from "react"

import { Button } from "@/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/tooltip"

// The button inside the tooltip's trigger. The trigger describes its child
// by the tooltip while it is open. Here the tooltip repeats the button's
// name, so that description is dropped and the caller's own is kept.
function Named({
  "aria-describedby": _tooltip,
  describedBy,
  ...props
}: React.ComponentProps<typeof Button> & { describedBy: string | undefined }) {
  return <Button {...props} aria-describedby={describedBy} />
}

// A button that shows only an icon. Its `label` is required: it is the
// button's accessible name and the text of its tooltip, so a sighted user
// and a screen reader get the same words.
//
//   <IconButton label="Run the cell" onClick={run}><PlayIcon /></IconButton>
//
// It needs a TooltipProvider above it, which the app renders once.
function IconButton({
  label,
  children,
  variant = "ghost",
  size = "icon-sm",
  tooltipSide = "top",
  "aria-describedby": describedBy,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "aria-label" | "size" | "asChild"> & {
  label: string
  size?: "icon-xs" | "icon-sm" | "icon" | "icon-lg"
  tooltipSide?: React.ComponentProps<typeof TooltipContent>["side"]
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Named
          data-slot="icon-button"
          variant={variant}
          size={size}
          {...props}
          aria-label={label}
          describedBy={describedBy}
        >
          {children}
        </Named>
      </TooltipTrigger>
      <TooltipContent side={tooltipSide}>{label}</TooltipContent>
    </Tooltip>
  )
}

export { IconButton }
