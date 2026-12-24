'use client'

/**
 * Company Level Pricing — the same market read vendor by vendor.
 *
 * One product carries one price, repeated across the five criteria it is
 * measured on, so every chart here aggregates per product rather than per row;
 * counting rows would weight a product by how many criteria it happens to have.
 *
 * As with the overall board, the views are ones the rest of the dashboard does
 * not use: a box plot for the distribution, a dumbbell for each vendor's range,
 * a log-scale strip plot for where individual products land, and a scorecard
 * for the outcome targets behind a price.
 */

import { useMemo, useState } from 'react'
import { useDashboardStore } from '@/lib/store'
import { CHART_COLORS } from '@/lib/chart-theme'
import { DemoDataNote } from '@/components/DemoDataNote'
import {
  distinct,
  formatPrice,
  quartiles,
  type CompanyPricingRow,
} from '@/lib/pricing-boards'
import { PricingFilterBar, type FilterSpec } from '@/components/charts/PricingFilterBar'

type ViewId = 'distribution' | 'vendors' | 'strip' | 'scorecard'

const VIEWS: { id: ViewId; label: string; blurb: string }[] = [
  { id: 'distribution', label: 'Price Distribution', blurb: 'Where product prices cluster within each system type' },
  { id: 'vendors', label: 'Vendor Range', blurb: 'The cheapest and dearest product each vendor lists' },
  { id: 'strip', label: 'Product Positions', blurb: 'Every product on a log price scale, coloured by configuration' },
  { id: 'scorecard', label: 'Outcome Scorecard', blurb: 'The performance targets each priced product is held to' },
]

const colorFor = (i: number) => CHART_COLORS.primary[i % CHART_COLORS.primary.length]

/** One row per product — the price repeats across a product's criteria. */
interface Product {
  key: string
  company: string
  product: string
  systemType: string
  configuration: string
  price: number
  published: boolean
  annual: boolean
  criteria: { group: string; outcome: string }[]
}

function toProducts(rows: CompanyPricingRow[]): Product[] {
  const byKey = new Map<string, Product>()
  for (const r of rows) {
    const key = `${r.company}||${r.product}`
    if (!byKey.has(key)) {
      byKey.set(key, {
        key,
        company: r.company,
        product: r.product,
        systemType: r.systemType,
        configuration: r.configuration,
        price: r.price,
        published: r.published,
        annual: r.annual,
        criteria: [],
      })
    }
    byKey.get(key)!.criteria.push({ group: r.parameterGroup, outcome: r.outcome })
  }
  return [...byKey.values()]
}

