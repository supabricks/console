# components

Patterns built only from `ui/`. No product vocabulary and no data fetching. See
[the source layout](../README.md).

A pattern takes values, slots and callbacks. It does not know what a database
or a pipeline is, and it does not fetch: the feature that uses it does. State
that matters outside it (which tab, which row, open or closed) is given to it
and reported back, not kept inside.

Each pattern has stories in the catalogue under "Patterns", in both themes,
and tests beside it.

## Page furniture

What a padded page is assembled from.

| File | What it gives |
| --- | --- |
| [`page-header.tsx`](page-header.tsx) | `PageHeader`: the page's `h1`, with an optional status, description, row of facts and actions. Every padded page starts with one |
| [`section.tsx`](section.tsx) | `Section`: a titled group. The title sits on the page and the content in a box; `flush` is for a table that fills the box. `SectionStack`: the sections of a page, one under another |
| [`stat.tsx`](stat.tsx) | `StatStrip`, `Stat` and `Sparkline`: the figures at the top of a page, side by side |
| [`route-tabs.tsx`](route-tabs.tsx) | `RouteTabs`: the tabs under a page header, each one an address. [`route-tab.ts`](route-tab.ts) has the `RouteTab` type and `resolveRouteTab` |
| [`callout.tsx`](callout.tsx) | `Callout`: a message set apart from the page, in a tone, with at most one action. Variants `inline`, `banner`, `strip` and `note` |
| [`empty.tsx`](empty.tsx) | `Empty`: what stands in a place with nothing in it yet. `compact` for inside a `Section` |
| [`detail-sheet.tsx`](detail-sheet.tsx) | `DetailSheet` and `DetailSheetSection`: the details of one row of a list, in a sheet at the right, with a title, facts, sections and a footer |
| [`master-detail.tsx`](master-detail.tsx) | `MasterDetail`: a short list at the left and the details of the chosen item at the right |
| [`use-last-present.ts`](use-last-present.ts) | `useLastPresent`: the value, or the last one there was, so that a sheet keeps its content while it closes |
| [`setting-row.tsx`](setting-row.tsx) | `SettingList` and `SettingRow`: settings as rows, a label at the left and a value or control at the right |
| [`danger-zone.tsx`](danger-zone.tsx) | `DangerZone` and `DangerAction`: the last section of a settings page, for what cannot be undone |
| [`form-summary.tsx`](form-summary.tsx) | `FormWithSummary` and `FormSummaryAside`: a long form with a summary of what it will do beside it |
| [`wizard.tsx`](wizard.tsx) | `WizardFrame`, `Stepper` and `WizardFooter`: a task done in steps, on a page of its own |
| [`page-states.tsx`](page-states.tsx) | `PageLoading`, `PageError`, `NotFound` and `Unavailable`: what a page shows in place of its content |

## The workbench

The frame of a full-bleed page that is a tool, not a document.

| File | What it gives |
| --- | --- |
| [`workbench-layout.tsx`](workbench-layout.tsx) | `WorkbenchLayout`: a side pane, a main pane and an optional bottom pane, resized by the lines between them. `PaneHeader`: the strip at the top of a pane |
| [`resize-handle.tsx`](resize-handle.tsx) | `ResizeHandle`: the line between two panes, dragged or moved with the arrow keys |

- **The workbench fills its parent**, which must be a flex column with a
  height: the shell's content area. Each pane scrolls for itself and the page
  does not. Give a pane's scrolling part `min-h-0 flex-1 overflow-y-auto`.
- **The sizes of the panes are the page's state**, in pixels, so that the
  page can keep them. `onSizeChange` is called once when a drag ends, and for
  each key press, not for every pixel of a drag.
- **A pane never takes the main pane's room.** The main pane keeps 320 pixels
  of width and 120 of height whatever the sizes say.
- **Without room for the side pane beside the main one, it sits above it**
  and cannot be resized. That is decided by the workbench's own width.
- **The lines are separators with a value.** The arrow keys move them 16
  pixels, with Shift 64, and Home and End go to the least and the most.
- **`ResizeHandle` adds no `<style>` element and needs no library**, which
  is why it is written here: the usual libraries for this set the pointer's
  shape through a style element, which the console's policy refuses.

## Showing data

| File | What it gives |
| --- | --- |
| [`data-table.tsx`](data-table.tsx) | `DataTable`: a list of things of one kind (databases, jobs, keys, runs), with what to show while it loads, when it failed, when there are none and when a filter hides them all |
| [`list-toolbar.tsx`](list-toolbar.tsx) | `ListToolbar`: the row above a list: a search field, filters, how many are shown, and what is done with the whole list |
| [`search-input.tsx`](search-input.tsx) | `SearchInput`: the field that narrows a list as one types, with a button that empties it |
| [`row-actions.tsx`](row-actions.tsx) | `RowActions`: what can be done to one row: at most one button, and the rest in a menu |
| [`pager.tsx`](pager.tsx) | `Pager`: which rows of a long list are shown, and the way to the page before and after |
| [`key-value-list.tsx`](key-value-list.tsx) | `KeyValueList`, `KeyValue`: labels with their values, as a grid, side by side, or one to a ruled row |
| [`row-list.tsx`](row-list.tsx) | `RowList`, `RowListItem`: ruled rows of "when and what" or "what and where", which can be links |
| [`timeline.tsx`](timeline.tsx) | `Timeline`, `TimelineItem`: things in the order they happen, joined by a line: the steps of something running, or events |
| [`meter.tsx`](meter.tsx) | `Meter`: how much of something limited is used, as a thin bar with an optional mark |
| [`slot-meter.tsx`](slot-meter.tsx) | `SlotMeter`: capacity that comes in whole units, one block to a unit |
| [`stacked-bar.tsx`](stacked-bar.tsx) | `StackedBar`: one whole split into parts, with an optional legend |
| [`metric-chart.tsx`](metric-chart.tsx) | `MetricChart`: a panel of how one measure moved over time: its title, its figure now, and an area or line chart. It is Recharts |
| [`status-badge.tsx`](status-badge.tsx), [`status.ts`](status.ts) | `StatusBadge`: the state of a thing, as a word with a mark. `STATUSES` is the one list of the console's status words, each with its colour and mark |
| [`severity-badge.tsx`](severity-badge.tsx) | `SeverityBadge`: how serious an alert is, as a word with a square |
| [`copy-button.tsx`](copy-button.tsx) | `CopyButton`: a button that copies, and shows a tick for a moment when it has |
| [`copy-field.tsx`](copy-field.tsx) | `CopyField`: a labelled value on one line, with its copy button and a cover for its secret part |
| [`code-block.tsx`](code-block.tsx) | `CodeBlock`: code to copy, in the editor's colours, with a cover for its secret part |
| [`snippet-tabs.tsx`](snippet-tabs.tsx) | `SnippetTabs`: the same thing for several languages or tools, one to a tab, sharing one secret |
| [`masked.ts`](masked.ts), [`secret-toggle.tsx`](secret-toggle.tsx) | What the last three share: the cover and the button that lifts it |
| [`tree.tsx`](tree.tsx) | `Tree`: things inside things, from data: branches that open, rows that can be chosen, a filter, counts, and children loaded when a branch is opened |
| [`flow-diagram.tsx`](flow-diagram.tsx) | `FlowDiagram`, `FlowNode`, `FlowEdge`: what feeds what, as nodes and the edges between them |
| [`data-grid.tsx`](data-grid.tsx) | `DataGrid`: rows and columns of values as the server returned them: the rows of a table, the result of a query, a sample. Read-only, or reporting edits |
| [`copy-text.ts`](copy-text.ts) | `copyText`: puts text on the clipboard and says so in a toast, or says that the browser refused |
| [`code-editor.tsx`](code-editor.tsx) | `CodeEditor`: a place to write SQL, Python or plain text. It is CodeMirror in the console's colours |
| [`code-view.tsx`](code-view.tsx) | `CodeView`: code to read, in the editor's colours and without an editor |
| [`code-language.ts`](code-language.ts) | The grammars and the token colours that the two share, and `highlightTokens` |

