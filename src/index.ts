export { PaperGrid } from './PaperGrid.js'
export type {
  CellPosition,
  ColumnDataType,
  ColumnDef,
  ColumnFilterDef,
  ColumnPreference,
  DataSource,
  Density,
  FetchParams,
  FetchResult,
  FilterKind,
  FilterOption,
  FilterValue,
  GridPreferences,
  PaperGridApi,
  PaperGridProps,
  RowAction,
  RowId,
  RowSelectionMode,
  SaveDestination,
  SheetDef,
  SortDirection,
  SortState,
} from './types.js'

// Insights — the toolbar's chart-builder dialog.
export { ChartInsightsDialog } from './insights/ChartInsightsDialog.js'
export { deriveAggregateFromRows } from './insights/deriveFromRows.js'
export type { ChartKind, InsightsConfig, SavedChartConfig } from './insights/types.js'

// Charts — backend-driven dashboard widgets sharing the grid's design tokens.
export { ChartContainer } from './charts/ChartContainer.js'
export { ChartLegend } from './charts/ChartLegend.js'
export { ChartTooltip } from './charts/ChartTooltip.js'
export { PaperBarChart } from './charts/PaperBarChart.js'
export type { BarChartSeries, PaperBarChartProps } from './charts/PaperBarChart.js'
export { PaperBellCurveChart } from './charts/PaperBellCurveChart.js'
export type { PaperBellCurveChartProps } from './charts/PaperBellCurveChart.js'
export { PaperDonutChart } from './charts/PaperDonutChart.js'
export type { PaperDonutChartProps } from './charts/PaperDonutChart.js'
export { PaperHeatmapChart } from './charts/PaperHeatmapChart.js'
export type { HeatmapCell, PaperHeatmapChartProps } from './charts/PaperHeatmapChart.js'
export { PaperLineChart } from './charts/PaperLineChart.js'
export type { LineChartSeries, PaperLineChartProps } from './charts/PaperLineChart.js'
export { PaperScatterChart } from './charts/PaperScatterChart.js'
export type { PaperScatterChartProps, ScatterPoint } from './charts/PaperScatterChart.js'
export { PaperStatTile } from './charts/PaperStatTile.js'
export type { PaperStatTileProps } from './charts/PaperStatTile.js'
export {
  CATEGORICAL_PALETTE,
  categoricalColor,
  CHART_INK,
  DIVERGING,
  fillLabelColor,
  SEQUENTIAL_BLUE,
  STATUS_PALETTE,
} from './charts/palette.js'
export type { ColorScheme } from './charts/palette.js'
export { formatCompactNumber, linearScale, niceTicks } from './charts/scale.js'
export { useAggregateData } from './charts/useAggregateData.js'
export type { UseAggregateDataResult } from './charts/useAggregateData.js'
export type {
  AggregateBucket,
  AggregateDataSource,
  AggregateQuery,
  AggregateResult,
  DateRange,
} from './charts/types.js'
