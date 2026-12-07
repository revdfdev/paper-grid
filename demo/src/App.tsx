import { useEffect, useMemo, useRef, useState } from 'react'
import {
  PaperBarChart,
  PaperBellCurveChart,
  PaperDonutChart,
  PaperGrid,
  PaperHeatmapChart,
  PaperLineChart,
  PaperScatterChart,
  PaperStatTile,
  deriveAggregateFromRows,
  type ColumnDef,
  type DataSource,
  type FetchParams,
  type PaperGridApi,
  type SavedChartConfig,
} from '@revdfdev/paper-grid'

interface Voucher {
  id: string
  voucher_number: string
  doc_type: string
  voucher_date: string
  party_name: string
  taxable_amount: number
  total_gst: number
  grand_total: number
  status: string
}

const DOC_TYPES = ['sales_invoice', 'sales_quote', 'purchase_bill', 'credit_note']
const PARTIES = ['Shree Traders', 'Om Enterprises', 'Walk-in', 'Mehta Steel Co', 'Bansal Agro', 'Patel Textiles']
const STATUSES = ['POSTED', 'DRAFT', 'POSTED', 'POSTED', 'DRAFT']

const rows: Voucher[] = Array.from({ length: 42 }, (_, i) => {
  const taxable = 1000 + ((i * 743) % 48000)
  const gst = Math.round(taxable * 0.18)
  return {
    id: String(i + 1),
    voucher_number: `INV-${1000 + i}`,
    doc_type: DOC_TYPES[i % DOC_TYPES.length],
    voucher_date: new Date(2026, 10, (i % 28) + 1).toISOString().slice(0, 10),
    party_name: PARTIES[i % PARTIES.length],
    taxable_amount: taxable,
    total_gst: gst,
    grand_total: taxable + gst,
    status: STATUSES[i % STATUSES.length],
  }
})

const columns: ColumnDef<Voucher>[] = [
  { columnId: 'voucher_number', name: 'Number', sortable: true, filter: { type: 'text' }, minWidth: 110, render: (r) => r.voucher_number },
  {
    columnId: 'doc_type',
    name: 'Type',
    sortable: true,
    dataType: 'category',
    filter: {
      type: 'multiSelect',
      options: DOC_TYPES.map((t) => ({ label: t.replace('_', ' '), value: t })),
    },
    minWidth: 130,
    render: (r) => <span className="badge badge-ghost badge-sm uppercase">{r.doc_type.replace('_', ' ')}</span>,
  },
  { columnId: 'voucher_date', name: 'Date', sortable: true, dataType: 'date', minWidth: 100, render: (r) => r.voucher_date },
  { columnId: 'party_name', name: 'Party', sortable: true, filter: { type: 'text' }, dataType: 'category', minWidth: 150, render: (r) => r.party_name },
  { columnId: 'taxable_amount', name: 'Taxable', sortable: true, align: 'right', dataType: 'number', minWidth: 100, render: (r) => r.taxable_amount.toLocaleString() },
  { columnId: 'total_gst', name: 'GST', sortable: true, align: 'right', dataType: 'number', minWidth: 90, render: (r) => r.total_gst.toLocaleString() },
  { columnId: 'grand_total', name: 'Total', sortable: true, align: 'right', dataType: 'number', minWidth: 110, render: (r) => <span className="font-semibold">₹{r.grand_total.toLocaleString()}</span> },
  {
    columnId: 'status',
    name: 'Status',
    sortable: true,
    dataType: 'category',
    filter: { type: 'multiSelect', options: [{ label: 'Posted', value: 'POSTED' }, { label: 'Draft', value: 'DRAFT' }] },
    minWidth: 100,
    render: (r) => <span className={`badge badge-sm ${r.status === 'POSTED' ? 'badge-success' : 'badge-warning'}`}>{r.status}</span>,
  },
  {
    columnId: 'actions',
    name: 'Actions',
    pinned: 'right',
    minWidth: 90,
    render: () => (
      <button type="button" className="btn btn-ghost btn-xs">
        View
      </button>
    ),
  },
]

