import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { ChevronRightIcon } from "lucide-react";
import { cn } from "cn";

export interface TreeNode {
  // Its own in the whole tree, not only among its siblings: "public/orders".
  readonly id: string;
  readonly label: ReactNode;
  // The label as plain text, when the label is not a string: what search
  // and typing a name go by.
  readonly text?: string;
  readonly icon?: ReactNode;
  // How many things are under it, shown at the end of its row.
  readonly count?: number;
  // At the end of the row: a type, a tag. Something to read, not to press:
  // a row is one thing to the keyboard.
  readonly trailing?: ReactNode;
  // The label is an identifier: set it in the monospaced face.
  readonly mono?: boolean;
  // What is under it. A list, even an empty one, makes it a branch.
  readonly children?: readonly TreeNode[];
  // A branch whose children are not known yet. The page loads them when it
  // is opened, and gives them as `children`.
  readonly branch?: boolean;
  // Its children are being fetched: it says so under itself while open.
  readonly loading?: boolean;
  // Whether choosing it means something. Left out, a leaf can be chosen
  // and a branch cannot: a click on a branch opens or closes it.
  readonly selectable?: boolean;
}

export interface TreeProps {
  // The tree's accessible name: "Objects in checkout".
  readonly label: string;
  readonly nodes: readonly TreeNode[];
  // The ids of the open branches. The page keeps them, so that it can open
  // the tree at the thing an address names, and remember it.
  readonly expanded: ReadonlySet<string>;
  readonly onExpandedChange: (expanded: ReadonlySet<string>) => void;
  // The id of the chosen node.
  readonly selected?: string | null;
  readonly onSelect?: (id: string) => void;
  // Show only the nodes whose text has this in it, with the branches they
  // are under, opened. The page keeps the search field.
  readonly filter?: string;
  // What stands in place of the tree when it has no nodes, or the filter
  // leaves none.
  readonly empty?: ReactNode;
  readonly className?: string;
}

const textOf = (node: TreeNode) => node.text ?? (typeof node.label === "string" ? node.label : "");
const isBranch = (node: TreeNode) => node.children !== undefined || node.branch === true;
const canSelect = (node: TreeNode) => node.selectable ?? !isBranch(node);

// One row as it is drawn: a node, or the line under an open branch that
// has nothing to show yet.
interface Line {
  readonly key: string;
  readonly node: TreeNode | null;
  readonly note?: string;
  readonly level: number;
  readonly position: number;
  readonly size: number;
  readonly parent: number;
  readonly open: boolean | undefined;
}

// The nodes that match the filter, with the branches above them. A branch
// that matches keeps everything under it.
function narrow(nodes: readonly TreeNode[], wanted: string): readonly TreeNode[] {
  return nodes.flatMap((node) => {
    if (textOf(node).toLowerCase().includes(wanted)) return [node];
    if (!node.children) return [];
    const kept = narrow(node.children, wanted);
    return kept.length > 0 ? [{ ...node, children: kept }] : [];
  });
}

function lay(
  nodes: readonly TreeNode[],
  expanded: ReadonlySet<string>,
  forced: ReadonlySet<string> | null,
  lines: Line[],
  level: number,
  parent: number,
): void {
  nodes.forEach((node, at) => {
    const branch = isBranch(node);
    const open = branch ? expanded.has(node.id) || (forced?.has(node.id) ?? false) : undefined;
    const index = lines.length;
    lines.push({ key: node.id, node, level, position: at + 1, size: nodes.length, parent, open });
    if (!open) return;
    if (node.children && node.children.length > 0) {
      lay(node.children, expanded, forced, lines, level + 1, index);
    } else {
      lines.push({
        key: `${node.id}\u0000note`,
        node: null,
        note: node.loading || !node.children ? "Loading…" : "Nothing here",
        level: level + 1,
        position: 1,
        size: 1,
        parent: index,
        open: undefined,
      });
    }
  });
}

// The branches the filter opens: those with a match somewhere under them.
function opened(nodes: readonly TreeNode[], wanted: string, into: Set<string>): void {
  for (const node of nodes) {
    if (!node.children) continue;
    if (narrow(node.children, wanted).length > 0) into.add(node.id);
    opened(node.children, wanted, into);
  }
}

