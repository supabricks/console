// Every story of the catalogue as a plain page, without Storybook's own
// interface, which cannot run under the console's content security policy.
//
// tests/stories builds this page, serves it with the contract server under
// each profile's rules, and opens every story in Chrome. A component that
// adds a <style> element, an inline style attribute the policy refuses, or a
// request to another origin fails there.
//
//   index.html             the list of story ids, as JSON in <pre id="stories">
//   index.html#<story id>  that story, rendered and played
//
// When the story has finished, <body data-story> is "done", or "failed" with
// the reason in <pre id="failure">.
import { composeStories } from "@storybook/react-vite";
import "./policy.css";

type Composed = ReturnType<typeof composeStories>;
type ComposedStory = Composed[keyof Composed] & {
  run(context: { canvasElement: HTMLElement }): Promise<void>;
};

const modules = import.meta.glob<Record<string, unknown>>("../../src/**/*.stories.tsx", {
  eager: true,
});

// The id Storybook gives a story: its title in lower case, then its export
// name split into words, each with "-" for whatever is not a letter or a
// digit. "Primitives/DropdownMenu" and "LongItems" make
// "primitives-dropdownmenu--long-items".
const dashed = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const words = (name: string) =>
  name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z])([A-Z][a-z])/g, "$1 $2");

const stories = new Map<string, ComposedStory>();
for (const module of Object.values(modules)) {
  const title = (module["default"] as { title: string }).title;
  const composed = composeStories(module as Parameters<typeof composeStories>[0]);
  for (const [name, story] of Object.entries(composed))
    stories.set(`${dashed(title)}--${dashed(words(name))}`, story as ComposedStory);
}

const root = document.getElementById("root")!;
const id = decodeURIComponent(location.hash.slice(1));

function show(element: string, name: string, text: string) {
  const node = document.createElement(element);
  node.id = name;
  node.textContent = text;
  document.body.append(node);
}

async function main() {
  if (!id) {
    show("pre", "stories", JSON.stringify([...stories.keys()].sort()));
    return;
  }
  const story = stories.get(id);
  if (!story) throw new Error(`no story ${id}`);
  await story.run({ canvasElement: root });
}

main().then(
  () => {
    document.body.dataset["story"] = "done";
  },
  (error: unknown) => {
    show("pre", "failure", error instanceof Error ? (error.stack ?? error.message) : String(error));
    document.body.dataset["story"] = "failed";
  },
);

// A story is chosen when the page loads.
window.addEventListener("hashchange", () => location.reload());
