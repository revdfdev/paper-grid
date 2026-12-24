# @revdfdev/paper-grid

A full-featured React data grid and a small set of backend-driven chart
widgets, styled with Tailwind CSS and DaisyUI. No chart library, no grid
library underneath — built natively so the mark specs (thin bars, rounded
data-ends, proper hover, a validated color palette) are exact rather than
fought out of someone else's defaults.

- Client mode (sort/filter/paginate in the browser) or server mode
  (`dataSource`) — same column config either way.
- Column pin, reorder, show/hide, content-aware autosizing, row/cell selection.
- Sheets (tabbed sub-views of one grid), a left row-action rail, and a right
  icon rail for Insights/Column Chooser — all optional.
- A free-form chart-insights builder: pick a metric, a group-by, a chart
  kind, and filters; save it as a widget that re-queries the whole backend
  dataset, not just the loaded page.
- Charts: bar (vertical/horizontal/stacked), line, donut, bell curve, scatter,
  heatmap, stat tile — built to the `dataviz` method (validated categorical/
  sequential/status palette, fixed mark specs, legend + hover on every chart).

## Install

```bash
npm install @revdfdev/paper-grid
```

Live demo: https://revdfdev.github.io/paper-grid/

Your app needs Tailwind CSS 4 + DaisyUI 5 for its theme tokens
(`bg-base-100`, `text-primary`, etc.). Let your Tailwind build compile the
grid's classes too, by adding an `@source` line to your main CSS file (the path
is relative to that file):

```css
@import 'tailwindcss';
@source '../node_modules/@revdfdev/paper-grid/dist/index.js';
@plugin 'daisyui';
```

```tsx
import { PaperGrid } from '@revdfdev/paper-grid'
```

Don't also import `@revdfdev/paper-grid/style.css` in a Tailwind app. Two
Tailwind stylesheets order their rules separately, so your app's `flex-col`
can override the grid's `sm:flex-row` and break its layout on wide screens.
`style.css` is for apps without their own Tailwind build. It also brings in
daisyUI's default `light` and `dark` themes; without it, enable the themes you
use in your own `@plugin 'daisyui'` block.

Colors come from whichever DaisyUI theme (`data-theme`) your app has active.
See [Theming](#theming) below — there's one gotcha worth knowing before you
wire up a theme switcher.

## Quick start

```tsx
<PaperGrid
  columns={[
    { columnId: 'name', name: 'Name', sortable: true, filter: { type: 'text' }, render: (r) => r.name },
    { columnId: 'status', name: 'Status', filter: { type: 'multiSelect', options: [...] }, render: (r) => <Badge>{r.status}</Badge> },
    { columnId: 'total', name: 'Total', align: 'right', pinned: 'right', dataType: 'number', render: (r) => formatMoney(r.total) },
  ]}
  rows={rows}
  getRowId={(r) => r.id}
  rowSelection="multi"
  columnChooser
  columnReorder
  sheets={[{ id: 'pending', name: 'Pending', count: 5 }, { id: 'all', name: 'All' }]}
  activeSheet={activeSheet}
  onSheetChange={setActiveSheet}
/>
```

Client mode (`rows`) sorts, filters, and paginates in the browser. Server
mode (`dataSource={{ fetchPage }}`) sends `{ page, pageSize, sort, filters,
search, sheet }` to your backend and expects `{ items, totalCount }` back —
swap one for the other without changing column config. A new `dataSource`
object fetches again, so create it once (outside the component or with
`useMemo`) and make a new one only when the backend data changed.

In server mode the grid keeps rows selected on other pages, and it can't tell
those from rows deleted on the backend. After deleting or changing rows, clear
the selection with `ref.clearSelection()` or a controlled `selectedRowIds`.

### Column definition (`ColumnDef<T>`)

| Field | Purpose |
|---|---|
| `columnId`, `name`, `render` | Required — identity, header label, cell content. |
| `getValue` | Comparable value for sort/filter when `render` isn't a plain lookup (e.g. it renders a `<Badge>`). |
| `sortable`, `filter` | Enable sorting and a filter row (`text` or `multiSelect`). |
| `filter.loadOptions` | `multiSelect` only: `(search, signal) => Promise<FilterOption[]>` searches options on the server instead of listing `filter.options`. Keep passing `options` for the selected values so their labels show. |
| `pinned` | `'left' \| 'right'` — sticky column, opaque by design (see below). |
| `align` | `'left' \| 'right' \| 'center'`. |
| `dataType` | `'number' \| 'date' \| 'category' \| 'text'` — lets the chart builder offer the right aggregations per column. |
| `userCustomizable` | Set `false` to hide a column's pin menu (e.g. an Actions column you don't want pinned off). |

