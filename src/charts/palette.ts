/**
 * The dataviz skill's validated reference palette (see references/palette.md).
 * Used as-is: these are the only hex values in the package proven to clear the
 * CVD / contrast gates in both light and dark, so charts default to them
 * rather than reading a consumer's own DaisyUI theme (whose hues are
 * arbitrary and unvalidated). Override via the CSS custom properties below
 * if a consumer wants their own validated ramps.
 */
export const CATEGORICAL_PALETTE: Array<{ light: string; dark: string }> = [
  { light: '#257de0', dark: '#338ced' }, // 1 blue
  { light: '#f47230', dark: '#e76624' }, // 2 orange
  { light: '#00b894', dark: '#00a888' }, // 3 aqua
  { light: '#f2a600', dark: '#d28e05' }, // 4 yellow
  { light: '#ee7fac', dark: '#e24d8b' }, // 5 magenta
  { light: '#008a17', dark: '#0aac23' }, // 6 green
  { light: '#6a4ce2', dark: '#9887ef' }, // 7 violet
  { light: '#ec4647', dark: '#eb6263' }, // 8 red
]

/** Labels needing a dark label color instead of white when used as a fill. */
export const LIGHT_FILL_NEEDS_DARK_LABEL = new Set(['#f2a600', '#d28e05'])

export const SEQUENTIAL_BLUE = {
  100: '#cce3fd',
  150: '#b6d5f8',
  200: '#9dc8f7',
  250: '#84b9f3',
  300: '#6aabf1',
  350: '#519ced',
  400: '#338ced',
  450: '#257de0',
  500: '#2370cd',
  550: '#1b64be',
  600: '#1757ac',
  650: '#0f4a96',
  700: '#0e3d7e',
} as const

export const DIVERGING = {
  negative: { light: '#dc3c3d', dark: '#eb6263' },
  positive: { light: '#257de0', dark: '#338ced' },
  neutral: { light: '#efefef', dark: '#383838' },
}

export const STATUS_PALETTE = {
  good: '#0aac23',
  warning: '#fbb315',
  serious: '#f18a59',
  critical: '#dc3c3d',
}

export const CHART_INK = {
  light: {
    surface: '#ffffff',
    page: '#f9f9f9',
    primaryText: '#191919',
    secondaryText: '#666666',
    gridline: '#e7e7e7',
    baseline: '#c2c2c2',
    successText: '#006c10',
  },
  dark: {
    surface: '#191919',
    page: '#0b0b0b',
    primaryText: '#efefef',
    secondaryText: '#9c9c9c',
    gridline: '#303030',
    baseline: '#474747',
    successText: '#53c556',
  },
}

export type ColorScheme = 'light' | 'dark'

export function categoricalColor(index: number, scheme: ColorScheme): string {
  const slot = CATEGORICAL_PALETTE[index % CATEGORICAL_PALETTE.length]
  return scheme === 'dark' ? slot.dark : slot.light
}

export function fillLabelColor(fillHex: string, scheme: ColorScheme): string {
  if (scheme === 'light' && LIGHT_FILL_NEEDS_DARK_LABEL.has(fillHex)) return '#0b0b0b'
  if (scheme === 'dark' && fillHex === STATUS_PALETTE.warning) return '#0b0b0b'
  return '#ffffff'
}