const salesByMonth = [
  { key: 'Jul', value: 182000 },
  { key: 'Aug', value: 204000 },
  { key: 'Sep', value: 171000 },
  { key: 'Oct', value: 238000 },
  { key: 'Nov', value: 265000 },
]

const histogram = [
  { key: '0-5K', value: 6 },
  { key: '5-10K', value: 14 },
  { key: '10-15K', value: 22 },
  { key: '15-20K', value: 17 },
  { key: '20-25K', value: 9 },
  { key: '25-30K', value: 4 },
]

const docTypeBreakdown = [
  { key: 'Sales Invoice', value: 14 },
  { key: 'Sales Quote', value: 9 },
  { key: 'Purchase Bill', value: 11 },
  { key: 'Credit Note', value: 8 },
]

const salesByMonthBySegment = [
  { id: 'posted', label: 'Posted', buckets: [182000, 204000, 171000, 238000, 265000].map((v, i) => ({ key: salesByMonth[i].key, value: v * 0.7 })) },
  { id: 'draft', label: 'Draft', buckets: [182000, 204000, 171000, 238000, 265000].map((v, i) => ({ key: salesByMonth[i].key, value: v * 0.3 })) },
]

const partySpread = PARTIES.map((party, i) => ({
  x: 10 + i * 8,
  y: 12000 + ((i * 3701) % 20000),
  label: party,
}))

const statusByType = DOC_TYPES.flatMap((type) =>
  ['POSTED', 'DRAFT'].map((status) => ({
    row: type.replace('_', ' '),
    col: status,
    value: Math.round(5 + ((type.length + status.length) * 7) % 20),
  })),
)

function EditIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-4">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4Z" />
    </svg>
  )
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-4">
      <path d="M3 6h18" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  )
}

function CopyIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-4">
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  )
}

const SERVER_DELAY_MS = 600

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// Plays the backend: filters, sorts and pages the given rows like an API would.
function queryRows(source: Voucher[], params: FetchParams) {
  const search = params.search.trim().toLowerCase()
  const matched = source.filter((r) => {
    if (params.sheet && params.sheet !== 'all' && r.status !== params.sheet) return false
    if (search && !`${r.voucher_number} ${r.party_name}`.toLowerCase().includes(search)) return false
    return Object.entries(params.filters).every(([key, value]) => {
      const cell = String(r[key as keyof Voucher]).toLowerCase()
      if (Array.isArray(value)) return value.length === 0 || value.map((v) => v.toLowerCase()).includes(cell)
      return cell.includes(value.toLowerCase())
    })
  })
  if (params.sort) {
    const { field, direction } = params.sort
    const sign = direction === 'asc' ? 1 : -1
    matched.sort((a, b) => {
      const x = a[field as keyof Voucher]
      const y = b[field as keyof Voucher]
      return (x < y ? -1 : x > y ? 1 : 0) * sign
    })
  }
  const start = (params.page - 1) * params.pageSize
  return { items: matched.slice(start, start + params.pageSize), totalCount: matched.length }
}