### Row actions and the icon rails

```tsx
<PaperGrid
  /* ...columns, rows, getRowId... */
  rowSelection="multi"
  rowActions={[
    { id: 'edit', label: 'Edit', icon: <EditIcon />, disabled: (sel) => sel.length !== 1, onClick: (sel) => openEditor(sel[0]) },
    { id: 'delete', label: 'Delete', icon: <TrashIcon />, tone: 'destructive', disabled: (sel) => sel.length === 0, onClick: (sel) => deleteRows(sel) },
  ]}
  columnChooser
  insights={{ onSaveChart: (config, destinationId) => saveWidget(config, destinationId) }}
/>
```

- `rowActions` renders a left-edge icon rail, one button per action, each
  receiving the currently selected rows. `disabled` gates an action on
  selection count (edit needs exactly one row; delete needs at least one).
  `tone: 'destructive'` renders it in the error color.
- `columnChooser` and `insights` render their triggers as icon buttons on a
  right-edge rail instead of toolbar buttons — both rails live inside the
  same card as the table (a hairline divider separates them), not floating
  outside it.
- Both rails are omitted entirely when their inputs are omitted — no empty
  chrome.

### Empty states

`emptyMessage` plus an optional `emptyAction` (e.g. a "New party" button) show
when there are no rows. When search or filters hide every row, the grid says
so instead and offers "Clear search and filters". Pagination is hidden while
there are no rows.

### Fitting the page

Limit the grid's height with `className` (for example `min-h-0 max-h-[60vh]`
inside a flex column) and its rows scroll while the headings and pagination
stay in view. Without a limit it takes its full height and the page scrolls.
It never shrinks below 20rem, so let the page scroll on very small screens.

### Pinned columns are opaque by design

A pinned column is sticky, so something is always scrolled underneath it;
its background is therefore always fully opaque (solid `bg-base-100`, solid
even while the row is hovered) — never a translucent tint, which would let
scrolled-under content bleed through the seam. If you use `pinned`, don't
fight this; it's load-bearing.

One implementation note if you're extending this: the table uses
`border-separate; border-spacing: 0`, not `border-collapse`. The two are a
known-bad combination with `position: sticky` — collapsed borders let the
adjacent cell's edge paint through the sticky cell's own background at the
boundary. `border-separate` keeps the same visual hairline borders without
that bleed.

### Preferences

```tsx
<PaperGrid
  /* ... */
  initialPreferences={savedPreferences}
  onPreferencesChange={(prefs) => api.saveGridPreferences(prefs)}
/>
```

`GridPreferences` covers column order, hidden columns, density, and
per-column pin overrides — persist it however you like (user settings row,
localStorage, etc.) and pass it back in as `initialPreferences` next time.

### Framing (nesting inside your own Card)

```tsx
<PaperGrid {...props} framed={false} />
```

By default `PaperGrid` draws its own raised card (border and shadow) around the
table and both rails. Set `framed={false}` when you're nesting it inside a
host app's own card, so you don't get a card inside a card. Set the
`--paper-grid-radius` CSS variable to change the corners (default `1rem`,
`0px` for square).

