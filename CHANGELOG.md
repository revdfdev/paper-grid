# Changelog

## 0.3.4

- The framed grid is a raised card: it has a shadow as well as the border.
  `--paper-grid-radius` sets its corners.
- The whole table, headings included, uses the theme's `base-100` background.
- Pinned headings are solid, so the headings that scroll behind them no longer
  show through.

## 0.3.3

- When the page limits the grid's height (`className="min-h-0 max-h-[60vh]"`),
  the rows scroll inside it, and the headings and pagination stay in view.
  Before, the grid kept its full height, so a page that hides its overflow cut
  off the pagination. It never shrinks below 20rem, and a new page of rows
  starts at the top.
- Sticky headings and pinned cells no longer cover the page's own sticky
  header, and rows no longer show through the heading.

## 0.3.2

- Columns that arrive after the first render, such as ones named by the first
  server response, can be dragged to a new place. Before, the drag was ignored.
- The grid ref has `getVisibleColumnIds()`: the columns shown now, in order.

## 0.3.1

- The package links to its GitHub repository. No code changes.

## 0.3.0

- `multiSelect` filters take an optional `loadOptions(search, signal)`. The
  filter then shows a search box and lists what the server returns, instead
  of a fixed `options` list. It loads on open and 300 ms after typing stops,
  aborts superseded requests, and shows loading, "No matches" and error
  states. `options` still supplies labels for values already selected.

## 0.2.1

- With `rowSelection="single"` the header now has a cell above the radio
  column; before, every header sat one column left of its data.
- Select all on the page selects (or clears) every row; it changed only the
  last row in 0.2.0.
- A controlled `page` no longer jumps to 1 when the parent re-renders with a
  new but equal `filters` object. Sorting, searching, filtering, changing the
  page size or the sheet still go back to page 1. When the parent changes
  controlled `filters` itself, an uncontrolled page goes back to 1; a
  controlled page is left to the parent.
- Server mode: a sheet change fetches page 1 once (it fetched the old page
  first). While the next page loads, the rows still shown keep their own row
  numbers.
- The single-select header cell is labelled "Select" for screen readers.
- Several filter changes in one event all apply.
- First load shows skeleton rows under the real header instead of a
  "Loading..." row (as many as the page size, up to 10).
- New `isFetching` prop: while data refreshes, rows stay visible and a thin
  progress bar shows under the toolbar. In server mode (`dataSource`) a reload
  with rows on screen does the same instead of blanking the table.
- Column autosize measures cell content, so columns no longer widen on every
  window resize; it also runs on first mount and no longer throws on column
  ids with characters that are special in CSS selectors.
- Insights dialog: a failed query shows the error with Retry instead of
  spinning forever. Averages and distributions skip blank and non-numeric
  values, and distribution bins start at the real minimum.
- `deriveAggregateFromRows`: an average with no numeric values returns
  `buckets: []` (it returned one bucket of 0). Code that reads `buckets[0]`
  must handle an empty result.
- When rows shrink below the current page, the page moves to the last page
  (client and server mode). In client mode neither the page nor the
  selection is changed while loading, while showing an error, or before
  `rows` has had any rows, so a page and selection restored from the URL
  survive until the data arrives.
- Client mode drops selected ids whose rows are gone. Server mode keeps
  selected rows from other pages and passes them to actions; after deleting
  rows on the backend, clear the selection (`ref.clearSelection()` or a
  controlled `selectedRowIds`).
- Server mode waits 300ms after typing in search or text filters before
  fetching, and ignores a fetch that was already running. Checkbox filters,
  clearing text and text filters set by the parent fetch at once.
- While the grid shows an error, the footer (count, range and page controls)
  is hidden instead of showing the last good load's numbers.
- Server mode no longer fetches again when the parent re-renders with equal
  values (a new `filters` object or a new inline `onPageChange`). A new
  `dataSource` object still fetches again; create it once.
- README: Tailwind apps should compile the grid's classes with
  `@source '../node_modules/@revdfdev/paper-grid/dist/index.js'` instead of
  importing `style.css`. With both, the app's own utilities (such as
  `flex-col`) override the grid's `sm:` classes, which stacked the insights
  dialog on wide screens. Without `style.css`, enable the daisyUI themes you
  use (for example `light`) in your own daisyUI plugin. The demo now does
  this.
- Unit tests (`npm test`, Vitest).

## 0.2.0

- Controlled props: `page`/`onPageChange`, `pageSize`/`onPageSizeChange`,
  `filters`/`onFiltersChange`, `selectedRowIds`/`onSelectionChange`. Each is
  uncontrolled when its value prop is omitted.
- `onSheetAdd` shows an add button in the sheet tabs.
- `toolbar` slot for extra toolbar content.

## 0.1.2

- The `density` prop now sets the starting density; it was ignored before.
- A column missing from saved `columnOrder` (added later, or shown only to
  some users) now appears at the end instead of disappearing.
- The insights dialog shows Save only when `onSaveChart` is provided.

## 0.1.1

Fixes from the MeizoOGrid UX audit (2026-12-05).

- The grid card no longer collapses when its parent has a fixed height; the
  page scrolls instead.
- `RowAction.tone: 'destructive'` renders a rail action in the error color
  (e.g. Delete).
- Empty state: `emptyAction` shows a next step (e.g. "New party") when there
  are no rows. When search or filters hide every row, the grid says so and
  offers "Clear search and filters".
- Pagination is hidden when there are no rows.
- The rows-per-page select has `data-testid="paper-grid-page-size"`.

## 0.1.0

Initial release.

- `PaperGrid`: client (`rows`) and server (`dataSource`) modes, sort, filter
  (text/multiSelect), search, pagination, density, column pin/reorder/show-hide
  with content-aware autosizing, row/cell selection, sheets, preferences
  persistence (`initialPreferences`/`onPreferencesChange`), `framed` for
  nesting inside a host app's own Card.
- Row-action rail (`rowActions`) and a right-edge icon rail for Insights and
  Column Chooser.
- Free-form chart-insights builder (`insights`): metric × group-by × chart
  kind × filters, saved as a widget that re-queries the whole backend
  dataset.
- Charts: `PaperBarChart` (vertical/horizontal/stacked), `PaperLineChart`,
  `PaperDonutChart`, `PaperBellCurveChart`, `PaperScatterChart`,
  `PaperHeatmapChart`, `PaperStatTile` — built to the `dataviz` method
  (validated palette, fixed mark specs, legend + hover tooltip).
- Styled entirely with DaisyUI semantic tokens — re-skins through any
  `data-theme` with no PaperGrid-specific theme config.
