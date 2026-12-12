import type * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const chipVariants = cva("inline-flex shrink-0 items-center rounded whitespace-nowrap", {
  variants: {
    variant: {
      // A quiet marker beside a name: "default", "you", "latest".
      outline: "border px-1 text-[11px] text-muted-foreground",
      // A marker that should stand out: "in use".
      filled: "bg-primary px-1 text-[11px] font-medium text-primary-foreground",
      // A short identifier shown as a thing of its own, such as a group.
      name: "border px-1.5 py-0.5 font-mono text-xs",
    },
  },
  defaultVariants: {
    variant: "outline",
  },
})

// A small marker. It is text, not a control: a Badge is the larger pill for
// a status, and a chip that can be removed or clicked is a button.
function Chip({
  className,
  variant = "outline",
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof chipVariants>) {
  return (
    <span
      data-slot="chip"
      data-variant={variant}
      className={cn(chipVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Chip }
