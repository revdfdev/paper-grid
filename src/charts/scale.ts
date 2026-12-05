/** Minimal linear-scale + "nice ticks" helpers — no d3 dependency. */

export function linearScale(domain: [number, number], range: [number, number]) {
  const [d0, d1] = domain
  const [r0, r1] = range
  const span = d1 - d0 || 1
  return (value: number) => r0 + ((value - d0) / span) * (r1 - r0)
}

/** Rounds a step up to the nearest 1/2/5 × 10^n, the standard "nice number" rule. */
function niceStep(roughStep: number): number {
  const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)))
  const residual = roughStep / magnitude
  const step = residual >= 5 ? 10 : residual >= 2 ? 5 : residual >= 1 ? 2 : 1
  return step * magnitude
}

/** Clean axis ticks from 0 (or the data min, if negative) up to >= max, ~`count` of them. */
export function niceTicks(min: number, max: number, count = 5): number[] {
  if (min === max) return [min]
  const start = Math.min(0, min)
  const roughStep = (max - start) / Math.max(1, count - 1)
  const step = niceStep(roughStep || 1)
  const niceMin = Math.floor(start / step) * step
  const niceMax = Math.ceil(max / step) * step
  const ticks: number[] = []
  for (let v = niceMin; v <= niceMax + step / 2; v += step) ticks.push(Math.round(v * 1e6) / 1e6)
  return ticks
}

/** Compact axis label: 1,284 / 12.9K / 4.2M, matching the stat-tile figure contract. */
export function formatCompactNumber(value: number): string {
  const abs = Math.abs(value)
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1)}M`
  if (abs >= 1_000) return `${(value / 1_000).toFixed(abs >= 10_000 ? 0 : 1)}K`
  return value.toLocaleString()
}