function ServerModeDemo() {
  const [serverRows, setServerRows] = useState(rows)
  const [failRequests, setFailRequests] = useState(false)
  const [requests, setRequests] = useState<string[]>([])
  const [sheet, setSheet] = useState('all')
  const gridRef = useRef<PaperGridApi<Voucher>>(null)

  // The grid can't tell a deleted row from one on another page, so a backend change clears the selection.
  const changeServerRows = (next: Voucher[]) => {
    gridRef.current?.clearSelection()
    setServerRows(next)
  }
  // A new data source makes the grid fetch again, as after a backend change.
  const dataSource = useMemo<DataSource<Voucher>>(
    () => ({
      fetchPage: async (params) => {
        setRequests((prev) => [
          `page ${params.page}, search "${params.search}", filters ${JSON.stringify(params.filters)}`,
          ...prev,
        ].slice(0, 5))
        await delay(SERVER_DELAY_MS)
        if (failRequests) throw new Error('The server is unavailable (demo failure).')
        return queryRows(serverRows, params)
      },
    }),
    [serverRows, failRequests],
  )

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-base font-semibold">Server mode</h2>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="toggle toggle-sm"
            checked={failRequests}
            onChange={(e) => setFailRequests(e.target.checked)}
          />
          Fail requests
        </label>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={serverRows.length === 0}
          onClick={() => changeServerRows(serverRows.slice(0, Math.max(0, serverRows.length - 30)))}
        >
          Delete 30 rows
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => changeServerRows(rows)}>
          Restore rows
        </button>
        <span className="text-sm text-base-content/60">{serverRows.length} rows on the server</span>
      </div>

      <PaperGrid
        ref={gridRef}
        columns={columns}
        dataSource={dataSource}
        getRowId={(r) => r.id}
        rowSelection="multi"
        rowActions={[
          {
            id: 'selected',
            label: 'Show selected',
            icon: <CopyIcon />,
            disabled: (selected: Voucher[]) => selected.length === 0,
            onClick: (selected: Voucher[]) => alert(selected.map((r) => r.voucher_number).join(', ')),
          },
        ]}
        showRowNumbers
        entityLabelPlural="vouchers"
        title="Vouchers (server)"
        sheets={[
          { id: 'all', name: 'All Vouchers' },
          { id: 'POSTED', name: 'Posted' },
          { id: 'DRAFT', name: 'Draft' },
        ]}
        activeSheet={sheet}
        onSheetChange={setSheet}
        insights={{
          dataSource: {
            fetchAggregate: async (query) => {
              await delay(SERVER_DELAY_MS)
              if (failRequests) throw new Error('The chart query failed (demo failure).')
              return deriveAggregateFromRows(serverRows, columns, query)
            },
          },
        }}
      />

      <div className="rounded-lg border border-base-300 bg-base-100 p-3 font-mono text-xs">
        <div className="mb-1 font-sans text-sm font-semibold">Last requests</div>
        {requests.length === 0 ? '—' : requests.map((r, i) => <div key={i}>{r}</div>)}
      </div>
    </div>
  )
}

