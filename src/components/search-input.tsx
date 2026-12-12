import { useRef } from "react";
import { SearchIcon, XIcon } from "lucide-react";
import { cn } from "cn";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/ui/input-group";

export interface SearchInputProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
  // What is searched: "Filter databases". It is the field's accessible name,
  // and its placeholder unless another is given.
  readonly label: string;
  readonly placeholder?: string;
  // The width, mostly: "w-72".
  readonly className?: string;
}

// The field at the top of a list that narrows it as one types. While it
// holds something it has a button that empties it.
export function SearchInput({ value, onChange, label, placeholder = label, className }: SearchInputProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <InputGroup data-slot="search-input" className={cn("w-64", className)}>
      <InputGroupAddon>
        <SearchIcon aria-hidden="true" />
      </InputGroupAddon>
      <InputGroupInput
        ref={input}
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {value !== "" && (
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            size="icon-xs"
            aria-label="Clear"
            onClick={() => {
              onChange("");
              // The button goes away with the text; focus goes to the field.
              input.current?.focus();
            }}
          >
            <XIcon />
          </InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  );
}
