# Changelog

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
