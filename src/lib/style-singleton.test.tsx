import { render } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { styleSingleton, stylesheetSingleton } from "./style-singleton";

// jsdom has no constructable stylesheets, so the test supplies the two things
// the module uses. Chrome's own are exercised by tests/stories, where every
// overlay is opened under the console's policy.
class FakeSheet {
  css = "";
  replaceSync(css: string) {
    this.css = css;
  }
}
let adopted: FakeSheet[] = [];

beforeEach(() => {
  adopted = [];
  vi.stubGlobal("CSSStyleSheet", FakeSheet);
  Object.defineProperty(document, "adoptedStyleSheets", {
    configurable: true,
    get: () => adopted,
    set: (sheets: FakeSheet[]) => {
      adopted = sheets;
    },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document, "adoptedStyleSheets");
});

test("adds one stylesheet for any number of users and removes it with the last", () => {
  const singleton = stylesheetSingleton();
  singleton.add("body { overflow: hidden }");
  singleton.add("ignored: the first user's rules stay");
  expect(adopted.map((sheet) => sheet.css)).toEqual(["body { overflow: hidden }"]);
  singleton.remove();
  expect(adopted).toHaveLength(1);
  singleton.remove();
  expect(adopted).toHaveLength(0);
});

test("leaves the page's other adopted stylesheets alone", () => {
  const other = new FakeSheet();
  adopted = [other];
  const singleton = stylesheetSingleton();
  singleton.add("a {}");
  expect(adopted).toHaveLength(2);
  singleton.remove();
  expect(adopted).toEqual([other]);
});

test("the component applies its rules while it is mounted, without a style element", () => {
  const Sheet = styleSingleton();
  const view = render(<Sheet styles="body { overflow: hidden }" />);
  expect(adopted.map((sheet) => sheet.css)).toEqual(["body { overflow: hidden }"]);
  expect(document.querySelectorAll("style")).toHaveLength(0);
  view.unmount();
  expect(adopted).toHaveLength(0);
});

test("two mounted components share the stylesheet", () => {
  const Sheet = styleSingleton();
  const first = render(<Sheet styles="a {}" />);
  const second = render(<Sheet styles="a {}" />);
  expect(adopted).toHaveLength(1);
  first.unmount();
  expect(adopted).toHaveLength(1);
  second.unmount();
  expect(adopted).toHaveLength(0);
});
