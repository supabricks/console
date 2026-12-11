import { useId, useState } from "react";
import { cn } from "cn";
import { CopyButton } from "./copy-button";
import { masked } from "./masked";
import { SecretToggle } from "./secret-toggle";

export interface CopyFieldProps {
  // What the value is: "Connection string". Shown above it, and in the
  // name of its copy button.
  readonly label: string;
  readonly value: string;
  // The part of the value that is a secret. It is covered until it is
  // shown; copying always copies the whole value.
  readonly secret?: string;
  // What the secret is, in its button's name. Left out, "password".
  readonly secretName?: string;
  // Not in the monospaced face: for a value that is words.
  readonly plain?: boolean;
  readonly className?: string;
}

// A value somebody copies: a connection string, an address, a key. It is
// on one line, cut short where it does not fit; the copy is the whole.
//
// It needs a TooltipProvider above it, which the app renders once.
export function CopyField({
  label,
  value,
  secret,
  secretName = "password",
  plain = false,
  className,
}: CopyFieldProps) {
  const [shown, setShown] = useState(false);
  const id = useId();
  const covered = Boolean(secret) && !shown;
  return (
    <div data-slot="copy-field" className={cn("min-w-0", className)}>
      <div id={id} className="mb-1 text-[0.8125rem] text-muted-foreground">
        {label}
      </div>
      <div
        // The buttons belong with the value they act on.
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="group"
        aria-labelledby={id}
        className="flex items-center gap-1 rounded-md border bg-muted/50 py-1 pr-1 pl-3"
      >
        <code
          data-slot="copy-field-value"
          // The whole of a value that is cut short, unless part is covered.
          title={covered ? undefined : value}
          className={cn("min-w-0 flex-1 truncate text-[0.8125rem]", plain && "font-sans")}
        >
          {masked(value, secret, shown)}
        </code>
        {secret && <SecretToggle shown={shown} onShownChange={setShown} name={secretName} />}
        <CopyButton text={value} label={`Copy ${label.toLowerCase()}`} />
      </div>
    </div>
  );
}
