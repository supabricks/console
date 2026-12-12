import { type CSSProperties, type ReactNode, useId, useRef, useState } from "react";
import { cn } from "cn";
import { ResizeHandle } from "./resize-handle";

export interface WorkbenchPane {
  readonly content: ReactNode;
  // What the pane holds, for a screen reader: "Tables", "Results".
  readonly label: string;
  // Its width (the side pane) or height (the bottom pane) in pixels.
  readonly size: number;
  // Called when a resize that changed the size ends, and for each key press
  // on the handle that changed it.
  readonly onSizeChange: (size: number) => void;
  readonly min?: number;
  readonly max?: number;
}

export interface WorkbenchLayoutProps {
  // The pane at the left: what is worked on is chosen here.
  readonly side: WorkbenchPane;
  // A pane under the main one: results, a log.
  readonly bottom?: WorkbenchPane;
  // The main pane.
  readonly children: ReactNode;
  readonly className?: string;
}

// The least the main pane keeps, whatever the other panes ask for.
const MAIN_MIN_WIDTH = 320;
const MAIN_MIN_HEIGHT = 120;
// The line between two panes is one pixel, and takes it from the main pane.
const LINE = 1;

// The frame of a full-bleed page that is a tool, not a document: a side pane,
// a main pane and, where the tool has one, a bottom pane. The panes are
// resized by the lines between them.
//
// It fills its parent, which must be a flex column with a height: the shell's
// content area. Each pane scrolls for itself; the page does not scroll.
//
// Where there is no room for the side pane beside the main one, the side
// pane sits above it and cannot be resized.
export function WorkbenchLayout({ side, bottom, children, className }: WorkbenchLayoutProps) {
  const id = useId();
  const frame = useRef<HTMLDivElement>(null);
  const column = useRef<HTMLDivElement>(null);
  // While a line is dragged, the size it is at. The caller hears once, when
  // the drag ends, so a page full of rows is not rendered again for every
  // pixel.
  const [sideDrag, setSideDrag] = useState<number | null>(null);
  const [bottomDrag, setBottomDrag] = useState<number | null>(null);

  const sideMin = side.min ?? 200;
  const sideMax = side.max ?? 480;
  const bottomMin = bottom?.min ?? 120;
  const bottomMax = bottom?.max ?? 640;
  // A pane is also kept from taking the room the main pane needs. That
  // depends on the size of the frame, so it is worked out when a line moves.
  // A frame with no size has not been laid out, and limits nothing.
  const room = (element: HTMLElement | null, extent: "clientWidth" | "clientHeight", keep: number) =>
    element && element[extent] > 0 ? element[extent] - keep : Infinity;
  const fitSide = (size: number) =>
    Math.max(sideMin, Math.min(size, room(frame.current, "clientWidth", MAIN_MIN_WIDTH + LINE)));
  const fitBottom = (size: number) =>
    Math.max(
      bottomMin,
      Math.min(size, room(column.current, "clientHeight", MAIN_MIN_HEIGHT + LINE)),
    );

  const sizes = {
    "--workbench-side": `${sideDrag ?? side.size}px`,
    "--workbench-bottom": `${bottomDrag ?? bottom?.size ?? 0}px`,
  } as CSSProperties;

  return (
    <div
      ref={frame}
      data-slot="workbench"
      className={cn("@container flex min-h-0 min-w-0 flex-1", className)}
      style={sizes}
    >
      <div className="flex min-h-0 min-w-0 flex-1 flex-col @4xl:flex-row">
        <aside
          id={`${id}-side`}
          data-slot="workbench-side"
          aria-label={side.label}
          className="flex max-h-[40%] min-h-0 w-full shrink-0 flex-col border-b bg-sidebar/50 @4xl:max-h-none @4xl:w-(--workbench-side) @4xl:max-w-[calc(100%-321px)] @4xl:border-b-0"
        >
          {side.content}
        </aside>
        <ResizeHandle
          orientation="vertical"
          label={`Resize ${side.label}`}
          controls={`${id}-side`}
          value={sideDrag ?? side.size}
          min={sideMin}
          max={sideMax}
          onChange={(size) => setSideDrag(fitSide(size))}
          onCommit={(size) => {
            setSideDrag(null);
            // A press on the line that moved nothing is not a resize.
            const fitted = fitSide(size);
            if (fitted !== side.size) side.onSizeChange(fitted);
          }}
          className="hidden @4xl:block"
        />
        <div ref={column} className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div data-slot="workbench-main" className="flex min-h-0 min-w-0 flex-1 flex-col">
            {children}
          </div>
          {bottom && (
            <>
              <ResizeHandle
                orientation="horizontal"
                grows="backwards"
                label={`Resize ${bottom.label}`}
                controls={`${id}-bottom`}
                value={bottomDrag ?? bottom.size}
                min={bottomMin}
                max={bottomMax}
                onChange={(size) => setBottomDrag(fitBottom(size))}
                onCommit={(size) => {
                  setBottomDrag(null);
                  const fitted = fitBottom(size);
                  if (fitted !== bottom.size) bottom.onSizeChange(fitted);
                }}
              />
              <section
                id={`${id}-bottom`}
                data-slot="workbench-bottom"
                aria-label={bottom.label}
                className="flex h-(--workbench-bottom) max-h-[calc(100%-121px)] min-h-0 shrink-0 flex-col"
              >
                {bottom.content}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export interface PaneHeaderProps {
  // What the pane holds: "Tables in checkout".
  readonly title: ReactNode;
  // Icon buttons at the right.
  readonly actions?: ReactNode;
  readonly className?: string;
}

// The strip at the top of a pane: what the pane holds, and what can be done
// to it. It stays while the pane's content scrolls under it.
export function PaneHeader({ title, actions, className }: PaneHeaderProps) {
  return (
    <div
      data-slot="pane-header"
      className={cn(
        "flex min-h-10 shrink-0 items-center justify-between gap-2 border-b px-3 py-1.5",
        className,
      )}
    >
      <h2 className="min-w-0 truncate text-xs font-medium text-muted-foreground">{title}</h2>
      {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
    </div>
  );
}