## Charts

Charts are deliberately backend-driven: they don't scan the grid's loaded
page, they query a generic aggregate endpoint so a "total sales by month"
widget reflects the whole table, not just what's paginated into the browser.

```tsx
const dataSource: AggregateDataSource = {
  fetchAggregate: (query) => api.post('/reports/aggregate', query),
}
const { data } = useAggregateData(dataSource, { metric: 'sum:grand_total', groupBy: 'month' })

<PaperBarChart buckets={data?.buckets ?? []} />
<PaperBarChart buckets={data?.buckets ?? []} orientation="horizontal" />
<PaperLineChart buckets={data?.buckets ?? []} areaFill />
<PaperDonutChart buckets={data?.buckets ?? []} totalLabel="vouchers" />
<PaperStatTile label="Revenue this month" value={128400} deltaPercent={12.4} trend={[...]} />
<PaperBellCurveChart mean={data?.mean ?? 0} stdDev={data?.stdDev ?? 1} sampleSize={data?.sampleSize} histogram={data?.buckets} />
<PaperScatterChart points={data} xLabel="Invoices" yLabel="Avg value" />
<PaperHeatmapChart cells={cells} rows={rowLabels} cols={colLabels} />
```

Implementing `fetchAggregate` on your backend is a `GROUP BY` + aggregation
over whatever `metric`/`groupBy`/`dateRange`/`filters` it's asked for — one
endpoint serves every chart built from this package.

### The insights builder

Pass `insights` to `PaperGrid` and a chart-builder dialog opens from the
right rail: pick what to show (count, sum, average, or distribution of a
numeric column), group by a dimension, pick a chart kind (bar, horizontal
bar, line, donut, stat, or bell curve), apply column filters, and save. The
saved `SavedChartConfig` carries its `query` (including filters) with it, so
a dashboard widget built from it re-runs the same filtered query against the
*whole* backend dataset — not whatever page the grid happened to be showing
when it was saved.

```tsx
insights={{
  destinations: [{ id: 'dashboard', label: 'This Dashboard' }],
  dataSource, // same AggregateDataSource as above; optional in client (`rows`) mode
  onSaveChart: (config, destinationId) => saveWidget(config, destinationId),
}}
```

## Theming

Every component uses DaisyUI semantic tokens only (`bg-base-100`,
`text-base-content`, `btn-primary`, …) — never a hardcoded hex — so switching
your app's `data-theme` re-skins PaperGrid automatically through the shared
CSS custom-property cascade. No PaperGrid-specific theme config needed.

**One gotcha:** PaperGrid uses Radix UI (`Popover`, `Dialog`) for menus,
filters, and the insights dialog, and Radix renders portaled content as a
direct child of `document.body` — outside whatever element you set
`data-theme` on. If you set the theme attribute on an inner wrapper `<div>`
instead of `<html>`, those portaled dropdowns/dialogs will silently stay on
the old theme while the rest of the page switches. Set it on the document
root:

```tsx
useEffect(() => {
  document.documentElement.dataset.theme = theme
}, [theme])
```

## Scope

Built to the `dataviz` method: one validated categorical/sequential/status
palette (not your theme's arbitrary hues — those aren't proven colorblind-safe),
fixed mark specs, a legend for 2+ series, and a hover tooltip on every chart.

Not included, on purpose: inline cell editing, Excel-style range
selection/clipboard/fill-handle, undo/redo, a spreadsheet formula engine, and
row virtualization for very large pages. These are a different product
category (spreadsheet parity) from what this package targets (a data grid
plus BI charts for business apps); add virtualization yourself if a single
page ever needs to render thousands of rows at once.

## Development

```bash
npm install
npm run build        # tsup (JS/types) + tailwindcss (style.css)
npm run typecheck
cd demo && npm install && npm run dev   # live demo, incl. a theme toggle
```
