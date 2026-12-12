import { type ComponentProps, type ReactNode, useId } from "react";
import { cn } from "cn";
import { CircleCheckIcon, InfoIcon, OctagonAlertIcon, TriangleAlertIcon } from "lucide-react";

export type CalloutTone = "neutral" | "info" | "success" | "warning" | "destructive";

// - inline: a box in the flow of a page or a form.
// - banner: one line under the page header, for a condition of the whole
//   page that needs attention.
// - strip: a bar across the top of a pane, without a box.
// - note: a dashed box for something worth knowing that asks for nothing.
export type CalloutVariant = "inline" | "banner" | "strip" | "note";

const BOX: Record<CalloutTone, string> = {
  neutral: "border-border bg-muted/40",
  info: "border-info/40 bg-info/6",
  success: "border-success/40 bg-success/5",
  warning: "border-warning/40 bg-warning/8",
  destructive: "border-destructive/40 bg-destructive/6",
};

const STRIP: Record<CalloutTone, string> = {
  neutral: "bg-muted/60",
  info: "bg-info/10",
  success: "bg-success/10",
  warning: "bg-warning/10",
  destructive: "bg-destructive/10",
};

const HOVER: Record<CalloutTone, string> = {
  neutral: "hover:bg-muted/70",
  info: "hover:bg-info/10",
  success: "hover:bg-success/10",
  warning: "hover:bg-warning/12",
  destructive: "hover:bg-destructive/10",
};

const MARK: Record<CalloutTone, string> = {
  neutral: "text-muted-foreground",
  info: "text-info",
  success: "text-success",
  warning: "text-warning",
  destructive: "text-destructive",
};

const ICON: Record<CalloutTone, ReactNode> = {
  neutral: null,
  info: <InfoIcon />,
  success: <CircleCheckIcon />,
  warning: <TriangleAlertIcon />,
  destructive: <OctagonAlertIcon />,
};

// The tone is shown by a colour and an icon. These words say it to a screen
// reader, before the text.
const SPOKEN: Record<CalloutTone, string | null> = {
  neutral: null,
  info: null,
  success: "Success:",
  warning: "Warning:",
  destructive: "Error:",
};

export interface CalloutProps extends Omit<ComponentProps<"div">, "title"> {
  readonly tone?: CalloutTone;
  readonly variant?: CalloutVariant;
  // In place of the tone's own icon. `null` shows none.
  readonly icon?: ReactNode;
  readonly title?: ReactNode;
  // One action: a button, at the right.
  readonly action?: ReactNode;
  // Where the callout leads. Its label is a link at the right, and the whole
  // callout is the link's target.
  readonly link?: { readonly href: string; readonly label: string };
}

// A message set apart from the page: something is wrong, needs doing, went
// well, or is worth knowing. It has at most one action.
//
// It is not announced when it appears. Give it role="alert" where it is the
// answer to something the user just did, such as choosing a file.
export function Callout({
  tone = "neutral",
  variant = "inline",
  icon,
  title,
  action,
  link,
  className,
  children,
  ...props
}: CalloutProps) {
  const text = useId();
  const spoken = SPOKEN[tone] && <span className="sr-only">{SPOKEN[tone]} </span>;
  const mark = icon === undefined ? ICON[tone] : icon;
  const trailing = (
    <>
      {action}
      {link && (
        <a
          href={link.href}
          aria-describedby={text}
          className="shrink-0 rounded-sm font-medium text-primary outline-none after:absolute after:inset-0 after:rounded-[inherit] hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {link.label}
        </a>
      )}
    </>
  );
  const shared = {
    "data-slot": "callout",
    "data-tone": tone,
    "data-variant": variant,
    ...props,
  };

  if (variant === "note") {
    return (
      <div
        {...shared}
        className={cn(
          "relative rounded-lg border border-dashed p-4 text-[13px]",
          link && HOVER.neutral,
          className,
        )}
      >
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div id={text} className="min-w-0">
            {spoken}
            {title && <div className="font-medium">{title}</div>}
            {children && (
              <div className={cn("max-w-[78ch] text-muted-foreground", title && "mt-1")}>
                {children}
              </div>
            )}
          </div>
          {trailing}
        </div>
      </div>
    );
  }

  if (variant === "banner" || variant === "strip") {
    const banner = variant === "banner";
    return (
      <div
        {...shared}
        className={cn(
          "relative flex items-center text-[13px]",
          banner
            ? cn("gap-3 rounded-lg border px-4 py-2.5", BOX[tone])
            : cn("gap-2 border-b px-3 py-1.5", STRIP[tone]),
          link && HOVER[tone],
          className,
        )}
      >
        {banner && icon === undefined ? (
          // A banner is one line, and is marked by a dot.
          <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full bg-current", MARK[tone])} />
        ) : (
          mark && (
            <span aria-hidden="true" className={cn("shrink-0 [&>svg]:size-4", MARK[tone])}>
              {mark}
            </span>
          )
        )}
        <div id={text} className="min-w-0 flex-1">
          {spoken}
          {title && <span className="font-medium">{title} </span>}
          {children}
        </div>
        {trailing}
      </div>
    );
  }

  return (
    <div
      {...shared}
      className={cn(
        "relative flex flex-wrap items-start gap-3 rounded-lg border px-4 py-3.5",
        BOX[tone],
        link && HOVER[tone],
        className,
      )}
    >
      {mark && (
        <span aria-hidden="true" className={cn("mt-0.5 shrink-0 [&>svg]:size-4", MARK[tone])}>
          {mark}
        </span>
      )}
      <div id={text} className="min-w-0 flex-1">
        {spoken}
        {title && <div className="font-medium">{title}</div>}
        {children && (
          <div
            className={cn(
              "max-w-[80ch] text-[13px]",
              title && "mt-0.5 text-muted-foreground",
            )}
          >
            {children}
          </div>
        )}
      </div>
      {trailing}
    </div>
  );
}