export function CompanyPricingView() {
  const { companyPricingData: report } = useDashboardStore()
  const [view, setView] = useState<ViewId>('distribution')
  const [companies, setCompanies] = useState<string[]>([])
  const [systems, setSystems] = useState<string[]>([])
  const [configs, setConfigs] = useState<string[]>([])
  const [groups, setGroups] = useState<string[]>([])
  const [publishedOnly, setPublishedOnly] = useState(false)
  const [logScale, setLogScale] = useState(true)

  const allRows: CompanyPricingRow[] = report?.rows ?? []
  const companyOptions = useMemo(() => [...distinct(allRows, 'company')].sort(), [allRows])
  const systemOptions = useMemo(() => distinct(allRows, 'systemType'), [allRows])
  const configOptions = useMemo(() => distinct(allRows, 'configuration'), [allRows])
  const groupOptions = useMemo(() => [...distinct(allRows, 'parameterGroup')].sort(), [allRows])

  const rows = useMemo(
    () =>
      allRows.filter(
        (r) =>
          (!companies.length || companies.includes(r.company)) &&
          (!systems.length || systems.includes(r.systemType)) &&
          (!configs.length || configs.includes(r.configuration)) &&
          (!groups.length || groups.includes(r.parameterGroup)) &&
          (!publishedOnly || r.published)
      ),
    [allRows, companies, systems, configs, groups, publishedOnly]
  )

  const products = useMemo(() => toProducts(rows), [rows])

  const stats = useMemo(() => {
    if (!products.length) return null
    const prices = products.map((p) => p.price).sort((a, b) => a - b)
    const mid = Math.floor(prices.length / 2)
    return {
      vendors: new Set(products.map((p) => p.company)).size,
      products: products.length,
      median: prices.length % 2 ? prices[mid] : (prices[mid - 1] + prices[mid]) / 2,
      low: prices[0],
      high: prices[prices.length - 1],
    }
  }, [products])

  if (!report) return null

  const filterSpecs: FilterSpec[] = [
    { label: 'Company', options: companyOptions, selected: companies, onChange: setCompanies, collapseAfter: 12 },
    { label: 'System type', options: systemOptions, selected: systems, onChange: setSystems },
    { label: 'Configuration', options: configOptions, selected: configs, onChange: setConfigs },
    { label: 'Performance parameter', options: groupOptions, selected: groups, onChange: setGroups, collapseAfter: 12 },
  ]

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-gray-900">{report.title}</h2>
        {report.subtitle && <p className="mt-1 text-sm text-gray-600">{report.subtitle}</p>}
      </div>

      {report.isDemo && <DemoDataNote />}

      {report.basis && (
        <p className="rounded-md border border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-700">
          <span className="font-semibold">Basis: </span>
          {report.basis}
        </p>
      )}

      <PricingFilterBar
        filters={filterSpecs}
        toggles={[
          { label: 'Published prices only', value: publishedOnly, onChange: setPublishedOnly },
          { label: 'Log price scale', value: logScale, onChange: setLogScale },
        ]}
        onReset={() => {
          setCompanies([])
          setSystems([])
          setConfigs([])
          setGroups([])
          setPublishedOnly(false)
        }}
        matched={rows.length}
        total={allRows.length}
      />

      {stats && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Kpi label="Vendors" value={String(stats.vendors)} />
          <Kpi label="Priced products" value={String(stats.products)} />
          <Kpi label="Entry price" value={formatPrice(stats.low)} />
          <Kpi label="Median price" value={formatPrice(stats.median)} />
          <Kpi label="Top price" value={formatPrice(stats.high)} />
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-px">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            onClick={() => setView(v.id)}
            className={`rounded-t-md border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
              view === v.id
                ? 'border-[#1A759F] text-[#1A759F]'
                : 'border-transparent text-gray-600 hover:text-gray-900'
            }`}
          >
            {v.label}
          </button>
        ))}
      </div>

      <p className="-mt-2 text-xs text-gray-500">{VIEWS.find((v) => v.id === view)?.blurb}</p>

      {!products.length ? (
        <EmptyState />
      ) : view === 'distribution' ? (
        <BoxPlot products={products} systemOptions={systemOptions} logScale={logScale} />
      ) : view === 'vendors' ? (
        <VendorRange products={products} systemOptions={systemOptions} logScale={logScale} />
      ) : view === 'strip' ? (
        <StripPlot products={products} configOptions={configOptions} logScale={logScale} />
      ) : (
        <Scorecard products={products} systemOptions={systemOptions} />
      )}
    </div>
  )
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white px-4 py-3">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{label}</div>
      <div className="mt-1 text-lg font-bold text-gray-900">{value}</div>
    </div>
  )
}

function EmptyState() {
  return (
    <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 px-6 py-16 text-center text-sm text-gray-500">
      No priced product matches these filters.
    </div>
  )
}

/**
 * A price-to-pixel mapping shared by the three plots.
 *
 * Prices here run from about a thousand dollars to two million, so a linear
 * axis puts almost every product against the left edge. The log option is on
 * by default for that reason, and can be turned off from the filter strip.
 */
function scaler(values: number[], width: number, logScale: boolean) {
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  if (logScale) {
    const a = Math.log10(Math.max(lo, 1))
    const b = Math.log10(Math.max(hi, 10))
    const span = b - a || 1
    return {
      x: (v: number) => ((Math.log10(Math.max(v, 1)) - a) / span) * width,
      ticks: Array.from({ length: 5 }, (_, i) => 10 ** (a + ((b - a) * i) / 4)),
    }
  }
  const span = hi - lo || 1
  return {
    x: (v: number) => ((v - lo) / span) * width,
    ticks: Array.from({ length: 5 }, (_, i) => lo + ((hi - lo) * i) / 4),
  }
}

/* ------------------------------------------------------------- distribution */