export function App() {
  const [activeSheet, setActiveSheet] = useState('all')
  const posted = rows.filter((r) => r.status === 'POSTED').length
  const draft = rows.filter((r) => r.status === 'DRAFT').length

  const filteredRows = activeSheet === 'all' ? rows : rows.filter((r) => r.status === activeSheet)

  const rowActions = [
    {
      id: 'edit',
      label: 'Edit',
      icon: <EditIcon />,
      disabled: (selected: Voucher[]) => selected.length !== 1,
      onClick: (selected: Voucher[]) => alert(`Edit ${selected[0]?.voucher_number}`),
    },
    {
      id: 'duplicate',
      label: 'Duplicate',
      icon: <CopyIcon />,
      disabled: (selected: Voucher[]) => selected.length === 0,
      onClick: (selected: Voucher[]) => alert(`Duplicate ${selected.map((r) => r.voucher_number).join(', ')}`),
    },
    {
      id: 'delete',
      label: 'Delete',
      icon: <TrashIcon />,
      disabled: (selected: Voucher[]) => selected.length === 0,
      onClick: (selected: Voucher[]) => alert(`Delete ${selected.map((r) => r.voucher_number).join(', ')}`),
    },
  ]

  const [theme, setTheme] = useState<'light' | 'meizo-dark'>('light')

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  return (
    <div className="min-h-screen bg-base-200 p-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-8">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-xl font-bold text-base-content">PaperGrid demo</h1>
            <p className="text-sm text-base-content/60">Sample vouchers, @revdfdev/paper-grid</p>
          </div>
          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'light' ? 'meizo-dark' : 'light'))}
            className="btn btn-outline btn-sm"
          >
            Theme: {theme === 'light' ? 'Light (default)' : 'meizo-dark'}
          </button>
        </div>

        <PaperGrid
          columns={columns}
          rows={filteredRows}
          getRowId={(r) => r.id}
          rowSelection="multi"
          rowActions={rowActions}
          columnChooser
          columnReorder
          showRowNumbers
          entityLabelPlural="vouchers"
          title="Vouchers"
          description="Manage all sales, purchases, and GST documents for this company."
          actions={
            <>
              <button type="button" className="btn btn-outline btn-sm gap-1.5">
                Export
              </button>
              <button type="button" className="btn btn-primary btn-sm gap-1.5">
                + New Voucher
              </button>
            </>
          }
          globalFilters={
            <select className="select select-bordered select-sm" aria-label="Period" defaultValue="nov-2026">
              <option value="nov-2026">November 2026</option>
              <option value="oct-2026">October 2026</option>
            </select>
          }
          insights={{
            destinations: [
              { id: 'dashboard', label: 'This Dashboard' },
              { id: 'reports', label: 'My Reports' },
            ],
            onSaveChart: (config: SavedChartConfig, destinationId?: string) => {
              const filterSummary = config.query.filters && Object.keys(config.query.filters).length > 0
                ? ` — filtered by ${JSON.stringify(config.query.filters)}`
                : ''
              alert(`Saved "${config.title}" (${config.kind}) to ${destinationId}${filterSummary}`)
            },
          }}
          sheets={[
            { id: 'all', name: 'All Vouchers', count: rows.length },
            { id: 'POSTED', name: 'Posted', count: posted },
            { id: 'DRAFT', name: 'Draft', count: draft },
          ]}
          activeSheet={activeSheet}
          onSheetChange={setActiveSheet}
        />

        <ServerModeDemo />

        <div className="grid gap-4 sm:grid-cols-3">
          <PaperStatTile label="Revenue this month" value={1260000} deltaPercent={12.4} deltaPeriodLabel="vs last month" trend={[180, 190, 175, 210, 230, 220, 265]} />
          <PaperStatTile label="GST collected" value={226800} deltaPercent={8.1} deltaPeriodLabel="vs last month" trend={[32, 34, 31, 38, 41, 39, 48]} />
          <PaperStatTile label="Avg invoice value" value={14285} deltaPercent={-3.2} deltaPeriodLabel="vs last month" trend={[15, 16, 14, 15, 13, 14, 14]} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-base-300 bg-base-100 p-4">
            <h3 className="mb-3 text-sm font-semibold">Sales by month</h3>
            <PaperBarChart buckets={salesByMonth} />
          </div>
          <div className="rounded-2xl border border-base-300 bg-base-100 p-4">
            <h3 className="mb-3 text-sm font-semibold">Revenue trend</h3>
            <PaperLineChart buckets={salesByMonth} areaFill />
          </div>
        </div>

        <div className="rounded-2xl border border-base-300 bg-base-100 p-4">
          <h3 className="mb-3 text-sm font-semibold">Invoice value distribution</h3>
          <PaperBellCurveChart mean={14285} stdDev={5400} sampleSize={72} histogram={histogram} binWidth={5000} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-base-300 bg-base-100 p-4">
            <h3 className="mb-3 text-sm font-semibold">Vouchers by type</h3>
            <PaperDonutChart buckets={docTypeBreakdown} totalLabel="vouchers" />
          </div>
          <div className="rounded-2xl border border-base-300 bg-base-100 p-4">
            <h3 className="mb-3 text-sm font-semibold">Posted vs draft by month (stacked)</h3>
            <PaperBarChart series={salesByMonthBySegment} stacked />
          </div>
        </div>

        <div className="rounded-2xl border border-base-300 bg-base-100 p-4">
          <h3 className="mb-3 text-sm font-semibold">Revenue by type (horizontal)</h3>
          <PaperBarChart
            buckets={[
              { key: 'Sales Invoice', value: 612000 },
              { key: 'Purchase Bill', value: 388000 },
              { key: 'Sales Quote', value: 94000 },
              { key: 'Credit Note', value: 41000 },
            ]}
            orientation="horizontal"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-base-300 bg-base-100 p-4">
            <h3 className="mb-3 text-sm font-semibold">Party size vs. avg invoice value</h3>
            <PaperScatterChart points={partySpread} xLabel="Invoices" yLabel="Avg value" />
          </div>
          <div className="rounded-2xl border border-base-300 bg-base-100 p-4">
            <h3 className="mb-3 text-sm font-semibold">Status by voucher type</h3>
            <PaperHeatmapChart
              cells={statusByType}
              rows={DOC_TYPES.map((t) => t.replace('_', ' '))}
              cols={['POSTED', 'DRAFT']}
            />
          </div>
        </div>

      </div>
    </div>
  )
}
