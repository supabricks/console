import { useEffect, useRef, useState } from "react";
import { CheckIcon, CopyIcon } from "lucide-react";
import { IconButton } from "@/ui/icon-button";
import { copyText } from "./copy-text";

export interface CopyButtonProps {
  // What is put on the clipboard.
  readonly text: string;
  // The button's name, which says what it copies: "Copy connection
  // string". Left out, "Copy".
  readonly label?: string;
  readonly className?: string;
}

// A button that copies. For a moment after it has, its icon is a tick; a
// toast says the same in words, and says so when the browser refused.
//
// It needs a TooltipProvider above it, which the app renders once.
export function CopyButton({ text, label = "Copy", className }: CopyButtonProps) {
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <IconButton
      data-slot="copy-button"
      data-copied={done ? "" : undefined}
      label={label}
      className={className}
      onClick={() => {
        void copyText(text).then((copied) => {
          if (!copied) return;
          setDone(true);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => setDone(false), 1200);
        });
      }}
    >
      {done ? <CheckIcon className="text-success" /> : <CopyIcon />}
    </IconButton>
  );
}