function BoxPlot({
  products,
  systemOptions,
  logScale,
}: {
  products: Product[]
  systemOptions: string[]
  logScale: boolean
}) {
  const groups = systemOptions
    .filter((s) => products.some((p) => p.systemType === s))
    .map((s) => ({
      system: s,
      stats: quartiles(products.filter((p) => p.systemType === s).map((p) => p.price))!,
      points: products.filter((p) => p.systemType === s),
    }))

  const labelW = 190
  const width = 980
  const plotW = width - labelW - 70
  const rowH = 76
  const { x, ticks } = scaler(products.map((p) => p.price), plotW, logScale)

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white p-4">
      <svg width={width} height={groups.length * rowH + 36} role="img">
        {ticks.map((t, i) => (
          <g key={i}>
            <line
              x1={labelW + x(t)}
              x2={labelW + x(t)}
              y1={22}
              y2={groups.length * rowH + 22}
              stroke="#e5e7eb"
              strokeDasharray={i ? '3 3' : undefined}
            />
            <text x={labelW + x(t)} y={14} textAnchor="middle" className="fill-gray-500 text-[10px]">
              {formatPrice(t)}
            </text>
          </g>
        ))}
        {groups.map((g, i) => {
          const y = 22 + i * rowH + rowH / 2
          const color = colorFor(systemOptions.indexOf(g.system))
          const { min, q1, median, q3, max, count } = g.stats
          return (
            <g key={g.system}>
              <text x={labelW - 10} y={y - 2} textAnchor="end" className="fill-gray-800 text-xs font-semibold">
                {g.system}
              </text>
              <text x={labelW - 10} y={y + 12} textAnchor="end" className="fill-gray-500 text-[10px]">
                {count} product{count === 1 ? '' : 's'}
              </text>
              {/* whiskers */}
              <line x1={labelW + x(min)} x2={labelW + x(max)} y1={y} y2={y} stroke={color} strokeWidth={1.5} />
              <line x1={labelW + x(min)} x2={labelW + x(min)} y1={y - 9} y2={y + 9} stroke={color} strokeWidth={1.5} />
              <line x1={labelW + x(max)} x2={labelW + x(max)} y1={y - 9} y2={y + 9} stroke={color} strokeWidth={1.5} />
              {/* box */}
              <rect
                x={labelW + x(q1)}
                y={y - 14}
                width={Math.max(x(q3) - x(q1), 2)}
                height={28}
                fill={color}
                opacity={0.28}
                stroke={color}
              />
              <line x1={labelW + x(median)} x2={labelW + x(median)} y1={y - 14} y2={y + 14} stroke={color} strokeWidth={3} />
              {/* the products themselves */}
              {g.points.map((p) => (
                <circle
                  key={p.key}
                  cx={labelW + x(p.price)}
                  cy={y + 20}
                  r={3}
                  fill={color}
                  opacity={0.65}
                >
                  <title>{`${p.company} — ${p.product}: ${formatPrice(p.price)}`}</title>
                </circle>
              ))}
              <text x={labelW + x(median)} y={y - 20} textAnchor="middle" className="fill-gray-900 text-[10px] font-semibold">
                median {formatPrice(median)}
              </text>
            </g>
          )
        })}
      </svg>
      <p className="mt-2 text-[11px] text-gray-500">
        Box: the middle half of prices. Line in the box: the median. Whiskers: cheapest and dearest. Dots beneath
        are the individual products — hover one for its name.
      </p>
    </div>
  )
}

/* ------------------------------------------------------------------ vendors */

function VendorRange({
  products,
  systemOptions,
  logScale,
}: {
  products: Product[]
  systemOptions: string[]
  logScale: boolean
}) {
  const vendors = [...new Set(products.map((p) => p.company))]
    .map((company) => {
      const own = products.filter((p) => p.company === company)
      const prices = own.map((p) => p.price)
      return {
        company,
        low: Math.min(...prices),
        high: Math.max(...prices),
        count: own.length,
        systemType: own[0].systemType,
      }
    })
    .sort((a, b) => b.high - a.high)

  const labelW = 260
  const width = 980
  const plotW = width - labelW - 90
  const rowH = 26
  const { x, ticks } = scaler(products.map((p) => p.price), plotW, logScale)

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white p-4">
      <svg width={width} height={vendors.length * rowH + 30} role="img">
        {ticks.map((t, i) => (
          <g key={i}>
            <line
              x1={labelW + x(t)}
              x2={labelW + x(t)}
              y1={20}
              y2={vendors.length * rowH + 20}
              stroke="#e5e7eb"
              strokeDasharray={i ? '3 3' : undefined}
            />
            <text x={labelW + x(t)} y={13} textAnchor="middle" className="fill-gray-500 text-[10px]">
              {formatPrice(t)}
            </text>
          </g>
        ))}
        {vendors.map((v, i) => {
          const y = 20 + i * rowH + rowH / 2
          const color = colorFor(systemOptions.indexOf(v.systemType))
          const single = v.low === v.high
          return (
            <g key={v.company}>
              <text x={labelW - 10} y={y + 4} textAnchor="end" className="fill-gray-700 text-[11px]">
                {v.company}
              </text>
              {!single && (
                <line
                  x1={labelW + x(v.low)}
                  x2={labelW + x(v.high)}
                  y1={y}
                  y2={y}
                  stroke={color}
                  strokeWidth={4}
                  opacity={0.35}
                  strokeLinecap="round"
                />
              )}
              {!single && <circle cx={labelW + x(v.low)} cy={y} r={5} fill="#fff" stroke={color} strokeWidth={2.5} />}
              <circle cx={labelW + x(v.high)} cy={y} r={5} fill={color} />
              <text x={labelW + x(v.high) + 12} y={y + 4} className="fill-gray-900 text-[10px] font-semibold">
                {single ? formatPrice(v.high) : `${formatPrice(v.low)} – ${formatPrice(v.high)}`}
              </text>
            </g>
          )
        })}
      </svg>
      <p className="mt-2 text-[11px] text-gray-500">
        One row per vendor, ordered by their dearest product. A single dot means the vendor lists one price.
      </p>
    </div>
  )
}

