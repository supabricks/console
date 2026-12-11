import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";
import { cn } from "cn";

export interface ResizeHandleProps {
  // The line it draws: "vertical" stands between two panes side by side and
  // is dragged left and right.
  readonly orientation: "vertical" | "horizontal";
  // The size of the pane it resizes, in pixels.
  readonly value: number;
  readonly min: number;
  readonly max: number;
  // Called while it is dragged, and for each key press.
  readonly onChange: (value: number) => void;
  // Called once when a drag ends, with the size it ended at.
  readonly onCommit?: (value: number) => void;
  // Whether dragging towards the right or the bottom makes the pane larger.
  // True for a pane at the left or the top of the handle.
  readonly grows?: "forwards" | "backwards";
  // What it resizes, for a screen reader: "Resize the list of tables".
  readonly label: string;
  // The id of the pane it resizes.
  readonly controls?: string;
  readonly className?: string;
}

const STEP = 16;
const LEAP = 64;

const clamp = (value: number, min: number, max: number) =>
  Math.round(Math.min(Math.max(value, min), Math.max(min, max)));

// The line between two panes, which resizes one of them: by dragging, or
// from the keyboard with the arrow keys (Shift for larger steps), Home and
// End. It is a separator with a value, which is how a screen reader offers
// it.
//
// It holds no size itself. The size is the caller's, in pixels.
export function ResizeHandle({
  orientation,
  value,
  min,
  max,
  onChange,
  onCommit,
  grows = "forwards",
  label,
  controls,
  className,
}: ResizeHandleProps) {
  const vertical = orientation === "vertical";
  const sign = grows === "forwards" ? 1 : -1;
  const drag = useRef<{ from: number; size: number; last: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const at = (event: PointerEvent) => (vertical ? event.clientX : event.clientY);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    event.currentTarget.focus();
    drag.current = { from: at(event), size: value, last: value };
    setDragging(true);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start) return;
    const next = clamp(start.size + sign * (at(event) - start.from), min, max);
    if (next === start.last) return;
    start.last = next;
    onChange(next);
  };
  const end = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start) return;
    drag.current = null;
    setDragging(false);
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    onCommit?.(start.last);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? LEAP : STEP;
    const larger = vertical
      ? sign > 0
        ? "ArrowRight"
        : "ArrowLeft"
      : sign > 0
        ? "ArrowDown"
        : "ArrowUp";
    const smaller = vertical
      ? sign > 0
        ? "ArrowLeft"
        : "ArrowRight"
      : sign > 0
        ? "ArrowUp"
        : "ArrowDown";
    let next: number;
    if (event.key === larger) next = value + step;
    else if (event.key === smaller) next = value - step;
    else if (event.key === "Home") next = min;
    else if (event.key === "End") next = max;
    else return;
    event.preventDefault();
    next = clamp(next, min, max);
    if (next === value) return;
    onChange(next);
    onCommit?.(next);
  };

  // A focusable separator is a control: it has a value and takes the arrow
  // keys. The rules below read the role as the static one, for which an hr
  // would do.
  /* oxlint-disable jsx-a11y/prefer-tag-over-role, jsx-a11y/no-noninteractive-tabindex, jsx-a11y/no-noninteractive-element-interactions */
  return (
    <div
      data-slot="resize-handle"
      data-dragging={dragging ? "" : undefined}
      role="separator"
      aria-orientation={orientation}
      aria-label={label}
      aria-controls={controls}
      aria-valuenow={clamp(value, min, max)}
      aria-valuemin={min}
      aria-valuemax={Math.max(min, max)}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
      onKeyDown={onKeyDown}
      className={cn(
        // A hairline, with a wider strip over it to take the pointer.
        "relative z-10 shrink-0 touch-none bg-border outline-none select-none after:absolute",
        "hover:bg-ring focus-visible:bg-ring data-dragging:bg-ring",
        vertical
          ? "w-px cursor-col-resize after:inset-y-0 after:-inset-x-1 hover:shadow-[0_0_0_1px_var(--ring)] focus-visible:shadow-[0_0_0_1px_var(--ring)] data-dragging:shadow-[0_0_0_1px_var(--ring)]"
          : "h-px cursor-row-resize after:inset-x-0 after:-inset-y-1 hover:shadow-[0_0_0_1px_var(--ring)] focus-visible:shadow-[0_0_0_1px_var(--ring)] data-dragging:shadow-[0_0_0_1px_var(--ring)]",
        className,
      )}
    />
  );
  /* oxlint-enable jsx-a11y/prefer-tag-over-role, jsx-a11y/no-noninteractive-tabindex, jsx-a11y/no-noninteractive-element-interactions */
}
