import { type ReactNode, useState } from "react";
import { Input } from "@/ui/input";
import { FormField } from "./form-field";
import { nameProblem } from "./name-rule";
import type { NameRule } from "./name-rule";

export interface NameFieldProps {
  readonly label: ReactNode;
  readonly value: string;
  readonly onChange: (value: string) => void;
  // What the name must be. Its words are the field's hint.
  readonly rule: NameRule;
  // The names that are in use, or a function that says whether one is.
  readonly taken?: readonly string[] | ((name: string) => boolean);
  // What to say of a name in use. Left out, "<name> already exists."
  readonly takenMessage?: (name: string) => ReactNode;
  // An error from the server, which is shown whatever the field thinks:
  // "A database called orders is being deleted."
  readonly error?: ReactNode;
  // Show what is wrong now, not after the field has been left: the page
  // sets it when its button is pressed with the field in error.
  readonly showProblem?: boolean;
  readonly tag?: ReactNode;
  readonly placeholder?: string;
  readonly autoFocus?: boolean;
  readonly disabled?: boolean;
  readonly className?: string;
}

// The name of a new thing, or a new name for an old one: an identifier with
// a rule, which must not be in use.
//
// The rule is always there in words. What is wrong is not said while the
// name is being typed, since half a name often breaks the rule: it is said
// once the field has been left, and from then on as the name changes.
export function NameField({
  label,
  value,
  onChange,
  rule,
  taken,
  takenMessage,
  error,
  showProblem = false,
  tag,
  placeholder,
  autoFocus,
  disabled,
  className,
}: NameFieldProps) {
  const [left, setLeft] = useState(false);
  const problem = nameProblem(value, rule, taken);
  const said =
    error ??
    (left || showProblem
      ? problem === "pattern"
        ? "The name does not follow this rule."
        : problem === "taken"
          ? (takenMessage?.(value) ?? `${value} already exists.`)
          : problem === "empty" && showProblem
            ? "Enter a name."
            : undefined
      : undefined);
  return (
    <FormField label={label} hint={rule.words} error={said} tag={tag} className={className}>
      {(field) => (
        <Input
          {...field.props}
          data-slot="name-field"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={() => setLeft(true)}
          placeholder={placeholder}
          // oxlint-disable-next-line jsx-a11y/no-autofocus
          autoFocus={autoFocus}
          disabled={disabled}
          // A name is not a word: nothing corrects or completes it.
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className="font-mono text-[0.8125rem]"
        />
      )}
    </FormField>
  );
}
