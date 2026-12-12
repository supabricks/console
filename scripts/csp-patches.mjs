// Build-time patches for dependencies that insert a <style> element, which
// the console's content security policy refuses in both profiles.
//
// Each patch must match its module exactly once. When an upgrade of the
// dependency changes that code, the build fails here with the name of the
// patch, instead of the console failing in the browser.
//
// The patches run in the production build. The development server and the
// unit tests bundle dependencies another way and skip them, which is
// harmless: there is no policy there. The rules sonner and Radix would
// insert are the ones src/ui/index.css already has, and CodeMirror inserts
// its own there in a <style> element, as it is written to.

export const PATCHES = [
  {
    // sonner adds its stylesheet to <head> when the module is first imported.
    // The same rules are a file of the package, sonner/dist/styles.css, which
    // src/ui/index.css imports.
    what: "sonner stylesheet insertion",
    file: /[\\/]sonner[\\/]dist[\\/]index\.mjs$/,
    find: /^__insertCSS\(".*"\);$/m,
    replace: "",
  },
  {
    // Radix Select renders a <style> that hides the scrollbar of its list.
    // The same rule is in src/ui/index.css.
    what: "Radix Select viewport style element",
    file: /[\\/]@radix-ui[\\/]react-select[\\/]dist[\\/]index\.mjs$/,
    find: /\/\* @__PURE__ \*\/ jsx\(\s*"style",\s*\{\s*dangerouslySetInnerHTML:\s*\{\s*__html:\s*`\[data-radix-select-viewport\][^`]*`\s*\},\s*nonce\s*\}\s*\)/,
    replace: "null",
  },
  {
    // Radix Scroll Area does the same for its viewport.
    what: "Radix Scroll Area viewport style element",
    file: /[\\/]@radix-ui[\\/]react-scroll-area[\\/]dist[\\/]index\.mjs$/,
    find: /\/\* @__PURE__ \*\/ jsx\(\s*"style",\s*\{\s*dangerouslySetInnerHTML:\s*\{\s*__html:\s*`\[data-radix-scroll-area-viewport\][^`]*`\s*\},\s*nonce\s*\}\s*\)/,
    replace: "null",
  },
  {
    // CodeMirror makes its rules at run time: the editor's theme, and what
    // its own parts need. Its style module puts them in a constructable
    // stylesheet when the editor is inside a shadow root, and in a <style>
    // element when it is in a document. With the first condition gone it
    // uses the stylesheet in a document too, which the policy allows: the
    // rules arrive through the CSS object model, as src/lib/style-singleton.ts
    // does for the scroll lock.
    what: "CodeMirror style module",
    file: /[\\/]style-mod[\\/]src[\\/]style-mod\.js$/,
    find: /if \(!root\.head && root\.adoptedStyleSheets && win\.CSSStyleSheet\)/,
    replace: "if (root.adoptedStyleSheets && win.CSSStyleSheet)",
  },
];

// The patched text of a module, the same text when no patch is for it, or an
// error when its patch does not match exactly once.
export function applyPatches(code, file, patches = PATCHES) {
  const patch = patches.find((candidate) => candidate.file.test(file));
  if (!patch) return { code, applied: null };
  const flags = patch.find.flags.includes("g") ? patch.find.flags : patch.find.flags + "g";
  const count = code.match(new RegExp(patch.find.source, flags))?.length ?? 0;
  if (count !== 1)
    throw new Error(
      `CSP patch "${patch.what}" matched ${count} times in ${file}; expected 1. ` +
        "The dependency changed: update the patch in scripts/csp-patches.mjs.",
    );
  return { code: code.replace(patch.find, patch.replace), applied: patch.what };
}

// The Vite plugin.
export function cspPatches(patches = PATCHES) {
  return {
    name: "console-csp-patches",
    enforce: "pre",
    apply: "build",
    transform(code, id) {
      const file = id.split("?")[0];
      let result;
      try {
        result = applyPatches(code, file, patches);
      } catch (error) {
        this.error(error.message);
      }
      return result.applied ? { code: result.code, map: null } : null;
    },
  };
}