/* -------------------------------------------------------------------- strip */

/**
 * A strip plot (beeswarm): every product as a dot on one price axis, nudged
 * vertically only where dots would overlap, so clusters show as thickness.
 */
function StripPlot({
  products,
  configOptions,
  logScale,
}: {
  products: Product[]
  configOptions: string[]
  logScale: boolean
}) {
  const width = 980
  const plotW = width - 80
  const { x, ticks } = scaler(products.map((p) => p.price), plotW, logScale)
  const sorted = [...products].sort((a, b) => a.price - b.price)

  // Lay dots out left to right, dropping one row whenever the next dot would
  // collide with the last at the same height.
  const laneOf: number[] = []
  const placed: { x: number; lane: number }[] = []
  for (const p of sorted) {
    const px = x(p.price)
    let lane = 0
    while (placed.some((q) => q.lane === lane && Math.abs(q.x - px) < 11)) lane++
    laneOf.push(lane)
    placed.push({ x: px, lane })
  }
  const lanes = Math.max(...laneOf) + 1
  const height = lanes * 16 + 70

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white p-4">
      <svg width={width} height={height} role="img">
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={40 + x(t)} x2={40 + x(t)} y1={24} y2={height - 24} stroke="#e5e7eb" strokeDasharray={i ? '3 3' : undefined} />
            <text x={40 + x(t)} y={16} textAnchor="middle" className="fill-gray-500 text-[10px]">
              {formatPrice(t)}
            </text>
          </g>
        ))}
        <line x1={40} x2={40 + plotW} y1={height - 24} y2={height - 24} stroke="#9ca3af" />
        {sorted.map((p, i) => (
          <circle
            key={p.key}
            cx={40 + x(p.price)}
            cy={height - 34 - laneOf[i] * 16}
            r={6}
            fill={colorFor(configOptions.indexOf(p.configuration))}
            opacity={0.85}
            stroke="#fff"
            strokeWidth={1}
          >
            <title>{`${p.company} — ${p.product}\n${p.systemType} · ${p.configuration}\n${formatPrice(p.price)}${
              p.annual ? ' per year' : ''
            }${p.published ? ' (published)' : ''}`}</title>
          </circle>
        ))}
      </svg>
      <div className="mt-2 flex flex-wrap gap-4">
        {configOptions.map((c) => (
          <span key={c} className="flex items-center gap-2 text-xs text-gray-700">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ background: colorFor(configOptions.indexOf(c)) }}
            />
            {c}
          </span>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-gray-500">
        One dot per product; stacked dots are products at a similar price. Hover a dot for the vendor and figure.
      </p>
    </div>
  )
}

/* ---------------------------------------------------------------- scorecard */

function Scorecard({ products, systemOptions }: { products: Product[]; systemOptions: string[] }) {
  const sorted = [...products].sort((a, b) => b.price - a.price)
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {sorted.map((p) => {
        const color = colorFor(systemOptions.indexOf(p.systemType))
        return (
          <div key={p.key} className="rounded-lg border border-gray-200 bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-gray-900">{p.product}</div>
                <div className="text-xs text-gray-600">{p.company}</div>
              </div>
              <div className="text-right">
                <div className="text-base font-bold" style={{ color }}>
                  {formatPrice(p.price)}
                  {p.annual && <span className="ml-1 text-[10px] font-medium text-gray-500">/year</span>}
                </div>
                {p.published && <div className="text-[10px] font-medium text-gray-500">published price</div>}
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <span className="rounded-full px-2 py-0.5 text-[10px] font-medium text-white" style={{ background: color }}>
                {p.systemType}
              </span>
              <span className="rounded-full border border-gray-300 px-2 py-0.5 text-[10px] text-gray-700">
                {p.configuration}
              </span>
            </div>
            <ul className="mt-3 space-y-1.5">
              {p.criteria.map((c, i) => (
                <li key={i} className="flex items-baseline justify-between gap-3 text-[11px]">
                  <span className="text-gray-600">{c.group}</span>
                  <span className="shrink-0 font-semibold text-gray-900">{c.outcome}</span>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </div>
  )
}
