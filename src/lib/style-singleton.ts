// Replacement for the package react-style-singleton, which vite.config.ts
// aliases to this file.
//
// Radix locks page scrolling behind an open dialog, sheet, select or menu
// through react-remove-scroll, and that uses react-style-singleton to add a
// <style> element at run time. The console's policy (style-src 'self', with a
// nonce in the local profile only) refuses that element.
//
// A constructable stylesheet is built through the CSS object model, which the
// policy does not cover, so this works in both profiles without a nonce. The
// three exports and their behaviour are those of the original.
import { useEffect } from "react";

export function stylesheetSingleton() {
  let counter = 0;
  let sheet: CSSStyleSheet | null = null;
  return {
    add(css: string) {
      if (counter === 0) {
        sheet = new CSSStyleSheet();
        sheet.replaceSync(css);
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
      }
      counter++;
    },
    remove() {
      counter--;
      if (!counter && sheet) {
        const gone = sheet;
        document.adoptedStyleSheets = document.adoptedStyleSheets.filter(
          (adopted) => adopted !== gone,
        );
        sheet = null;
      }
    },
  };
}

export function styleHookSingleton() {
  const sheet = stylesheetSingleton();
  return (styles: string, isDynamic?: boolean) => {
    useEffect(() => {
      sheet.add(styles);
      return () => sheet.remove();
      // As in the original: applied again only when marked dynamic.
      // oxlint-disable-next-line react-hooks/exhaustive-deps
    }, [styles && isDynamic]);
  };
}

export function styleSingleton() {
  const useStyle = styleHookSingleton();
  return function Sheet({ styles, dynamic }: { styles: string; dynamic?: boolean }) {
    useStyle(styles, dynamic);
    return null;
  };
}
