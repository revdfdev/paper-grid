import { useEffect, useRef, useState } from 'react'
import type { AggregateDataSource, AggregateQuery, AggregateResult } from './types.js'

export interface UseAggregateDataResult {
  data: AggregateResult | null
  isLoading: boolean
  isError: boolean
  error: unknown
  refetch: () => void
}

/** Runs `query` against `dataSource` and re-runs whenever the query changes. */
export function useAggregateData(
  dataSource: AggregateDataSource,
  query: AggregateQuery,
): UseAggregateDataResult {
  const [data, setData] = useState<AggregateResult | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const requestIdRef = useRef(0)
  const queryKey = JSON.stringify(query)

  const run = () => {
    const requestId = ++requestIdRef.current
    setIsLoading(true)
    setError(null)
    dataSource
      .fetchAggregate(query)
      .then((result) => {
        if (requestId !== requestIdRef.current) return
        setData(result)
      })
      .catch((err: unknown) => {
        if (requestId !== requestIdRef.current) return
        setError(err)
      })
      .finally(() => {
        if (requestId !== requestIdRef.current) return
        setIsLoading(false)
      })
  }

  useEffect(() => {
    run()
    return () => {
      requestIdRef.current += 1
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataSource, queryKey])

  return { data, isLoading, isError: error !== null, error, refetch: run }
}
