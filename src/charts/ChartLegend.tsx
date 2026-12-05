/** Always present for >= 2 series — the dependable identity channel, never color-matching alone. */
export function ChartLegend({
  items,
}: {
  items: Array<{ label: string; color: string }>
}) {
  if (items.length < 2) return null

  return (
    <ul className="mt-2 flex flex-wrap items-center gap-3">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5 text-xs text-base-content/70">
          <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} aria-hidden />
          {item.label}
        </li>
      ))}
    </ul>
  )
}