interface RowProps {
  readonly line: Line;
  readonly index: number;
  readonly tabbable: boolean;
  readonly selected: boolean;
  readonly onPress: (index: number, onChevron: boolean) => void;
}

const Row = memo(function Row({ line, index, tabbable, selected, onPress }: RowProps) {
  const { node } = line;
  if (node === null) {
    return (
      <div
        role="treeitem"
        aria-level={line.level}
        aria-disabled="true"
        // A note, not a node: said when the branch is read, never chosen.
        aria-selected={false}
        className="flex h-7 items-center pr-2 text-xs text-muted-foreground"
        style={{ paddingLeft: 6 + (line.level - 1) * 14 + 20 }}
      >
        {line.note}
      </div>
    );
  }
  const branch = line.open !== undefined;
  return (
    // The tree's own key handler moves between rows and acts on them.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events
    <div
      role="treeitem"
      data-index={index}
      data-slot="tree-row"
      aria-level={line.level}
      aria-posinset={line.position}
      aria-setsize={line.size}
      aria-expanded={line.open}
      aria-selected={selected}
      aria-busy={node.loading || undefined}
      tabIndex={tabbable ? 0 : -1}
      onClick={(event) =>
        onPress(index, (event.target as HTMLElement).closest("[data-slot='tree-chevron']") !== null)
      }
      className={cn(
        "flex h-7 cursor-pointer items-center gap-1.5 rounded-md pr-2 text-[0.8125rem] outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
        selected && "bg-accent font-medium text-accent-foreground",
      )}
      style={{ paddingLeft: 6 + (line.level - 1) * 14 }}
    >
      {branch ? (
        <span data-slot="tree-chevron" className="flex size-3.5 shrink-0 items-center justify-center">
          <ChevronRightIcon
            aria-hidden="true"
            className={cn(
              "size-3.5 text-muted-foreground transition-transform motion-reduce:transition-none",
              line.open && "rotate-90",
            )}
          />
        </span>
      ) : (
        <span className="w-3.5 shrink-0" />
      )}
      {node.icon && (
        <span aria-hidden="true" className="flex shrink-0 text-muted-foreground [&_svg]:size-3.5">
          {node.icon}
        </span>
      )}
      <span
        // The whole of a name that is cut short.
        title={textOf(node) || undefined}
        className={cn("min-w-0 flex-1 truncate", node.mono && "font-mono")}
      >
        {node.label}
      </span>
      {node.count !== undefined && (
        <span className="tabular shrink-0 text-[0.6875rem] text-muted-foreground">{node.count}</span>
      )}
      {node.trailing !== undefined && (
        // It is cut short too, and never has more than two fifths of the row.
        <span className="max-w-[40%] min-w-0 shrink truncate text-xs text-muted-foreground">
          {node.trailing}
        </span>
      )}
    </div>
  );
});

