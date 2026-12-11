// What stands in for a secret. Its length says nothing of the secret's.
const MASK = "••••••••••••";

// The text as it is shown: with every occurrence of the secret covered,
// unless it is to be shown or there is none.
export function masked(text: string, secret: string | undefined, shown: boolean): string {
  return secret && !shown ? text.replaceAll(secret, MASK) : text;
}
