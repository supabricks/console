import { EyeIcon, EyeOffIcon } from "lucide-react";
import { IconButton } from "@/ui/icon-button";

export interface SecretToggleProps {
  readonly shown: boolean;
  readonly onShownChange: (shown: boolean) => void;
  // What the secret is, in the button's name: "password", "token".
  readonly name: string;
}

// The button that uncovers a secret and covers it again.
export function SecretToggle({ shown, onShownChange, name }: SecretToggleProps) {
  return (
    <IconButton
      data-slot="secret-toggle"
      label={shown ? `Hide ${name}` : `Show ${name}`}
      onClick={() => onShownChange(!shown)}
    >
      {shown ? <EyeOffIcon /> : <EyeIcon />}
    </IconButton>
  );
}
