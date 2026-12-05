/** A bar/column path: rounded at the data-end, square at the baseline — never a plain `<rect>`. */
export function roundedBarPath(x: number, y: number, width: number, height: number, radius: number): string {
  const r = Math.min(radius, width / 2, height)
  if (height <= 0) return ''
  return [
    `M ${x} ${y + height}`,
    `L ${x} ${y + r}`,
    `Q ${x} ${y} ${x + r} ${y}`,
    `L ${x + width - r} ${y}`,
    `Q ${x + width} ${y} ${x + width} ${y + r}`,
    `L ${x + width} ${y + height}`,
    'Z',
  ].join(' ')
}

/** Same, rounded on the right edge instead of the top — for horizontal bars. */
export function roundedHorizontalBarPath(x: number, y: number, width: number, height: number, radius: number): string {
  const r = Math.min(radius, height / 2, width)
  if (width <= 0) return ''
  return [
    `M ${x} ${y}`,
    `L ${x + width - r} ${y}`,
    `Q ${x + width} ${y} ${x + width} ${y + r}`,
    `L ${x + width} ${y + height - r}`,
    `Q ${x + width} ${y + height} ${x + width - r} ${y + height}`,
    `L ${x} ${y + height}`,
    'Z',
  ].join(' ')
}
