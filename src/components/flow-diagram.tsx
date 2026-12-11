import type { ReactNode } from "react";
import { ChevronDownIcon, ChevronRightIcon } from "lucide-react";
import { cn } from "cn";

export interface FlowDiagramProps {
  // What the diagram shows: "How orders reach the analytical tables". Its
  // accessible name.
  readonly label: string;
  readonly className?: string;
  // FlowNode and FlowEdge elements, in turn, in the order of the flow.
  readonly children: ReactNode;
}

// What feeds what: a database, the changes captured from it, the tables
// they become. Nodes and the edges between them, in one line from left to
// right where there is room, and from top to bottom where there is not.
//
// It is an ordered list: a screen reader reads the nodes and edges in the
// order of the flow.
export function FlowDiagram({ label, className, children }: FlowDiagramProps) {
  return (
    <div data-slot="flow-diagram" className={cn("@container/flow min-w-0", className)}>
      <ol aria-label={label} className="flex flex-col @2xl/flow:flex-row @2xl/flow:items-center">
        {children}
      </ol>
    </div>
  );
}

// Which engine a node belongs to: the colour of its edge. "plain" is
// neither; "missing" is a place where something could be and is not.
export type FlowTone = "oltp" | "olap" | "plain" | "missing";

export interface FlowNodeProps {
  readonly tone?: FlowTone;
  // What kind of thing it is, above its name: "PostgreSQL", "Delta table".
  readonly kind?: ReactNode;
  // Before the kind.
  readonly icon?: ReactNode;
  readonly title: ReactNode;
  // Under the title: a position, a version, a count.
  readonly sub?: ReactNode;
  // The sub-line is an identifier: set it in the monospaced face.
  readonly mono?: boolean;
  // The node is a link to this address.
  readonly href?: string;
  readonly className?: string;
}

const NODE: Record<FlowTone, string> = {
  oltp: "border bg-card shadow-[inset_3px_0_0_var(--oltp)]",
  olap: "border bg-card shadow-[inset_3px_0_0_var(--olap)]",
  plain: "border bg-card",
  missing: "border border-dashed text-muted-foreground",
};

// One thing in a flow.
export function FlowNode({
  tone = "plain",
  kind,
  icon,
  title,
  sub,
  mono = false,
  href,
  className,
}: FlowNodeProps) {
  const box = cn(
    "block rounded-lg p-3",
    NODE[tone],
    href &&
      "outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50",
  );
  const content = (
    <>
      {(kind || icon) && (
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground [&_svg]:size-3.5">
          {icon && <span aria-hidden="true" className="flex shrink-0">{icon}</span>}
          {kind}
        </div>
      )}
      <div className={cn("truncate text-[0.8125rem]", tone !== "missing" && "font-medium", kind && "mt-0.5")}>
        {title}
      </div>
      {sub && (
        <div className={cn("mt-0.5 truncate text-xs text-muted-foreground", mono && "font-mono")}>
          {sub}
        </div>
      )}
    </>
  );
  return (
    <li
      data-slot="flow-node"
      data-tone={tone}
      className={cn("min-w-0 @2xl/flow:w-52 @2xl/flow:shrink-0", className)}
    >
      {href ? (
        <a href={href} className={box}>
          {content}
        </a>
      ) : (
        <div className={box}>{content}</div>
      )}
    </li>
  );
}

export interface FlowEdgeProps {
  // What happens along it: "Capture", "Publish".
  readonly label?: ReactNode;
  // How it stands: "caught up", "2.1 MB to read", "next at 02:00".
  readonly sub?: ReactNode;
  // Nothing is moving along it: it is paused or blocked. The line is
  // broken, and a screen reader hears "Stopped".
  readonly stopped?: boolean;
  // The line's colour while it flows: one engine's, or "between" for a
  // line that leaves one engine and arrives in the other.
  readonly tone?: "oltp" | "olap" | "between" | "plain";
  readonly className?: string;
}

const LINE = {
  oltp: "bg-oltp",
  olap: "bg-olap",
  between: "bg-linear-to-b from-oltp to-olap @2xl/flow:bg-linear-to-r",
  plain: "bg-muted-foreground/60",
};
const HEAD = {
  oltp: "text-oltp",
  olap: "text-olap",
  between: "text-olap",
  plain: "text-muted-foreground",
};

// The way from one node to the next, with what happens along it.
export function FlowEdge({ label, sub, stopped = false, tone = "plain", className }: FlowEdgeProps) {
  const head = cn("absolute size-3.5", stopped ? "text-muted-foreground/60" : HEAD[tone]);
  return (
    <li
      data-slot="flow-edge"
      data-state={stopped ? "stopped" : "flowing"}
      className={cn(
        "flex items-center gap-3 py-1 pl-6 @2xl/flow:min-w-24 @2xl/flow:flex-1 @2xl/flow:flex-col @2xl/flow:gap-0 @2xl/flow:px-2 @2xl/flow:py-0 @2xl/flow:text-center",
        className,
      )}
    >
      <span className="sr-only">{stopped ? "Stopped. " : label || sub ? "" : "Leads to"}</span>
      {label && (
        <span className="order-2 text-xs text-muted-foreground @2xl/flow:order-1">{label}</span>
      )}
      <span
        aria-hidden="true"
        data-slot="flow-edge-line"
        className={cn(
          "relative order-1 h-7 w-px shrink-0 @2xl/flow:order-2 @2xl/flow:my-1.5 @2xl/flow:h-px @2xl/flow:w-full",
          stopped
            ? "border-l border-dashed border-muted-foreground/60 @2xl/flow:border-t @2xl/flow:border-l-0"
            : LINE[tone],
        )}
      >
        <ChevronDownIcon className={cn(head, "-bottom-1.5 -left-[7px] @2xl/flow:hidden")} />
        <ChevronRightIcon className={cn(head, "-top-[7px] -right-1.5 hidden @2xl/flow:block")} />
      </span>
      {sub && <span className="tabular order-3 text-xs">{sub}</span>}
    </li>
  );
}
