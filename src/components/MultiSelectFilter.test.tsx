import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { ColumnDef, ColumnFilterDef, FilterOption } from '../types.js'
import { MultiSelectFilter } from './GridFilterRow.js'

interface Row {
  id: number
}

function column(filter: ColumnDef<Row>['filter']): ColumnDef<Row> {
  return { columnId: 'company', name: 'Company', filter, render: () => '' }
}

function deferred<T>() {
  let resolve: (value: T) => void = () => {}
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}

function open(loadOptions: NonNullable<ColumnFilterDef['loadOptions']>, onChange = vi.fn()) {
  render(<MultiSelectFilter column={column({ type: 'multiSelect', loadOptions })} value={[]} onChange={onChange} />)
  fireEvent.click(screen.getByRole('button', { name: /all/i }))
  return onChange
}

describe('multiSelect filter with loadOptions', () => {
  it('loads options for an empty search when it opens', async () => {
    const loadOptions = vi.fn(() => Promise.resolve([{ label: 'Acme', value: 't1' }]))
    open(loadOptions)

    expect(await screen.findByText('Acme')).toBeInTheDocument()
    expect(loadOptions).toHaveBeenCalledWith('', expect.any(AbortSignal))
  })

  it('searches once with the typed text after typing stops', async () => {
    const loadOptions = vi.fn((search: string) => Promise.resolve(search ? [{ label: 'Samudra Marine', value: 't9' }] : []))
    open(loadOptions)
    await waitFor(() => expect(loadOptions).toHaveBeenCalledTimes(1))

    const input = screen.getByRole('searchbox', { name: 'Search Company' })
    fireEvent.change(input, { target: { value: 'sam' } })
    fireEvent.change(input, { target: { value: 'samu' } })

    expect(await screen.findByText('Samudra Marine')).toBeInTheDocument()
    expect(loadOptions).toHaveBeenCalledTimes(2)
    expect(loadOptions).toHaveBeenLastCalledWith('samu', expect.any(AbortSignal))
  })

  it('ignores a slower earlier response', async () => {
    const first = deferred<FilterOption[]>()
    const loadOptions = vi
      .fn<(search: string, signal: AbortSignal) => Promise<FilterOption[]>>()
      .mockReturnValueOnce(first.promise)
      .mockResolvedValueOnce([{ label: 'Second', value: 't2' }])
    open(loadOptions)
    await waitFor(() => expect(loadOptions).toHaveBeenCalledTimes(1))

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search Company' }), { target: { value: 'sec' } })
    expect(await screen.findByText('Second')).toBeInTheDocument()
    expect(loadOptions.mock.calls[0][1].aborted).toBe(true)

    first.resolve([{ label: 'First', value: 't1' }])
    await new Promise((r) => setTimeout(r, 0))
    expect(screen.queryByText('First')).not.toBeInTheDocument()
  })

  it('reports a checked option', async () => {
    const onChange = open(() => Promise.resolve([{ label: 'Acme', value: 't1' }]))
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Acme' }))

    expect(onChange).toHaveBeenCalledWith('company', ['t1'])
  })

  it('says when nothing matches', async () => {
    open(() => Promise.resolve([]))

    expect(await screen.findByText('No matches')).toBeInTheDocument()
  })

  it('shows a failed load', async () => {
    open(() => Promise.reject(new Error('network down')))

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load options')
  })
})

describe('multiSelect filter with fixed options', () => {
  it('lists the options without a search box', () => {
    render(
      <MultiSelectFilter
        column={column({ type: 'multiSelect', options: [{ label: 'Acme', value: 't1' }] })}
        value={[]}
        onChange={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: /all/i }))

    expect(screen.getByText('Acme')).toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
  })
})
