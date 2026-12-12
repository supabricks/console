// What a FileDropzone takes, and why it would not take a file.

export interface FileRules {
  // The endings taken, each with its dot and in lower case: [".csv", ".tsv"].
  // Left out, any.
  readonly extensions?: readonly string[];
  // The most bytes a file may have.
  readonly maxBytes?: number;
}

// A size as a person says it. Binary units, as the service counts.
export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KiB", "MiB", "GiB", "TiB"];
  let size = bytes / 1024;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  // One decimal below ten, none above: 1.5 MiB, 48 MiB.
  const shown = size < 10 ? Math.round(size * 10) / 10 : Math.round(size);
  return `${shown} ${units[unit]}`;
}

// Why these files are not taken, or null if the one file is.
export function fileProblem(
  files: readonly { readonly name: string; readonly size: number }[],
  rules: FileRules,
): string | null {
  if (files.length === 0) return "That was not a file.";
  if (files.length > 1) return "One file at a time.";
  const file = files[0]!;
  const { extensions, maxBytes } = rules;
  if (extensions && !extensions.some((ending) => file.name.toLowerCase().endsWith(ending))) {
    return `${file.name} is not a file this takes.`;
  }
  if (file.size === 0) return `${file.name} is empty.`;
  if (maxBytes !== undefined && file.size > maxBytes) {
    return `${file.name} is ${fileSize(file.size)}. The most is ${fileSize(maxBytes)}.`;
  }
  return null;
}
