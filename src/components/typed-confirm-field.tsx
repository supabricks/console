import { Input } from "@/ui/input";
import { FormField } from "./form-field";

export interface TypedConfirmFieldProps {
  // The name to be typed.
  readonly name: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly disabled?: boolean;
  readonly className?: string;
}

// The field of a confirmation that asks for a name to be typed, so that
// the thing removed is the thing meant. Compare with `confirmsName`.
export function TypedConfirmField({ name, value, onChange, disabled, className }: TypedConfirmFieldProps) {
  return (
    <FormField
      className={className}
      label={
        <span className="leading-snug font-normal">
          Type <span className="font-mono text-[0.8125rem] font-medium break-all select-all">{name}</span> to confirm
        </span>
      }
    >
      {(field) => (
        <Input
          {...field.props}
          data-slot="typed-confirm"
          value={value}
          disabled={disabled}
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className="font-mono text-[0.8125rem]"
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </FormField>
  );
}
