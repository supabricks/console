// What a name must be: the pattern the server checks, and the same rule in
// words.
export interface NameRule {
  readonly pattern: RegExp;
  // "Lowercase letters, digits and underscores, starting with a letter. Up
  // to 63 characters."
  readonly words: string;
}

// What is wrong with a name, or null when nothing is.
//   "empty"    nothing has been typed
//   "pattern"  it breaks the rule
//   "taken"    something else has it
export type NameProblem = "empty" | "pattern" | "taken" | null;

// The page decides with this whether its button can be pressed, and
// NameField whether to show an error, so the two cannot disagree.
export function nameProblem(
  value: string,
  rule: NameRule,
  taken: readonly string[] | ((name: string) => boolean) = [],
): NameProblem {
  if (value === "") return "empty";
  if (!rule.pattern.test(value)) return "pattern";
  const used = typeof taken === "function" ? taken(value) : taken.includes(value);
  return used ? "taken" : null;
}
