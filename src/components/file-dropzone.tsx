import { type DragEvent, type ReactNode, useId, useRef, useState } from "react";
import { CircleAlertIcon, UploadIcon } from "lucide-react";
import { cn } from "cn";
import { fileProblem, type FileRules } from "./file-rules";

export interface FileDropzoneProps {
  // What to do: "Drop a file here, or choose one".
  readonly label?: string;
  // What is taken, in words: "CSV, TSV or Parquet, up to 100 MiB".
  readonly hint: ReactNode;
  // What is taken, as it is checked.
  readonly rules?: FileRules;
  // A file that passed the rules.
  readonly onFile: (file: File) => void;
  // What went wrong after that: the upload failed, the file would not
  // parse. What is wrong by the rules is said here without it.
  readonly error?: ReactNode;
  readonly disabled?: boolean;
  readonly className?: string;
}

// The place a file is given to the console: dropped on it, or chosen
// through the browser's own dialog by pressing it.
export function FileDropzone({
  label = "Drop a file here, or choose one",
  hint,
  rules = {},
  onFile,
  error,
  disabled = false,
  className,
}: FileDropzoneProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);

  const take = (files: readonly File[]) => {
    const problem = fileProblem(files, rules);
    setRefused(problem);
    if (!problem) onFile(files[0]!);
  };
  const drag = (event: DragEvent) => {
    // Without this the browser opens the file in place of the page.
    event.preventDefault();
    if (!disabled) setOver(true);
  };
  const shown = refused ?? error;

  return (
    <div data-slot="file-dropzone" className={cn("grid min-w-0 gap-2", className)}>
      <button
        type="button"
        disabled={disabled}
        // Its name is all it shows, what to do and then what is taken, so
        // that one who speaks to the browser can say what they see. Only
        // the error is left to describe it.
        aria-describedby={shown ? `${id}-error` : undefined}
        data-over={over ? "" : undefined}
        onClick={() => input.current?.click()}
        onDragEnter={drag}
        onDragOver={drag}
        onDragLeave={(event) => {
          // Leaving for one of its own children is not leaving.
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          if (!disabled) take([...event.dataTransfer.files]);
        }}
        className={cn(
          "flex w-full flex-col items-center gap-2 rounded-lg border border-dashed border-input px-6 py-12 text-center transition-colors outline-none",
          "hover:bg-muted/40 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
          "data-over:border-solid data-over:border-primary data-over:bg-accent/50",
          "disabled:pointer-events-none disabled:opacity-50",
        )}
      >
        <UploadIcon aria-hidden="true" className="size-6 text-muted-foreground" />
        <span className="text-sm font-medium">{label}</span>
        {/* The two lines are two phrases in the name, whoever computes it. */}{" "}
        <span className="text-[0.8125rem] text-muted-foreground">{hint}</span>
      </button>
      <input
        ref={input}
        type="file"
        hidden
        tabIndex={-1}
        accept={rules.extensions?.join(",")}
        onChange={(event) => {
          take([...(event.target.files ?? [])]);
          // So that choosing the same file again is a change again.
          event.target.value = "";
        }}
      />
      <div aria-live="polite" className="empty:hidden">
        {shown && (
          <p
            id={`${id}-error`}
            data-slot="file-dropzone-error"
            className="flex gap-1.5 text-[0.8125rem] text-destructive"
          >
            <CircleAlertIcon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            <span>
              <span className="sr-only">Error:</span> {shown}
            </span>
          </p>
        )}
      </div>
    </div>
  );
}