- **A `DataTable` is for resources and a `DataGrid` for data.** The table's
  cells are whatever the page renders (a name, a badge, buttons); the grid's
  are values, with a cell to move through by keyboard.
- **A `DataTable` always knows what to show without rows.** `empty` is
  required: what to say when there are none yet, usually a compact `Empty`
  with the action that adds the first. Give `filteredEmpty` only while a
  filter is on: it says which filter and clears it. `state` is `loading`
  (placeholder rows, and the table is busy) or `error` (an alert in place of
  the rows, with "Try again" when `onRetry` is given).
- **The table does not sort, filter or page.** `sort` is what the header
  shows and `onSortChange` what was asked for: ascending, then descending,
  then `null` for the list's own order. A list paged by the server and a
  short one in memory use it the same way.
- **Every column has a heading.** A column of buttons has one for a screen
  reader only: `<span className="sr-only">Actions</span>`.
- **Rows that open something take `onRowClick`.** A click anywhere in the
  row chooses it, and the first column's cell becomes a button so the
  keyboard can too. A click on a link, a button or a menu in the row is not
  a click on the row, and neither is the end of selecting text: no
  `stopPropagation` in a cell. `selectedRowId` marks the row whose details
  are open beside the table.
- **`toolbar` and `footer` are the table's**: a `ListToolbar` above, a
  `Pager` or a note under the rows. A `flush` table has no box of its own
  and goes inside a flush `Section`.
- **`ListToolbar`'s `count` is a status**: a screen reader says the new
  count when a filter changes it. Its children wrap where there is no room.
- **`SearchInput`'s `label` is its accessible name** and its placeholder.
  A placeholder alone names nothing once something is typed.
- **`RowActions`'s `label` says whose actions they are**: "Actions for
  checkout". Its children are `DropdownMenuItem`s.
- **A `Pager` has a place and two directions, not page numbers**: a list
  read with a cursor has no page count, and sometimes no total. Leave out
  `onPrevious` or `onNext` where there is no page that way.
- **A `KeyValueList` has three layouts.** `grid` (the default) is a column
  of labels and a column of values, for a sheet or a card. `inline` sets the
  pairs side by side and wraps them, for under a page's title. `rows` gives
  each pair a ruled row and the labels one width (`labelWidth`), for a
  review step; `flush` takes its box away inside a flush `Section`.
- **A value that is missing is said in words** ("None", "Never"), not with
  a dash. `mono` is for identifiers, paths and revisions.
- **A `RowList` is for reading, a `DataTable` for acting.** A row has a
  title and may have something leading it (a time, an icon), a sub-line and
  something at its end. With `href` the whole row is one link. `leadWidth`
  gives the leads one width, so that times of different lengths leave the
  text in one column. `truncate` cuts a name short on one line; without it
  the text wraps.
- **A `TimelineItem`'s `state` is `done`, `active`, `failed`, `pending` or
  `event`.** The first four are the steps of something that runs; the mark
  shows the state and a screen reader hears it in words, and the step in
  progress is the current one. An `event` (the default) is something that
  happened, with a small dot. `error` is the server's message, shown as it
  was written. A `Progress` bar goes in as a child, with its own name.
- **A `Meter` is a measure and `Progress` is a task.** The meter has the
  `meter` role, a name (`label`) and its measure in words (`valueText`:
  "18.2 GB of 200 GB"), which a screen reader hears in place of a
  percentage. `hideLabel` leaves the bar alone beside a figure that already
  says it.
- **A meter's `threshold` is a mark on its scale and what the mark means.**
  At or past it the bar takes the danger colour, a warning sign appears
  beside the measure, and the words are added to what is read out: the
  state is never said by colour alone.
- **A `SlotMeter` is for capacity in whole units**: session slots, seats.
- **A `StackedBar`'s name says every part**, with its amount and its share
  of the whole; the pointer on a part says the same. The tooltips are an
  extra: give `legend`, or say the amounts beside the bar. `max` is the size
  of the whole when the parts do not fill it. A part of nothing is not
  drawn, and a part too small to see is drawn two pixels wide.
- **A colour belongs to what is measured, not to its place in a list.**
  PostgreSQL is `var(--oltp)` and the analytical engine `var(--olap)` on
  every bar and chart, so a filter that removes one does not repaint the
  other. Steps of one hue (`color-mix`) are for parts of one kind.
- **A `MetricChart` has one or two series.** The two engines' colours are
  told apart by people with colour blindness, in both themes. The third,
  fourth and fifth chart colours are not, in the dark theme, so a chart of
  three series needs the palette changed first.
