// Types of csp-patches.mjs, for vite.config.ts.
import type { Plugin } from "vite";

export interface Patch {
  what: string;
  file: RegExp;
  find: RegExp;
  replace: string;
}
export const PATCHES: Patch[];
export function applyPatches(
  code: string,
  file: string,
  patches?: Patch[],
): { code: string; applied: string | null };
export function cspPatches(patches?: Patch[]): Plugin;