// Things inside things: the schemas, tables and columns of a database, the
// tables of a catalog. The arrow keys move through it and open and close
// its branches, and typing a name goes to it.
//
// It shows what it is given. The page keeps which branches are open and
// which node is chosen, and loads a branch's children when it is opened.
export function Tree({
  label,
  nodes,
  expanded,
  onExpandedChange,
  selected = null,
  onSelect,
  filter = "",
  empty,
  className,
}: TreeProps) {
  const wanted = filter.trim().toLowerCase();
  const lines = useMemo(() => {
    const shown = wanted ? narrow(nodes, wanted) : nodes;
    let forced: Set<string> | null = null;
    if (wanted) {
      forced = new Set();
      opened(nodes, wanted, forced);
    }
    const all: Line[] = [];
    lay(shown, expanded, forced, all, 1, -1);
    return all;
  }, [nodes, expanded, wanted]);

  // The row the Tab key comes to: the one last moved to, or the chosen
  // one, or the first.
  const [active, setActive] = useState<string | null>(null);
  const container = useRef<HTMLDivElement>(null);
  const tabbable = useMemo(() => {
    const at = (id: string | null) =>
      id === null ? -1 : lines.findIndex((line) => line.node?.id === id);
    const found = [at(active), at(selected)].find((index) => index >= 0);
    return found ?? lines.findIndex((line) => line.node !== null);
  }, [lines, active, selected]);

  const state = useRef({ lines, expanded, onExpandedChange, onSelect });
  useEffect(() => {
    state.current = { lines, expanded, onExpandedChange, onSelect };
  });

  const focus = useCallback((index: number) => {
    const line = state.current.lines[index];
    if (!line?.node) return;
    setActive(line.node.id);
    container.current?.querySelector<HTMLElement>(`[data-index="${index}"]`)?.focus();
  }, []);

  const toggle = useCallback((index: number, open?: boolean) => {
    const line = state.current.lines[index];
    if (!line?.node || line.open === undefined) return;
    const next = new Set(state.current.expanded);
    if (open ?? !line.open) next.add(line.node.id);
    else next.delete(line.node.id);
    state.current.onExpandedChange(next);
  }, []);

  const press = useCallback(
    (index: number, onChevron: boolean) => {
      const line = state.current.lines[index];
      if (!line?.node) return;
      setActive(line.node.id);
      if (!onChevron && canSelect(line.node)) state.current.onSelect?.(line.node.id);
      else toggle(index);
    },
    [toggle],
  );

  // Typing goes to the next row whose text begins with what was typed.
  const typed = useRef({ text: "", at: 0 });
  const seek = (from: number, key: string) => {
    const now = Date.now();
    const text = now - typed.current.at > 600 ? key : typed.current.text + key;
    typed.current = { text, at: now };
    const all = state.current.lines;
    // One letter typed again moves on to the next match; more letters stay
    // on a row that still matches.
    const start = text.length === 1 ? from + 1 : from;
    for (let step = 0; step < all.length; step += 1) {
      const index = (start + step) % all.length;
      const node = all[index]?.node;
      if (node && textOf(node).toLowerCase().startsWith(text)) return focus(index);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const row = (event.target as HTMLElement).closest<HTMLElement>("[data-index]");
    if (!row || event.altKey || event.ctrlKey || event.metaKey) return;
    const index = Number(row.dataset["index"]);
    const all = state.current.lines;
    const line = all[index];
    if (!line?.node) return;
    const step = (from: number, by: 1 | -1) => {
      for (let at = from + by; at >= 0 && at < all.length; at += by) {
        if (all[at]?.node) return at;
      }
      return from;
    };
    let handled = true;
    switch (event.key) {
      case "ArrowDown":
        focus(step(index, 1));
        break;
      case "ArrowUp":
        focus(step(index, -1));
        break;
      case "ArrowRight":
        if (line.open === false) toggle(index, true);
        else if (line.open && all[index + 1]?.node) focus(index + 1);
        break;
      case "ArrowLeft":
        if (line.open) toggle(index, false);
        else if (line.parent >= 0) focus(line.parent);
        break;
      case "Home":
        focus(step(-1, 1));
        break;
      case "End":
        focus(step(all.length, -1));
        break;
      case "Enter":
      case " ":
        press(index, false);
        break;
      default:
        if (event.key.length === 1 && /\S/.test(event.key)) seek(index, event.key.toLowerCase());
        else handled = false;
    }
    if (handled) event.preventDefault();
  };

  if (lines.length === 0) {
    return (
      <div data-slot="tree-empty" className={cn("p-3 text-[0.8125rem] text-muted-foreground", className)}>
        {empty ?? (wanted ? "Nothing matches" : "Nothing here yet")}
      </div>
    );
  }
  return (
    // Focus is on a row, never on the tree: Tab comes to one row, and the
    // arrow keys move from there.
    // oxlint-disable-next-line jsx-a11y/interactive-supports-focus
    <div
      ref={container}
      role="tree"
      data-slot="tree"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn("min-w-0", className)}
    >
      {lines.map((line, index) => (
        <Row
          key={line.key}
          line={line}
          index={index}
          tabbable={index === tabbable}
          selected={line.node !== null && line.node.id === selected}
          onPress={press}
        />
      ))}
    </div>
  );
}