- **Every value of a chart can be read without the pointer.** The pointer
  finds the nearest moment and reads out every series there; the chart
  takes focus and the arrow keys do the same; and the values are in a table
  for a screen reader. Two or more series have a legend.
- **A chart's title says what it shows and over what time**: "Lag behind
  PostgreSQL, last hour". `value` is the figure it leads with. `target` is
  a line at a value that matters, named beside the figure.
- **The value axis starts at nothing** and has round marks; large values
  are written short on the axis ("1.5M") and in full in the readout.
- **With fewer than two points a chart says so** and keeps its height, so
  the page does not move when the data arrives.
- **A status is always a word.** `<StatusBadge status="suspended" />` shows
  the word with the colour and mark `STATUSES` gives it; a word that is not
  in the list does not compile, and `isStatusName` checks one that comes
  from a server. Children replace the word ("Suspended after 5 minutes
  idle"). A state that is not in the list takes a `tone` and its own words.
- **A status's mark is a dot, a ring or a pulsing dot**: at work or done, at
  rest or not begun, on its way. `textOnly` is the word in its colour
  without the mark.
- **Add a status to the list, not to a page.** The prototype had three
  colour maps of its own beside the shared one.
- **Severity has a square where a status has a dot**: filled for critical,
  hollow for a warning.
- **`CopyButton`'s `label` says what it copies** ("Copy project ID"): a page
  with five buttons all named "Copy" tells a screen reader nothing.
- **A secret is covered until it is shown, and is not in the page while
  covered.** `secret` is the part of a `CopyField`'s value or a
  `CodeBlock`'s code to cover; the cover has one length whatever the
  secret's. Copying always copies the real thing. `secretName` is the word
  in the button: "Show token".
- **A `CodeBlock` wraps and a `CopyField` is one line.** The field's value
  is cut short with an ellipsis where it does not fit; the copy is whole.
- **`SnippetTabs` share one secret**: shown in one tab, it is shown in the
  others. A snippet's `language` is `sql`, `python` or `text`; the rest are
  shown without colours.
- **A `Tree` shows what it is given.** `nodes` is the data; `expanded` (the
  ids of the open branches) and `selected` are the page's, so the page can
  open the tree at the thing an address names. A node's `id` is its own in
  the whole tree.
- **A node with `children`, even an empty list, is a branch.** A leaf can
  be chosen and a branch opens and closes; `selectable` changes either. A
  branch that can be chosen (a table with its columns) is chosen by a click
  and opened by its arrow.
- **Children are loaded by the page.** A node with `branch: true` and no
  `children` is a branch whose children are not known. When it is opened
  the page hears through `onExpandedChange`, fetches, and gives the
  children; meanwhile the tree says "Loading…" under it. `loading` says so
  while a branch that has children is fetched again.
- **`filter` is the search**, and the page keeps the field (a
  `SearchInput`). The tree shows the nodes whose text has the filter in it
  with the branches above them, opened. A branch that matches keeps
  everything under it.
- **The keys are the tree's**: the arrow keys move between the rows shown,
  right opens and goes in, left closes and goes to the parent, Home and End
  go to the ends, Enter and Space choose or open, and typing a name goes to
  it. Tab comes to one row and leaves from it.
- **A row is one thing to the keyboard**: `trailing` is something to read
  (a column's type, a tag), not a button. `count` is how many are under a
  branch. A label that is not a string needs `text`, for the filter and for
  typing.
- **A `FlowDiagram` is nodes and edges in turn**, in the order of the flow.
  It is an ordered list, so a screen reader reads it in that order. It runs
  in one line where its place is 42rem wide or more and from top to bottom
  where it is not; it follows its own place, not the window.
- **A node's `tone` is its engine**: `oltp` for PostgreSQL, `olap` for the
  analytical engine, `plain` for neither, and `missing` for a place where
  something could be and is not. With `href` the node is one link.
- **An edge says what happens along it (`label`) and how it stands
  (`sub`).** `stopped` breaks its line and adds "Stopped" for a screen
  reader: the state is not said by colour. An edge with no words still says
  that one thing leads to the next.
- **The values of a `DataGrid` are the server's exact strings**, or `null`
  for SQL NULL: a row is `(string | null)[]` in the columns' order. NULL is
  shown as a chip and the empty string as "(empty string)", so the two are
  never taken for each other or for a space.
- **The grid shows; it does not sort, filter or page.** `sort` is what to
  show in the header and `onSortChange` what was asked for. The page, or the
  server, puts the rows in order.
- **It is one stop in the Tab order.** The arrow keys move between cells,
  Home and End go to the ends of a row, with Control to the first and last
  row, and Page Up and Page Down move by what fits. The header is the row
  above the first: a column is sorted with Enter on its header.
- **A double click or Control C copies a cell of a read-only grid.** Control
  C copies the selected text instead when there is some.
- **With `edit` a double click, Enter or F2 edits a cell.** Enter keeps the
  change, Escape drops it, and leaving the cell keeps it. An empty field is
  the empty string; SQL NULL has a button, "Set NULL". Leaving a cell as it
  was reports nothing.
- **Edits are reported, not applied.** The page keeps them, passes back rows
  that show them, and names the changed cells in `edit.dirty` as
  `${rowId}:${column}` and the rows to delete in `edit.deleted`. Give
  `rowKey` whenever rows are selected or edited: without it a row's id is
  its position.
- **A primary key and a row marked for deletion cannot be edited**, and a
  toast says why to whoever tries.
- **"Select all" is about the rows shown.** It adds them to the selection or
  takes them out, and leaves alone what was chosen on another page of the
  table.
- **`truncated` says that the rows are not all there are**, under the rows,
  with the limit that cut them.
- **The grid fills the box it is given and scrolls inside it**, both ways,
  under a header that stays. Put it in a flex column with a height, or give
  it a `max-h-`.
- **It renders every row.** A thousand rows of twelve columns, the most a
  query returns today, add about 50 milliseconds to showing the page on a
  laptop, and an
  arrow key costs under half a millisecond because only the two rows it
  touches are rendered again. A result with more rows than that needs paging
  or a grid that renders only what is in view; this one has neither.

- **The text of a `CodeEditor` is the page's.** `value` is shown and every
  change reported. When the page gives other text (another query is opened)
  the editor shows it and does not report it back.
- **Control Enter runs and Control with a full stop cancels**, Command on a
  Mac. `onRun` gets the selected text, or `null` for the whole. Without the
  handler the key is left alone.
- **Tab indents, so it cannot leave the editor. Escape and then Tab does.**
  The editor says so to a screen reader, with its other keys.
- **`language` is `sql`, `python` or `text`; `dialect` says which SQL**:
  PostgreSQL's for a database and Spark's for the analytical engine, where a
  backtick quotes a name and a double quote a string. Changing either keeps
  the text, the cursor and what can be undone.
- **`completions` are the page's names**: the tables and columns of the
  database, each with its kind. They are offered for the word being typed,
  before the language's own words, and only when they start with it.
- **Over `maxBytes` the editor says by how much and does not run.** The
  count is of bytes as the server counts them, not of characters. The page
  disables its own Run button by the same count.
- **A read-only editor can be focused, read, selected and copied.** For code
  that is only shown, a `CodeView` is lighter: it makes no editor.
- **The editor fills the box it is given** and scrolls inside it. Put it in
  a flex column with a height.
- **A `CodeView` wraps long lines** and never scrolls sideways.
- **Tokens have the text colours** (`primary`, `success`, `info`,
  `warning`), not the chart colours, which are too faint for text on the
  light background.
- **CodeMirror makes its rules at run time.** In the console they arrive in
  a constructable stylesheet, through a [build-time
  patch](../ui/README.md#libraries-that-would-add-a-style-element); in the
  development server and the catalogue, where there is no policy, in a
  `<style>` element. `tests/stories/editor.spec.ts` checks the first.

## Forms, dialogs and feedback

| File | What it gives |
| --- | --- |
| [`form-field.tsx`](form-field.tsx) | `FormField`: a label, a control, a hint and an error, tied together |
| [`inline-save-field.tsx`](inline-save-field.tsx) | `InlineSaveField`: one setting saved by itself, with a button that waits until the value has changed |
| [`name-field.tsx`](name-field.tsx) | `NameField`: the name of a new thing, with its rule and whether it is in use |
| [`name-rule.ts`](name-rule.ts) | `NameRule` and `nameProblem`: what a name must be, and what is wrong with one |
| [`radio-card.tsx`](radio-card.tsx) | `RadioCards`, `RadioCard`: a choice of one among a few options that each need a sentence |
| [`toggle-card.tsx`](toggle-card.tsx) | `ToggleCard`: one thing that is on or off, among others like it |
| [`segmented-control.tsx`](segmented-control.tsx) | `SegmentedControl`: a choice of one among two to five short words, all shown |
| [`key-value-editor.tsx`](key-value-editor.tsx) | `KeyValueEditor`: a short list of names and their values, added to and removed from |
| [`key-value-rows.ts`](key-value-rows.ts) | `KeyValueRow`, `keyValueRow`, `keyValueRows`, `keyValueMap`, `duplicateKeys` |
| [`multi-select-menu.tsx`](multi-select-menu.tsx) | `MultiSelectMenu`: a choice of any number among a few, in the space of one button |
| [`file-dropzone.tsx`](file-dropzone.tsx) | `FileDropzone`: the place a file is dropped or chosen |
| [`file-rules.ts`](file-rules.ts) | `FileRules`, `fileProblem`, `fileSize`: what is taken, and a size in words |
| [`confirm-dialog.tsx`](confirm-dialog.tsx) | `ConfirmDialog`: a question before an action, with what will happen, Cancel and the action |
| [`form-dialog.tsx`](form-dialog.tsx) | `FormDialog`: a short form in a dialog, which makes a thing or changes one from a few fields |
| [`consequence-list.tsx`](consequence-list.tsx) | `ConsequenceList`: what an action will do, one sentence each |
| [`confirm-delete.tsx`](confirm-delete.tsx) | `ConfirmDelete`: the confirmation of removing a named thing, by typing its name |
| [`typed-confirm-field.tsx`](typed-confirm-field.tsx) | `TypedConfirmField`: the field a name is typed into |
| [`confirm-rules.ts`](confirm-rules.ts) | `confirmsName`: whether what was typed is the name |
| [`review-dialog.tsx`](review-dialog.tsx) | `ReviewDialog`: the step between choosing a change with parts and making it |
| [`change-review.tsx`](change-review.tsx) | `ChangeReview`, `Change`: what will change, line by line |
| [`pending-changes-bar.tsx`](pending-changes-bar.tsx) | `PendingChangesBar`: changes made on the page and not yet sent |
| [`copy-once-secret-dialog.tsx`](copy-once-secret-dialog.tsx) | `CopyOnceSecretDialog`: the making of a credential, then the secret shown once |
| [`write-only-value.tsx`](write-only-value.tsx) | `WriteOnlyValue`: a value that can be replaced and never read back |
| [`secret-value-dialog.tsx`](secret-value-dialog.tsx) | `SecretValueDialog`: where such a value is typed or pasted |
| [`notify.ts`](notify.ts) | `notify`, `Resource`: the console's toasts, for a thing done, a thing not done, and an operation on its way |

- **A `FormField`'s child is a function** that is given what to spread onto
  the control: `{(field) => <Input {...field.props} />}`. The control then
  has the label as its name, the hint and the error as its description, and
  is marked invalid when there is an error. On a `Select` the props go on
  the trigger. No page writes an `id`, a `htmlFor` or an `aria-describedby`
  for a field.
- **A control that is several controls takes `group`**: the label names the
  group (`aria-labelledby`) and is not a label for one of them.
- **An error says how to put it right, and the hint stays.** The hint is
  often the rule that was broken. The error is not said by colour alone: it
  has a sign, and a screen reader hears "Error:" before it, when it arrives.
- **A field is needed unless it says "Optional".** There is no mark for a
  required field.
- **`InlineSaveField` is for a setting saved by itself.** The page says
  whether the value is `dirty`; the button waits for that, and for there to
  be no error. It is a form, so Enter in a text field saves, and so it
  cannot stand inside another form. A setting saved with others is a
  `FormField` in the page's own form.
- **`NameField` says what is wrong once the field has been left**, not
  while the name is typed: half a name often breaks the rule. The rule is
  always there in words, as the hint. The page asks `nameProblem` with the
  same rule whether its button may go on, and sets `showProblem` when the
  button is pressed with the name in error. An `error` from the server is
  shown whatever the field thinks.
- **Three ways to choose one of a few.** `RadioCards` when each option
  needs a sentence, or has settings of its own; `SegmentedControl` when the
  options are two to five short words and the choice changes what is shown;
  a `Select` for more than five, or where there is no room.
- **The whole `RadioCard` chooses it, and its radio stays visible**, so the
  chosen one is not told by its border alone. `children` are shown inside
  the card while it is the chosen one, outside the option's label: the
  settings only that option has. `meta` is for lines that are part of the
  option, like a size's processors and memory.
- **An option that cannot be chosen says why** in its `description`, which
  stays readable when the title is dimmed.
- **`RadioCards` takes a `FormField`'s props** (`group`), or an
  `aria-label` of its own. Its `className` is the page's grid; cards in one
  row are one height.
- **A `ToggleCard`'s title is its switch's label**, so a click on the title
  turns it. `disabled` is for one that cannot be changed here and `pending`
  for one whose change is on its way; `note` says which and why.
- **One option of a `SegmentedControl` is always chosen**: pressing the
  chosen one again keeps it. It is a radio group to a screen reader. The
  arrow keys move without choosing and Space or Enter chooses, so a view is
  not built for every key on the way to another.
- **A `KeyValueEditor`'s rows carry an id** that is neither shown nor
  saved, so a row keeps its inputs when the one above it is removed. Make
  rows with `keyValueRow` or `keyValueRows` and read them with
  `keyValueMap`.
- **Focus follows the work.** A row that is added takes the cursor.
  Removing a row leaves focus on the row that took its place, or on the
  button that adds when none is left, and not on the page's body.
- **A name used twice is an error the editor finds**, on both rows, since
  a map would keep one of them. What else is wrong with a row the page
  passes in `errors`, by row id.
- **A `MultiSelectMenu`'s button does not grow with what is chosen.** It
  cuts the names short, and its accessible name and `title` have them
  whole. `placeholder` is required: it says what none chosen means.
- **Its menu stays open while boxes are ticked**, and gives the chosen
  values in the order of the options whatever the order of ticking.
- **A `FileDropzone` is one button, named by all it shows**: what to do,
  then what is taken. A name shorter than the words on it fails the
  accessibility check, since one who speaks to the browser says what they
  see. It checks a file against its `rules` (ending, size, not
  empty, one at a time) and says in words why it will not take one; the
  page's `error` is for what goes wrong after that.
- **Every action that removes something or cannot be undone asks first**,
  through `ConfirmDialog` or `ConfirmDelete`. The title is the question and
  names the thing; `confirmLabel` is the action as a verb and its object,
  never "OK" or "Confirm".
- **A `ConfirmDialog` does not close itself.** `onConfirm` starts the
  action and the page closes the dialog when it is done. Until then it
  passes `pending`: the dialog waits and cannot be closed, since closing it
  would not stop the action, only hide how it ends. If the action fails
  the page passes `error` and the dialog stays, with why.
- **A `destructive` one is an alert dialog.** It is read out whole when it
  opens, and a click outside it is not an answer. Focus starts on Cancel,
  or in the dialog's field if it has one, so Enter alone never destroys.
- **It gives focus back** to what had it when it opened, though it is
  opened by state and has no trigger.
- **`ConfirmDelete` is for a thing with a name**, typed before the button
  can be pressed. Spaces around what is typed are let pass and its case is
  not. For a confirmation of another shape that needs a name typed, put a
  `TypedConfirmField` in a `ConfirmDialog` and compare with `confirmsName`.
- **A change with parts is reviewed before it is made**, in a
  `ReviewDialog`: each value now and after, each thing added or removed,
  what else will happen, and one button that says what it does and how
  much ("Apply 3 changes"). It is a `ConfirmDialog` with more room, and
  waits and fails as one does.
- **A `Change` is told by a word as well as a colour.** A value that
  changes has "now" and "will be" for a screen reader where the eye has an
  arrow. A thing added or removed starts with its verb, "Grant" or
  "Revoke" where "Add" or "Remove" is not the word.
- **A long `ChangeReview` scrolls inside itself**, and can then be reached
  and scrolled by the keyboard, so the buttons under it stay in reach.
- **A `PendingChangesBar` is always in the page.** With `count` at 0 it
  takes no room; its place is there so that a screen reader hears the
  count when the first change is made. The page does not render it
  conditionally.
- **`floating` stays at the foot of the window** while the page scrolls,
  and at the page's end sits under the last line and not over it. `docked`
  is the foot of a pane that has its own scrolling.
- **A credential that is shown once goes through `CopyOnceSecretDialog`**:
  one dialog with two steps. The first says what is made and has the
  page's fields; when the page sets `secret` it becomes the second, with
  the secret whole on as many lines as it needs and a button that copies
  it. Focus is moved to that button, since the first step's buttons are
  gone.
- **At the second step nothing closes it by accident.** Escape and a click
  outside do nothing, and Done before the secret has been copied warns and
  asks again. The page drops the secret when the dialog closes.
- **A value that cannot be read back is a `WriteOnlyValue`**: dots that
  are a picture and not the value's length, when it was set, and a button
  whose name says which value it replaces.
- **A `SecretValueDialog` covers what is typed** until it is asked for,
  for a value of many lines as for one. It keeps the value to itself and
  gives it to `onSave`; closed, it has forgotten it.
- **A form in a dialog is a `FormDialog`**, which is a `ConfirmDialog` with
  room: it waits, fails and gives focus back the same way. Focus starts in
  its first field. A form with steps, or with more fields than a window
  holds comfortably, is a page with a `WizardFrame`.
- **A click outside does not close a form with something typed in it.**
  The page says so with `dirty`. Escape and Cancel still close it: they
  are meant.
- **A dialog is never taller than the window.** What is between its title
  and its buttons scrolls, and the title and the buttons stay in sight.
  Fields that scroll are reached by Tab; sentences that scroll are a stop
  for the keyboard, which the arrow keys then scroll. Focus still starts on
  Cancel or in the first field. A question with nothing between its title
  and its buttons is the shape it was.
- **A press that is answered by an error puts the cursor in it.** When the
  page marks a field as wrong in answer to the dialog's button, focus goes
  to the first such field. The button is not disabled for an empty form:
  a disabled button says nothing about what is missing.
- **Toasts go through `notify`**, not `toast` itself, so that every toast
  of a kind behaves as the others do: `success`, `error`, `note`, and for
  an operation that takes a while `started`, `finished` and `failed`.
- **An operation's toasts are keyed by what it acts on**, a `Resource` of
  a kind and a name. What is said next of the same thing takes the place
  of what was said before, so a resize is one toast from start to end and
  two resizes of two databases are two.
- **A failure stays until it is sent away**, and has a button for that. A
  success goes by itself. Progress stays until it ends.
- **A toast is never the only place a thing is said.** It repeats what the
  page shows, for someone looking elsewhere: a dialog keeps its own error,
  and a row shows its own state.
- **The rules themselves are not here.** A `NameRule` is a pattern and the
  same rule in words; the rule for each kind of name is in
  [`NAMES`](../lib/README.md#names), held to the platform's specification.

Differences from the prototype:

- The prototype's `Field` did not tie its hint to its control, and some
  thirty forms stacked a label and a control by hand. Of its 81 labels, 59
  are tied to a control by an `id` and a `htmlFor` written out in the page,
  and the other 22 have no `htmlFor`.
- Its save buttons sat on one baseline with the label and the control
  together, so a hint could only go outside the field. Enter in the field
  did nothing.
- Nine pages drew their own radio cards, in three looks. The size picker
  hid its radios, so the chosen size was told by a border's colour alone,
  and nothing showed where the keyboard's focus was.
- The view switches were toggle groups that could be left with nothing
  chosen, which a page had to guard against by hand.
- An extension's switch was named "Enable pg_trgm" by an `aria-label` that
  said nothing of the description beside it.
- The job's parameters were keyed by their place in the list, and every
  name input was called "Parameter name" and every remove button "Remove
  parameter", whichever row they were in.
- The alert rules' destinations menu was a button named by the chosen
  names alone, so with none chosen it was called "Console only".
- The import page's dropzone was a button with the file input inside it,
  and a file of the wrong kind was passed on without a word.
- Its confirmations were plain dialogs written out in each page, with a
  close button in the corner beside Cancel, and a click outside one closed
  it. None was an alert dialog. The three this was drawn from closed as
  they acted, so there was nowhere for a failure to be said.
- Its reviews were written out in each page: a description list with arrow
  icons for a resize, a bulleted list for a resync, rows of coloured words
  for a plan of grants. The arrow said nothing to a screen reader.
- The grants page's bar of pending changes was rendered only while there
  was a change, so nothing announced the first one. It kept its gap from
  the window's edge by its own offset, which works while the page has
  padding under it.
- It called `toast` from each page, more than a hundred times. Some
  operations gave their progress toast an id so that the result replaced
  it, each choosing its own: the pipeline's id, a database's, the word
  "resize".
- The token dialog showed its secret in a one-line field that cuts a
  long one short, and Escape, a click outside or Done closed it whether or
  not the token had been copied.
- The field for typing a name was written twice, once in `ConfirmDelete`
  and once in the restore dialog.
- A name was checked by a pattern written into each dialog, four different
  ones for eight fields. In most of them a name that broke the pattern
  only greyed the button, and nothing said why.

## Using the page furniture

- **A page's heading is a title, an identifier, or both.** The identifier is a
  name somebody typed (a branch, a job) and is in the monospace face:
  `title="checkout" identifier="preview-eu"` reads "checkout / preview-eu".
- **`meta` on `PageHeader` leaves out a fact whose value is `null` or
  `undefined`**, so a page can list every fact it might have.
- **A `Stat` goes inside a `StatStrip`.** Together they are a list of labels
  and values (`dl`, `dt`, `dd`), which is how a screen reader reads them.
- **The columns of a `StatStrip` follow its own width**, not the window's. It
  is four wide (or three) where it has the room and two wide where it has not,
  such as beside an open panel.
- **A `Section` is a region named by its title.**
- **Stack sections with `SectionStack`, not a bare `grid gap-7`.** A grid's
  one column is as wide as its widest item wants to be, so one wide table
  would widen every section and make a narrow page scroll sideways. The
  project settings proving page found this.
- **`RouteTabs` are links, not a tab list.** Each tab is an address, so it
  can be opened in a new window, bookmarked and reached with Back. They sit in
  a navigation landmark named by `label`, and the one being shown has
  `aria-current="page"`. Use the `Tabs` primitive for tabs that are not
  addresses.
- **A page exports its tab list once**, as `RouteTab[]`. The page, the
  sidebar and the command palette read the same list.
- **`resolveRouteTab(tabs, segment)` says which tab an address means.** No
  segment is the first tab. A segment that names no tab is the first tab with
  `redirect: true`: the route then replaces the address, so that a mistyped or
  outdated one never shows an empty page. `RouteTabs` knows nothing of the
  router; the route passes it `value` and `href`.
- **Which `Callout`.** `inline` in the flow of a page or a form; `banner` for
  one line under the page header about the whole page; `strip` across the top
  of a pane; `note` for something worth knowing that asks for nothing.
- **A `Callout` is not announced when it appears.** Give it `role="alert"`
  where it answers something the user just did, such as choosing a file. Its
  tone is said in words to a screen reader ("Error:", "Warning:", "Success:"),
  so it does not rest on colour and icon.
- **A `Callout` has one action**: `action` for a button, or `link` for a link
  whose target is the whole callout. A message that needs two is a dialog or a
  page.
- **A `DetailSheet` is opened by state**: the row that was chosen. Closing it
  clears the choice, and the sheet then slides away with nothing to show. Read
  the choice through `useLastPresent` and the sheet keeps its content until it
  is gone. Focus returns to the row that opened it.
- **The body of a `DetailSheet` scrolls; its title and footer stay.** While
  there is something to scroll the body can be focused, and is where focus
  goes when the sheet opens, so the arrow keys scroll it.
- **`facts` leaves out a fact whose value is `null` or `undefined`**, as
  `meta` on `PageHeader` does.
- **The rows of a `MasterDetail` are links or buttons.** Give it `href` where
  the choice is part of the address, and `onValueChange` where it is the
  page's own state. Either way the chosen row has `aria-current`. With no
  items there is nothing to choose from: show an `Empty` instead.
- **`MasterDetail` is for a handful of things that each need room.** A long
  list belongs in a table with a `DetailSheet`.
- **A banner `Callout` goes between the page header and what follows**,
  with `className="mb-5"`.
- **A `SettingRow` names its control.** Pass the control as a function and
  give it the ids: `{({ labelId, descriptionId }) => <Switch
  aria-labelledby={labelId} aria-describedby={descriptionId} />}`. The control
  then needs no `aria-label` of its own, and the two cannot come to say
  different things. A plain value needs no function.
- **A `DangerAction` renders its own button**, red for `destructive` and
  outlined for `caution`, so that every danger zone looks alike. The button
  opens the dialog that asks for confirmation; it does not do the thing. Put
  a caution before a destructive action, and say in the description what is
  lost, in particulars.
- **A disabled `DangerAction` says why in its description.** A disabled
  button cannot show a tooltip to everyone.
- **`FormSummaryAside` holds the form's submit button** and says what the
  form will do as it stands. It stays in view while the form scrolls, below
  whatever the shell fixes at the top: the shell sets `--page-sticky-top`.
- **A wizard's step is the caller's state.** `WizardFrame` takes the steps,
  the current one and its body, and reports a step chosen in the stepper.
  Whether a step may be left is the page's to decide: it disables "Continue".
- **A step that can be gone to is a button in the stepper.** Left alone,
  those are the steps before the current one. `canVisit` changes that: let
  somebody who went back return to a later step that is already filled in, or
  allow none while the work runs and after it has finished
  (`canVisit={() => false}`).
- **When the step changes, focus moves to the new step's body**, which is
  named "Step 2 of 4: Columns". The page need not manage focus between steps.
- **`WizardFooter` has Back or Cancel at the left and the step's action at
  the right.** Give `onCancel` on the first step and `onBack` on the others.
  Leave the footer out when the wizard has finished.
- **`Empty` is for a place with nothing in it yet.** Nothing left by a filter
  is a different case: say what the filter is and offer to clear it.
- **A page state stands in for the page**, so its title is the page's `h1`.
  Do not render a `PageHeader` beside it. `PageError` is an alert; `NotFound`
  and `Unavailable` are not, because nothing went wrong.
- **The words of a page state come from the feature.** `Unavailable` has no
  default title: say what is not available and why, so that nobody takes it
  for a fault.

## Proving pages

[`proving/`](proving) holds whole pages assembled from the patterns on sample
values, as stories under "Proving pages". They are not shipped. They are
there to show that the patterns make a page between them, in both themes and
at 390 pixels, and each wave of the library ends with some.

| Page | What it uses |
| --- | --- |
| Project settings | `PageHeader`, a banner `Callout`, `SectionStack`, `Section` (padded and flush), `SettingList`, a note `Callout`, `DangerZone` |
| Database detail | `PageHeader` with status and facts, a banner `Callout`, `RouteTabs` with `resolveRouteTab`, `StatStrip`, `Section`, a compact `Empty`, and the four page states |
| Databases list | `PageHeader`, `DataTable` with rows that open, sorting and its four states, `ListToolbar` with a `SearchInput` and a count, `StatusBadge`, a `Meter` in a cell, `RowActions`, `Pager`, `Empty` |
| Pipeline detail | `PageHeader`, a banner `Callout`, `FlowDiagram`, `StatStrip`, two `MetricChart`s, a flush `DataTable` with a `Pager`, `Timeline`, `Meter`, `StackedBar`, `RowList` with `SeverityBadge`, `KeyValueList`, `CopyField`, `CodeBlock` |
| SQL workbench | `WorkbenchLayout` with `PaneHeader`s, a `Tree` under a `SearchInput`, `CodeEditor`, `DataGrid`, `StatusBadge`, a compact `Empty` |
| Provision database | `PageHeader`, `RowList` with `StatusBadge`, `FormDialog`, `NameField`, `FormField` around `Select`s, `RadioCards` in a group field, `notify` |
| Import wizard | `PageHeader`, `WizardFrame` with `WizardFooter`, `FileDropzone`, `SegmentedControl`, `FormField`, `NameField`, a table of fields to edit, `Callout`s, `KeyValueList`, `ConsequenceList`, `Timeline` with a `Meter` |

What they found:

- A stack of sections written as a bare grid let the services table widen
  every section, and the page scrolled sideways at 390 pixels. `SectionStack`
  and `min-w-0` on `Section` came from that, and `MasterDetail` and
  `FormWithSummary` got the same column.
- In one list of settings, a row with a hint had a heavier label than a row
  without. The label of a control is now always the form label, and the label
  of a value to read always the quieter one.
- A banner needs `className="mb-5"` from the page to stand off the tabs or
  the first section. The page states stand in for the whole page: render one
  in place of the header and the body, not beside them.

What the pages of wave 3 found:

- A `KeyValueList` beside something taller spread its rows over the whole
  height. Its rows now keep together at the top.
- A chart measured its axis in the font the browser falls back to when the
  page's own font arrived after it, so the same chart was three pixels
  different from one load to the next. It measures again when the fonts are
  in.
- A `Meter` in a table cell wants its measure and not its label, which the
  column's header already is. `hideLabel` hides both, so the cell writes the
  measure itself, hidden from a screen reader, which hears it from the
  meter. `SlotMeter` is for a handful of slots, not for a hundred
  connections.
- A `Tree` in a pane needs the pane to scroll: the tree has no height of its
  own. The `SearchInput` above it takes `className="w-full"`.
- In the workbench, `CodeEditor` and `DataGrid` each take
  `className="min-h-0 flex-1"` to fill their pane and scroll inside it.

What the pages of wave 4 found:

- There was no dialog for a form. The first page would have written one
  from the dialog primitive, with its own waiting, error and focus, so
  `FormDialog` was made from `ConfirmDialog`, which got sizes in place of
  `wide`, a guard against a click outside, and a body that scrolls.
- A dialog with a form in it was taller than a short window, with its
  buttons out of reach below. No dialog is now.
- Pressing the dialog's button with the name empty showed the error and
  left focus on the button. Focus now goes to the field.
- A step of the wizard written as a bare grid let the table of columns
  widen the page, as the stack of sections once did. The body of a
  `WizardFrame` is now the column: give a step's parts to it as they are.
- The table of columns to edit is the table primitive with a field in each
  cell, each named for its row ("Name for Amount"). It is one of a kind so
  far, and stays on its page until a second one asks for a pattern.
- A drop made by the testing library carries no files in Chrome. The
  stories dispatch a real drop event.

They do not stand in for the real pages: there is no router, no shell and no
data behind them. `DetailSheet`, `MasterDetail`, `FormSummaryAside`,
`SlotMeter`, `SnippetTabs`, `KeyValueEditor`, `MultiSelectMenu`,
`ToggleCard`, `InlineSaveField`, `PendingChangesBar` and the dialogs for
deleting, reviewing and secrets are not on any of these pages; their first
real use is in the pages themselves.

Differences from the prototype:

- `FlowDiagram` replaces three diagrams written out in the pipeline, the
  catalog and the home page. They were `div`s with no order a screen reader
  could follow; a stopped edge differed from a flowing one by colour alone;
  and on a narrow page the pipeline's scrolled sideways in a box the
  keyboard could not reach.

- `Tree` replaces the rows of the object tree and three lists of native
  `<details>`. The object tree put every row in the Tab order and had no
  arrow keys; its rows said nothing of their level; its schemas and its
  sample tables were written into it. The `<details>` lists had a button
  inside each summary. The tree is data now, and what it lists is the
  feature's (`ObjectTree`, in the database feature).

- `StatusBadge` looked a status up in a map of strings and showed an
  unknown one in grey, so a mistyped status went unnoticed. The list is
  typed now. Three pages had colour maps of their own.
- `CopyButton` showed its tick and its toast before the copy had happened,
  and when the browser refused. Every one was named "Copy".
- `CodeBlock` scrolled sideways in a box the keyboard could not reach, and
  its secret button was named "Toggle password" in both states.
- `SnippetTabs` replaces tabs written out on the connect page.

- `Meter` replaces a bar built from two `div`s in six places, with no role,
  no name and no measure a screen reader could read; past its mark only the
  colour changed.
- `StackedBar` had tooltips as the only way to its amounts, and its parts
  were told apart by a border; they now have a gap, and the bar a name.
- `MetricChart` is lifted with its library. Its axis marks were whatever
  the library chose ("55, 110, 165") and were cut off past four characters;
  its grid was dashed at the pointer; it had no keyboard reading, no table
  and no name. Its tooltip led with the series' name and now leads with the
  value.

- `KeyValueList` replaces about twenty description lists, each with its own
  classes; three of them were the same grid at three different gaps.
- `RowList` replaces four lists written out in the home, database, branch
  and notebook pages.
- `Timeline` replaces five lists of dots and lines, in two sizes. Their
  state was said by colour alone, and a done mark was white on the light
  green of the dark theme, under the contrast a mark needs.

- `DataTable` replaces a table written out on every list page, with two
  class constants (`BOX`, `HEAD`) copied into six files. Those tables had no
  loading or failed state and most had nothing to show when empty; a row
  that opened was a `<tr>` with a click handler, which the keyboard could
  not reach, and its cell of buttons stopped the click by hand; the column
  of actions had an empty heading.
- `SearchInput` replaces an input with an icon laid over it, written out
  on each page; on the databases page its only name was its placeholder.
- `Pager` is new: the prototype's lists were short enough to show whole.

- `CodeEditor` replaces a text area laid over a highlighted copy of its
  text, written twice (`SqlInput` and `CodeInput`). It had no undo beyond the
  browser's, no indenting, no bracket matching and no completion, and its
  line numbers were drawn apart from its lines, so a wrapped line put them
  out of step. The highlighting was a list of some sixty words: `ilike` was
  a keyword and `similar` was not. The face's ligatures drew `>=` and `<>`
  as single signs.
- `CodeView` replaces `SqlCode` and a copy of it in the project page. The
  token colours were the chart colours, three of which are under the
  contrast minimum for text on the light background.

- `DataGrid` replaces a table that could only be used with a mouse: its
  cells could not be reached with the keyboard, and a double click was the
  only way to edit or copy. Values were JavaScript values, so a number or a
  date was shown as the browser formats it, not as the server sent it. An
  emptied field became NULL, so the empty string could not be entered; and
  leaving a cell without a change still marked it as changed. Columns of
  type `interval` or `point` were set flush right as numbers. A deleted row
  was dimmed below the contrast minimum. It did not say when a result was
  cut short.

- `PageHeader` takes `status`, `meta` and `identifier`. The prototype's own
  header had none of them, so five detail pages built their header by hand.
- `Stat` takes `href`. The value is then a link whose target is the whole stat.
- `StatStrip` is new. The prototype wrote the grid out in 13 files with three
  different gaps, and sized it by the window. A value too wide for its column
  ran into the next stat; now the sparkline moves under the value and the
  value breaks.
- A `Sparkline` with fewer than two points draws nothing. The prototype's
  divided by zero.
- `RouteTabs` replaces the `Tabs` primitive that five pages wired to the
  address by hand. Those were buttons, so a tab could not be opened in a new
  window, and an address with an unknown tab showed an empty page. A row with
  more tabs than fit now scrolls and keeps the current one in view.
- `Callout` is new. The prototype wrote these boxes out in some thirty places
  with small differences in padding and tint, and showed the tone by colour
  alone.
- `DetailSheet` replaces nine sheets that repeated the same classes. In
  those the whole sheet scrolled, so the close button and the title left the
  view; the sheet went blank as it closed; and focus was lost on closing.
- `MasterDetail` is the layout of the prototype's groups page. The chosen row
  was shown by colour alone; it now has `aria-current`. It sizes by its own
  width, not the window's.
- `SettingRow` is the prototype's settings row with the label wired to the
  control. There each control carried an `aria-label` that repeated the
  visible label in other words. The hint is under the label, not beside the
  control.
- `DangerZone` is one look for what the prototype drew five ways: an
  untitled red box, or an ordinary section titled "Danger zone", with a red,
  an outlined or a red-text button.
- `FormSummaryAside` is a landmark with a heading. The layout beside it is
  `FormWithSummary`, which sizes by its own width.
- `WizardFrame` replaces two wizards that each wrote out the same stepper
  and footer. There a step ahead was a disabled button, a finished step was
  told apart by colour and a tick alone, and nothing was said or focused when
  the step changed. Back is outlined in both; the prototype had one of each.
- `WorkbenchLayout` replaces a frame written out in four pages with a fixed
  side pane. The panes can now be resized, the frame no longer assumes the
  height of the shell's top bar, and the panes stack where there is no room.
  The panes are landmarks with names.
- `Empty` takes an icon, an action and a `compact` size.
- The page states are new. The prototype had no loading, failed, not found or
  unavailable page.
