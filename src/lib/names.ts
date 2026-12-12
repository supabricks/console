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

// ---- The rules, each written once ----
//
// Create and rename use the same one. Each is what the platform's API
// specification says at the pinned commit, or narrower, and a test holds
// them to it (src/api/rest/bounds.test.ts).

// A project, a database, a branch. The platform also takes capital letters
// and stores them as small ones; the console asks for the name as it will
// be kept, so that what is typed is what is listed.
const RESOURCE: NameRule = {
  pattern: /^[a-z0-9]([a-z0-9-]{0,38}[a-z0-9])?$/,
  words: "Lowercase letters, digits and hyphens, starting and ending with a letter or digit. Up to 40 characters.",
};

export const NAMES = {
  project: RESOURCE,
  database: RESOURCE,
  branch: RESOURCE,
  // A PostgreSQL role made in the console. The prefixes are the platform's
  // and PostgreSQL's own.
  role: {
    pattern: /^(?!pg_|sb_|supabricks_|neon|cloud_)[a-z_][a-z0-9_]{0,62}$/,
    words:
      "Lowercase letters, digits and underscores, starting with a letter or underscore. Up to 63 characters. Not starting with pg_, sb_, supabricks_, neon or cloud_.",
  },
  // A table or a column an import makes: a PostgreSQL identifier, which is
  // quoted, so anything of the length will do.
  identifier: {
    pattern: /^[^\p{Cc}]{1,63}$/u,
    words: "Up to 63 characters.",
  },
  backup: {
    pattern: /^[^\p{Cc}]{1,64}$/u,
    words: "Up to 64 characters.",
  },
  // A SQL file or a notebook saved in a governed project. The rule is the
  // platform's source, which the specification does not have.
  source: {
    pattern: /^[A-Za-z0-9_. -]{1,128}$/,
    words: "Letters, digits, spaces, underscores, hyphens and full stops. Up to 128 characters.",
  },
  // A saved query's title.
  savedQuery: {
    pattern: /^(?=[^\p{Cc}]{1,120}$).*\S/u,
    words: "Up to 120 characters, and not only spaces.",
  },
} as const satisfies Record<string, NameRule>;

export type NameKind = keyof typeof NAMES;
