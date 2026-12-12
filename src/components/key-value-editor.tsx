import { type ReactNode, useEffect, useId, useRef } from "react";
import { CircleAlertIcon, PlusIcon, XIcon } from "lucide-react";
import { Button } from "@/ui/button";
import { IconButton } from "@/ui/icon-button";
import { Input } from "@/ui/input";
import { cn } from "cn";
import { duplicateKeys, type KeyValueRow, keyValueRow } from "./key-value-rows";

export interface KeyValueEditorProps {
  // What the rows are, in the plural: "Parameters". Names the group.
  readonly label: string;
  readonly rows: readonly KeyValueRow[];
  readonly onChange: (rows: KeyValueRow[]) => void;
  // The headings of the two columns.
  readonly keyLabel?: string;
  readonly valueLabel?: string;
  readonly keyPlaceholder?: string;
  readonly valuePlaceholder?: string;
  // On the button that adds a row: "Add parameter".
  readonly addLabel?: string;
  // Shown in place of the rows when there are none.
  readonly empty?: ReactNode;
  // What is wrong with a row, by its id. A key used twice is found here
  // and need not be passed.
  readonly errors?: Readonly<Record<string, string>>;
  // No more rows than this.
  readonly max?: number;
  readonly disabled?: boolean;
  // Under the rows: what the values may hold.
  readonly hint?: ReactNode;
  readonly className?: string;
}

// A short list of names and their values: a job's parameters, a table's
// properties. Rows are added at the end and removed one at a time.
export function KeyValueEditor({
  label,
  rows,
  onChange,
  keyLabel = "Name",
  valueLabel = "Value",
  keyPlaceholder,
  valuePlaceholder,
  addLabel = "Add",
  empty,
  errors = {},
  max,
  disabled = false,
  hint,
  className,
}: KeyValueEditorProps) {
  const id = useId();
  const root = useRef<HTMLFieldSetElement>(null);
  // Where focus goes once the rows have been drawn again: to the row that
  // was added, or to what took the place of the row that was removed.
  const focusNext = useRef<string | null>(null);
  useEffect(() => {
    if (!focusNext.current) return;
    const target = root.current?.querySelector<HTMLElement>(`[data-focus="${focusNext.current}"]`);
    focusNext.current = null;
    target?.focus();
  });

  const twice = duplicateKeys(rows);
  const full = max !== undefined && rows.length >= max;
  const patch = (rowId: string, change: Partial<KeyValueRow>) =>
    onChange(rows.map((row) => (row.id === rowId ? { ...row, ...change } : row)));
  const add = () => {
    const row = keyValueRow();
    focusNext.current = `key-${row.id}`;
    onChange([...rows, row]);
  };
  const remove = (index: number) => {
    const after = rows[index + 1] ?? rows[index - 1];
    focusNext.current = after ? `remove-${after.id}` : "add";
    onChange(rows.filter((_, at) => at !== index));
  };

  return (
    <fieldset
      ref={root}
      aria-label={label}
      data-slot="key-value-editor"
      className={cn("grid min-w-0 gap-2", className)}
    >
      {rows.length > 0 ? (
        <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] items-start gap-x-2 gap-y-1.5">
          <span id={`${id}-key`} className="text-xs text-muted-foreground">
            {keyLabel}
          </span>
          <span id={`${id}-value`} className="col-span-2 text-xs text-muted-foreground">
            {valueLabel}
          </span>
          {rows.map((row, index) => {
            const error = errors[row.id] ?? (twice.has(row.id) ? `${row.key} is here more than once.` : undefined);
            const named = row.key || `row ${index + 1}`;
            return (
              <div key={row.id} data-slot="key-value-row" className="col-span-3 grid grid-cols-subgrid gap-y-1">
                <Input
                  data-focus={`key-${row.id}`}
                  aria-label={`${keyLabel} ${index + 1}`}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? `${id}-${row.id}-error` : undefined}
                  placeholder={keyPlaceholder}
                  value={row.key}
                  disabled={disabled}
                  autoCapitalize="none"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  className="font-mono text-[0.8125rem]"
                  onChange={(event) => patch(row.id, { key: event.target.value })}
                />
                <Input
                  aria-label={`${valueLabel} of ${named}`}
                  placeholder={valuePlaceholder}
                  value={row.value}
                  disabled={disabled}
                  autoCapitalize="none"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  className="font-mono text-[0.8125rem]"
                  onChange={(event) => patch(row.id, { value: event.target.value })}
                />
                <IconButton
                  data-focus={`remove-${row.id}`}
                  label={`Remove ${named}`}
                  size="icon"
                  disabled={disabled}
                  onClick={() => remove(index)}
                >
                  <XIcon />
                </IconButton>
                {error && (
                  <p
                    id={`${id}-${row.id}-error`}
                    data-slot="key-value-error"
                    className="col-span-3 flex gap-1.5 text-xs text-destructive"
                  >
                    <CircleAlertIcon aria-hidden="true" className="mt-px size-3.5 shrink-0" />
                    <span>
                      <span className="sr-only">Error:</span> {error}
                    </span>
                  </p>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        empty && <p className="text-[0.8125rem] text-muted-foreground">{empty}</p>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-focus="add"
          disabled={disabled || full}
          onClick={add}
        >
          <PlusIcon data-icon="inline-start" />
          {addLabel}
        </Button>
        {full && <span className="text-xs text-muted-foreground">No more than {max}.</span>}
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </fieldset>
  );
}
