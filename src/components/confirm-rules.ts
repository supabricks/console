// Whether what was typed is the name asked for. Spaces around it are let
// pass, since a name that was copied often brings one; its case is not.
export function confirmsName(typed: string, name: string): boolean {
  return name.length > 0 && typed.trim() === name;
}
