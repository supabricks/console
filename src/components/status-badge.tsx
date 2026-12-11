import type { ReactNode } from "react";
import { cn } from "cn";
import { STATUSES } from "./status";
import type { StatusMark, StatusName, StatusTone } from "./status";

export type StatusBadgeProps = (
  | {
      // One of the console's statuses: "running", "suspended", "failed". It
      // is shown with its first letter in upper case, in its own colour and
      // with its own mark.
      readonly status: StatusName;
      // Other words for it: "Suspended after 5 minutes idle".
      readonly children?: ReactNode;
      readonly tone?: undefined;
      readonly mark?: undefined;
    }
  | {
      // A state that is not in the list, said in the page's words.
      readonly status?: undefined;
      readonly children: ReactNode;
      readonly tone: StatusTone;
      // Left out, "filled".
      readonly mark?: StatusMark;
    }
) & {
  // The word alone, in its tone's colour, without the mark: for a line of
  // text or a dense table where the mark would be noise.
  readonly textOnly?: boolean;
  readonly className?: string;
};

const TONE: Record<StatusTone, string> = {
  success: "text-success",
  warning: "text-warning",
  danger: "text-destructive",
  info: "text-info",
  neutral: "text-muted-foreground",
};

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

// The state of a thing. It is always a word: the mark and the colour only
// repeat it.
export function StatusBadge(props: StatusBadgeProps) {
  const { textOnly = false, className, children } = props;
  const look =
    props.status !== undefined
      ? STATUSES[props.status]
      : { tone: props.tone, mark: props.mark ?? "filled" };
  const words = children ?? (props.status !== undefined ? capital(props.status) : null);
  if (textOnly) {
    return (
      <span
        data-slot="status-badge"
        data-tone={look.tone}
        className={cn("text-[0.8125rem] whitespace-nowrap", TONE[look.tone], className)}
      >
        {words}
      </span>
    );
  }
  return (
    <span
      data-slot="status-badge"
      data-tone={look.tone}
      className={cn(
        "inline-flex items-center gap-1.5 text-[0.8125rem] whitespace-nowrap",
        className,
      )}
    >
      <span
        aria-hidden="true"
        data-mark={look.mark}
        className={cn(
          "size-2 shrink-0 rounded-full",
          TONE[look.tone],
          look.mark === "hollow" ? "border-[1.5px] border-current" : "bg-current",
          look.mark === "busy" && "animate-pulse motion-reduce:animate-none",
        )}
      />
      {words}
    </span>
  );
}
