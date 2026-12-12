# ui

Primitives and the token stylesheet. No product vocabulary
and no data fetching. See [the source layout](../README.md).

## Token stylesheet

[`index.css`](index.css) holds the colours, fonts and radius of the console
and maps them to Tailwind utilities, so `bg-card`, `text-muted-foreground`,
`text-oltp` and `border-warning/50` resolve to the tokens. The dark theme is
the class `dark` on `<html>`.

`src/app/main.tsx` imports it.

Four rules keep it within the console's content security policy:

- **Fonts are files.** Hanken Grotesk Variable and JetBrains Mono Variable
  come from the `@fontsource-variable` packages as `.woff2` files of the
  build. `vite.config.ts` stops the build from inlining the small subsets as
  `data:` URLs, which `font-src 'self'` refuses, and `npm run check:build`
  fails if one is inlined.
- **No style is added at run time.** Everything is in the static stylesheet.
- **No library adds a `<style>` element either.** Three would, and the build
  changes each one (see [Primitives](#primitives)).
- **Tailwind reads class names from the console's source folders only** (`app`,
  `components`, `features`, `lib`, `ui`). A class name used anywhere else
  produces no rule.

Both font packages and Tailwind are runtime dependencies, so release assembly
copies their licence files (SIL Open Font License 1.1 for the fonts, MIT for
Tailwind, whose reset is part of the stylesheet).

## Primitives

A primitive is one file, `name.tsx`, with its stories in `name.stories.tsx`
and its behaviour tests in `name.test.tsx`. They start from the prototype's
components, which are [shadcn/ui](https://github.com/shadcn-ui/ui) sources
over [Radix](https://www.radix-ui.com) (MIT, see
[`licenses`](../../licenses/README.md)), and keep its class names, so a
primitive looks here as it does in the prototype.

| Primitive | What it is |
| --- | --- |
| [`button.tsx`](button.tsx) | `Button`: six variants, eight sizes, `asChild` to give the look to a link |
| [`dialog.tsx`](dialog.tsx) | `Dialog` and its parts: a modal dialog with a title, a description and a footer |
| [`select.tsx`](select.tsx) | `Select` and its parts: one choice from a list, with groups and labels |
| [`input.tsx`](input.tsx) | `Input`: a one-line field of any type |
| [`textarea.tsx`](textarea.tsx) | `Textarea`: a field of several lines that grows with its content |
| [`label.tsx`](label.tsx) | `Label`: the visible name of a field or a control |
| [`checkbox.tsx`](checkbox.tsx) | `Checkbox`. `checked="indeterminate"` shows a dash, for one that stands for several things of which some are chosen |
| [`switch.tsx`](switch.tsx) | `Switch`: on or off, in two sizes |
| [`radio-group.tsx`](radio-group.tsx) | `RadioGroup` and `RadioGroupItem`: one choice from a few |
| [`slider.tsx`](slider.tsx) | `Slider`: one value or a range. `aria-label` names the thumb, `thumbLabels` each thumb of a range |
| [`input-group.tsx`](input-group.tsx) | `InputGroup` and its parts: a field with text, icons or buttons inside its border |
| [`badge.tsx`](badge.tsx) | `Badge`: a short label in six variants, `asChild` to make it a link |
| [`alert.tsx`](alert.tsx) | `Alert` with a title, a description and an action. It is announced when it appears |
| [`card.tsx`](card.tsx) | `Card` and its parts, in two sizes |
| [`table.tsx`](table.tsx) | `Table` and its parts: a plain HTML table in a container that scrolls sideways |
| [`breadcrumb.tsx`](breadcrumb.tsx) | `Breadcrumb` and its parts: a navigation landmark with links and the current page |
| [`progress.tsx`](progress.tsx) | `Progress`: a bar for a known amount, or indeterminate without a value |
| [`separator.tsx`](separator.tsx) | `Separator`: a line, decoration unless `decorative={false}` |
| [`skeleton.tsx`](skeleton.tsx) | `Skeleton`: a pulsing block that holds the place of loading content |
| [`tabs.tsx`](tabs.tsx) | `Tabs` and its parts, in a filled and a line style, horizontal or vertical |
| [`toggle.tsx`](toggle.tsx) | `Toggle`: a button that stays pressed |
| [`toggle-group.tsx`](toggle-group.tsx) | `ToggleGroup` and `ToggleGroupItem`: one choice or several, joined with `spacing={0}` |
| [`collapsible.tsx`](collapsible.tsx) | `Collapsible` and its parts: content that a button shows and hides |
| [`tooltip.tsx`](tooltip.tsx) | `Tooltip` and its parts. The app wraps its pages in one `TooltipProvider` |
| [`scroll-area.tsx`](scroll-area.tsx) | `ScrollArea` and `ScrollBar`: a region with the console's own scrollbars |
| [`popover.tsx`](popover.tsx) | `Popover` and its parts: a small panel beside its trigger. Give `PopoverContent` an `aria-label`: it is a dialog and needs a name |
| [`dropdown-menu.tsx`](dropdown-menu.tsx) | `DropdownMenu` and its parts: actions, checkbox and radio items, labels, shortcuts and submenus |
| [`sheet.tsx`](sheet.tsx) | `Sheet` and its parts: a modal panel from an edge of the window |
| [`command.tsx`](command.tsx) | `Command` and its parts: a search field over a list of options, and `CommandDialog`, the same in a dialog. Give `Command` a `label`: it names the field |
| [`sonner.tsx`](sonner.tsx) | `Toaster`: where toasts appear. The app renders one |
| [`toast.ts`](toast.ts) | `toast()`, which shows a toast. The rest of the console imports it from here, not from the package |
| [`sidebar.tsx`](sidebar.tsx) | `SidebarProvider`, `Sidebar` and its parts: the collapsible column of the shell, with `SidebarInset` for the page beside it. Ctrl+B or Cmd+B toggles it. In a window narrower than 768 pixels it is a sheet |
| [`icon-button.tsx`](icon-button.tsx) | `IconButton`: a button that shows only an icon. Its required `label` is its accessible name and its tooltip |
| [`chip.tsx`](chip.tsx) | `Chip`: a small marker beside a name ("default", "in use"), or a short identifier such as a group |
| [`count-badge.tsx`](count-badge.tsx) | `CountBadge`: a count of things that need attention, as a pill. Nothing for zero, "99+" above its maximum |

These are all the primitives of the prototype. The last three are not in it
as components: it writes them out in place each time, and they are gathered
here.

Use `IconButton` for every button that shows only an icon, and not a `Button`
with an `aria-label`: the tooltip gives a sighted user the same name.

A `Dialog` or a `Sheet` is opened by its trigger. Radix returns focus to the
trigger when it closes; one opened by state alone leaves focus on the page's
body. Give its content the handlers of
[`use-return-focus.ts`](use-return-focus.ts), as `CommandDialog` and the
narrow `Sidebar` do.

An `IconButton`, and a button of the `Sidebar` that takes a `tooltip`, need a
`TooltipProvider` above them, which the app renders once.

Differences from the prototype, all for accessibility:

- `Slider` puts its `aria-label` on the thumb, which has the role `slider`.
  The prototype put it on the track around it, which left the thumb unnamed.
- An addon of `InputGroup` is not a group of its own. Only the `InputGroup`
  has the role `group`.
- `Progress` passes its value on, so it is announced as "64%" and not as
  indeterminate.
- A `Table` wider than its place can be focused while it overflows, so the
  arrow keys scroll it. A table that fits adds no stop to the Tab order.
- The current page of a `Breadcrumb` is text with `aria-current="page"`, not
  a disabled link.
- `Tabs` and `ToggleGroup` pass their orientation on, so the up and down
  arrows move through a vertical one. The prototype only styled it.
- A `ScrollArea` with more than fits can be focused and is named, like a
  `Table`.
- An inactive tab uses the secondary text colour in both themes. In the light
  theme the prototype's colour was just under the contrast minimum on the
  filled tab list (4.45 to 1, where 4.5 is required).
- The field of a `Command` says which option is highlighted from the start
  and as a search narrows the list. The library says so only after an arrow
  key, so a screen reader did not hear the option Enter would choose.
- `CommandDialog` keeps its hidden title and description inside the dialog.
  The prototype rendered them in the page, where they were read while the
  dialog was closed. It also returns focus to what opened it.
- `CommandSeparator` is decoration without a role. A list of options may not
  contain a separator.
- `SidebarTrigger` says whether the sidebar is expanded (`aria-expanded`).
- The tooltip of a `SidebarMenuButton` exists only while the sidebar is
  collapsed to its icons. The prototype kept a hidden one otherwise. In the
  narrow sidebar that took the first Escape, so closing it needed two, and
  everywhere it repeated the button's name to a screen reader.
- The narrow `Sidebar` returns focus to what opened it.
- The destructive `Badge` has a lighter tint in the dark theme (15 percent,
  not 20). On a sheet or a popover, which are lighter than the page, the
  prototype's was 4.28 to 1; it is now 4.66.
- The destructive `Button` has one tint in both themes (10 percent, and 15
  under the pointer). On a dialog's footer the prototype's stronger ones
  took its text to 4.23 to 1 in the dark theme and, under the pointer, to
  4.45 in the light one. The accessibility check does not see this through
  a dialog's overlay; `tests/stories/dialogs.spec.ts` measures it.
- An `IconButton` is a plain button unless it is given a `type`. As a
  submit button, which is what a button in a form is by default, the one
  that shows a secret sent the form it was in.
- The number in a `CountBadge` is dark in the dark theme. The prototype's
  white on that theme's lighter red is under the contrast minimum (2.8 to 1,
  where 4.5 is required).

Others, not for accessibility:

- `SidebarProvider` writes no cookie. The prototype kept the collapsed state
  in one; the console keeps no state in the browser, and its lint rules and
  tests refuse a cookie. A caller that wants to keep the state controls it
  with `open` and `onOpenChange`.
- The narrow `Sidebar` is 18rem wide, as its own constant says. In the
  prototype the `Sheet`'s width won, and it was three quarters of the window.
- `SidebarMenuSkeleton` takes a `width`, so that a story is the same picture
  each time. Left out, the width is random as before. Its lines are in the
  sidebar's accent colour: the prototype's were in the page's muted colour,
  which in the light theme is the sidebar's background, so they could not be
  seen.

Two more: `Toaster` takes its theme from the console's theme store
([`src/lib/theme.ts`](../lib/theme.ts)) in place of `next-themes`, and its
toasts are in the console's typeface. `sonner` sets a system font, which the
prototype left in place.

Supporting files:

- [`toggle-variants.ts`](toggle-variants.ts): the look of a toggle, which
  `Toggle` and `ToggleGroupItem` share.
- [`use-overflows.ts`](use-overflows.ts): whether an element's content is
  larger than the element. `Table` and `ScrollArea` use it.
- [`sidebar-context.ts`](sidebar-context.ts): `useSidebar()`, the state of
  the `Sidebar` for a component inside its provider.
- [`use-mobile.ts`](use-mobile.ts): whether the window is narrower than 768
  pixels. The `Sidebar` uses it.
- [`use-return-focus.ts`](use-return-focus.ts): returns focus when a dialog
  or a sheet that was opened by state closes.
- [`variants.css`](variants.css): the state variants the class names use
  (`data-open:`, `data-checked:` and so on), copied from shadcn/ui.
- `tw-animate-css` gives the enter and exit animations (`animate-in`,
  `fade-in-0`, `zoom-in-95`). It is a stylesheet and adds no script.
- `cn` merges class names, so a `className` from the caller replaces the
  conflicting class of the primitive.

### Libraries that would add a `<style>` element

The policy refuses a `<style>` element added at run time in both profiles: the
governed profile has no nonce at all, and the local profile's nonce is not
known to a script. Five things add one, and the build replaces each:

| What | Why it adds one | What the build does |
| --- | --- | --- |
| `react-style-singleton`, through `react-remove-scroll` | Locks the page's scrolling behind a dialog, a sheet, a select or a menu | `vite.config.ts` aliases the package to [`src/lib/style-singleton.ts`](../lib/style-singleton.ts), which uses a constructable stylesheet. The policy does not cover those |
| Radix Select | Hides the scrollbar of its list | [`scripts/csp-patches.mjs`](../../scripts/csp-patches.mjs) removes the element; the rule is at the end of `index.css` |
| Radix Scroll Area | Hides the scrollbar of its viewport | The same |
| CodeMirror, through `style-mod` ([`CodeEditor`](../components/code-editor.tsx)) | Makes the editor's rules at run time, and puts them in a `<style>` element unless the editor is in a shadow root | `scripts/csp-patches.mjs` takes out that condition, so the rules go to a constructable stylesheet in a document too |
| `sonner` | Adds its whole stylesheet when it is first imported | `scripts/csp-patches.mjs` removes the call; `index.css` imports the same rules from the package's `dist/styles.css`. A test compares the two, so an upgrade that changes one and not the other fails |

Each patch must match its module exactly once, in the build and in
`npm run test:checks`, so an upgrade that changes the code fails there and not
in a browser. `npm run test:stories` then opens every story under each
profile's policy and fails on a refused style, or on any `<style>` element at
all ([`tests`](../../tests/README.md#stories-under-the-policy)).

Adding a library that renders overlays, toasts or editors means running its
stories through that test before anything else.

### A story that opens something

A story of an overlay opens it in its `play` function and waits until it is
visible, so that the screenshot, the accessibility check and the policy test
all see it open:

```tsx
export const Open: Story = {
  render: () => <Example />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button"));
    const dialog = await within(document.body).findByRole("dialog");
    await waitFor(() => expect(dialog).toBeVisible());
  },
};
```

## Earlier design pass

[`tokens.css`](tokens.css) and [`fonts/`](fonts/) (IBM Plex) belong to the
earlier [design system](../../docs/design-system.md). Only its
[reference page](../../docs/design-system/README.md) reads them. The console
does not use them, they are not in any build, and they go when those documents
are retired.
