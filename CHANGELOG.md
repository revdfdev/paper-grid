# Changelog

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
