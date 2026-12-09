import { useEffect, useRef, useState } from 'react'

/** Measures an element's clientWidth on mount and on ResizeObserver updates. */
export function useContainerWidth(initialWidth = 480) {
  const ref = useRef<HTMLDivElement | null>(null)
  const [width, setWidth] = useState(initialWidth)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const sync = () => {
      if (el.clientWidth > 0) setWidth(el.clientWidth)
    }
    sync()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(sync)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return { ref, width }
}
