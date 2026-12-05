import type { ReactNode } from 'react'

/**
 * Floating tooltip positioned by the caller's mouse-tracking. The parent must
 * be `position: relative` (chart wrappers that use this already are).
 */
export function ChartTooltip({
  x,
  y,
  visible,
  children,
}: {
  x: number
  y: number
  visible: boolean
  children: ReactNode
}) {
  if (!visible) return null

  return (
    <div
      className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-full rounded-lg border border-base-300 bg-base-100 px-2.5 py-1.5 text-xs shadow-lg"
      style={{ left: x, top: y - 10 }}
    >
      {children}
    </div>
  )
}
