'use client'

/**
 * Overall Pricing — the market's list prices, one per system type and
 * configuration.
 *
 * The four views here are deliberately ones the rest of the dashboard does not
 * use. Market Analysis already owns the grouped bar, the line, the heatmap, the
 * table and the waterfall; repeating them would make a second pricing tab read
 * as a copy of the first. A ranking needs a dot plot, a shape comparison needs
 * a radar, a share needs a treemap and a spread needs a range plot.
 */

import { useMemo, useState } from 'react'
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Treemap,
  ResponsiveContainer,
  Tooltip,
} from 'recharts'
import { useDashboardStore } from '@/lib/store'
import { CHART_COLORS } from '@/lib/chart-theme'
import { DemoDataNote } from '@/components/DemoDataNote'
import { distinct, formatPrice, type OverallPricingRow } from '@/lib/pricing-boards'
import { PricingFilterBar, type FilterSpec } from '@/components/charts/PricingFilterBar'

type ViewId = 'ranking' | 'radar' | 'treemap' | 'spread'

const VIEWS: { id: ViewId; label: string; blurb: string }[] = [
  { id: 'ranking', label: 'Price Ranking', blurb: 'Every configuration ordered by list price' },
  { id: 'radar', label: 'Configuration Radar', blurb: 'The shape of each system type across configurations' },
  { id: 'treemap', label: 'Price Weight', blurb: 'Where the list price sits, system type by configuration' },
  { id: 'spread', label: 'Price Spread', blurb: 'The cheapest and dearest build of each system type' },
]

const colorFor = (i: number) => CHART_COLORS.primary[i % CHART_COLORS.primary.length]

export function OverallPricingView() {
  const { overallPricingData: report } = useDashboardStore()
  const [view, setView] = useState<ViewId>('ranking')
  const [systems, setSystems] = useState<string[]>([])
  const [configs, setConfigs] = useState<string[]>([])
  const [publishedOnly, setPublishedOnly] = useState(false)
  const [descending, setDescending] = useState(true)

  const allRows: OverallPricingRow[] = report?.rows ?? []
  const systemOptions = useMemo(() => distinct(allRows, 'systemType'), [allRows])
  const configOptions = useMemo(() => distinct(allRows, 'configuration'), [allRows])

  const rows = useMemo(
    () =>
      allRows.filter(
        (r) =>
          (!systems.length || systems.includes(r.systemType)) &&
          (!configs.length || configs.includes(r.configuration)) &&
          (!publishedOnly || r.published)
      ),
    [allRows, systems, configs, publishedOnly]
  )

  const stats = useMemo(() => {
    if (!rows.length) return null
    const prices = rows.map((r) => r.price)
    const total = prices.reduce((a, b) => a + b, 0)
    return {
      count: rows.length,
      low: Math.min(...prices),
      high: Math.max(...prices),
      mean: total / prices.length,
      published: rows.filter((r) => r.published).length,
    }
  }, [rows])

  if (!report) return null

  const filterSpecs: FilterSpec[] = [
    { label: 'System type', options: systemOptions, selected: systems, onChange: setSystems },
    { label: 'Configuration', options: configOptions, selected: configs, onChange: setConfigs },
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
          { label: 'Highest first', value: descending, onChange: setDescending },
        ]}
        onReset={() => {
          setSystems([])
          setConfigs([])
          setPublishedOnly(false)
        }}
        matched={rows.length}
        total={allRows.length}
      />

      {stats && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Kpi label="Priced builds" value={String(stats.count)} />
          <Kpi label="Entry price" value={formatPrice(stats.low)} />
          <Kpi label="Average price" value={formatPrice(stats.mean)} />
          <Kpi label="Top price" value={formatPrice(stats.high)} />
          <Kpi label="Published prices" value={`${stats.published} of ${stats.count}`} />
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

      {!rows.length ? (
        <EmptyState />
      ) : view === 'ranking' ? (
        <RankingPlot rows={rows} descending={descending} systemOptions={systemOptions} />
      ) : view === 'radar' ? (
        <RadarPanel rows={rows} configOptions={configOptions} systemOptions={systemOptions} />
      ) : view === 'treemap' ? (
        <TreemapPanel rows={rows} systemOptions={systemOptions} />
      ) : (
        <SpreadPlot rows={rows} systemOptions={systemOptions} />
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
      No priced build matches these filters.
    </div>
  )
}

/* ------------------------------------------------------------------ ranking */

/**
 * A lollipop plot: a stem from the axis to a dot at the price.
 *
 * Bars of this many categories turn into a wall of ink; the dot carries the
 * value and the stem only connects it, so thirty rows stay readable.
 */
function RankingPlot({
  rows,
  descending,
  systemOptions,
}: {
  rows: OverallPricingRow[]
  descending: boolean
  systemOptions: string[]
}) {
  const sorted = [...rows].sort((a, b) => (descending ? b.price - a.price : a.price - b.price))
  const max = Math.max(...sorted.map((r) => r.price))
  const rowH = 30
  const labelW = 240
  const width = 980
  const plotW = width - labelW - 90

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white p-4">
      <svg width={width} height={sorted.length * rowH + 28} role="img">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            <line
              x1={labelW + plotW * t}
              x2={labelW + plotW * t}
              y1={18}
              y2={sorted.length * rowH + 18}
              stroke="#e5e7eb"
              strokeDasharray={t ? '3 3' : undefined}
            />
            <text x={labelW + plotW * t} y={12} textAnchor="middle" className="fill-gray-500 text-[10px]">
              {formatPrice(max * t)}
            </text>
          </g>
        ))}
        {sorted.map((r, i) => {
          const y = 18 + i * rowH + rowH / 2
          const x = labelW + (plotW * r.price) / max
          const color = colorFor(systemOptions.indexOf(r.systemType))
          return (
            <g key={`${r.systemType}-${r.configuration}`}>
              <text x={labelW - 10} y={y + 4} textAnchor="end" className="fill-gray-700 text-[11px]">
                {r.systemType} · {r.configuration}
              </text>
              <line x1={labelW} x2={x} y1={y} y2={y} stroke={color} strokeWidth={2} opacity={0.45} />
              <circle cx={x} cy={y} r={6} fill={color} />
              {r.published && <circle cx={x} cy={y} r={10} fill="none" stroke={color} strokeWidth={1.5} />}
              <text x={x + 16} y={y + 4} className="fill-gray-900 text-[11px] font-semibold">
                {formatPrice(r.price)}
              </text>
            </g>
          )
        })}
      </svg>
      <p className="mt-2 text-[11px] text-gray-500">
        A ringed dot marks a published price; the rest are budget assumptions.
      </p>
    </div>
  )
}

/* -------------------------------------------------------------------- radar */

function RadarPanel({
  rows,
  configOptions,
  systemOptions,
}: {
  rows: OverallPricingRow[]
  configOptions: string[]
  systemOptions: string[]
}) {
  const systems = systemOptions.filter((s) => rows.some((r) => r.systemType === s))
  const data = configOptions
    .filter((c) => rows.some((r) => r.configuration === c))
    .map((config) => {
      const point: Record<string, string | number> = { config }
      for (const s of systems) {
        const hit = rows.find((r) => r.configuration === config && r.systemType === s)
        if (hit) point[s] = hit.price
      }
      return point
    })

  return (
    <div className="mx-auto max-w-2xl rounded-lg border border-gray-200 bg-white p-4">
      <ResponsiveContainer width="100%" height={460}>
        <RadarChart data={data} outerRadius="72%">
          <PolarGrid stroke="#e5e7eb" />
          <PolarAngleAxis dataKey="config" tick={{ fontSize: 11, fill: '#374151' }} />
          <PolarRadiusAxis tickFormatter={(v: number) => formatPrice(v)} tick={{ fontSize: 10, fill: '#9ca3af' }} />
          <Tooltip formatter={(v: number) => formatPrice(v)} />
          {systems.map((s, i) => (
            <Radar
              key={s}
              name={s}
              dataKey={s}
              stroke={colorFor(systemOptions.indexOf(s))}
              fill={colorFor(systemOptions.indexOf(s))}
              fillOpacity={0.18}
              strokeWidth={2}
            />
          ))}
        </RadarChart>
      </ResponsiveContainer>
      <div className="mt-2 flex flex-wrap gap-4">
        {systems.map((s) => (
          <span key={s} className="flex items-center gap-2 text-xs text-gray-700">
            <span
              className="inline-block h-2.5 w-2.5 rounded-sm"
              style={{ background: colorFor(systemOptions.indexOf(s)) }}
            />
            {s}
          </span>
        ))}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ treemap */

function TreemapPanel({ rows, systemOptions }: { rows: OverallPricingRow[]; systemOptions: string[] }) {
  // One flat node per configuration. Nesting the configurations under their
  // system type made recharts draw the parent rectangle over its children,
  // which left the larger tiles unlabelled; the system type is carried by the
  // tile's colour and its own label instead.
  const data = systemOptions
    .filter((s) => rows.some((r) => r.systemType === s))
    .flatMap((s) =>
      rows
        .filter((r) => r.systemType === s)
        .map((r) => ({
          name: `${r.systemType} · ${r.configuration}`,
          size: r.price,
          fill: colorFor(systemOptions.indexOf(s)),
        }))
    )

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4">
      <ResponsiveContainer width="100%" height={460}>
        <Treemap
          data={data}
          dataKey="size"
          stroke="#ffffff"
          content={<TreemapCell />}
          isAnimationActive={false}
        >
          <Tooltip formatter={(v: number) => formatPrice(v)} />
        </Treemap>
      </ResponsiveContainer>
      <p className="mt-2 text-[11px] text-gray-500">
        Each tile is one configuration, sized by its list price and shaded by system type.
      </p>
    </div>
  )
}

/** Recharts hands a cell its own payload; the label only fits on larger tiles. */
function TreemapCell(props: any) {
  const { x, y, width, height, name, size, fill, depth } = props
  if (depth === 0 || !Number.isFinite(size)) return null
  const [system, config] = String(name ?? '').split(' · ')
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} fill={fill} stroke="#fff" strokeWidth={2} opacity={0.92} />
      {width > 90 && height > 46 && (
        <>
          <text x={x + 8} y={y + 18} className="fill-white text-[11px] font-semibold">
            {config ?? system}
          </text>
          <text x={x + 8} y={y + 32} className="fill-white text-[10px] opacity-85">
            {system}
          </text>
          <text x={x + 8} y={y + 47} className="fill-white text-[11px] font-semibold opacity-95">
            {formatPrice(size)}
          </text>
        </>
      )}
    </g>
  )
}

/* ------------------------------------------------------------------- spread */

/** A range (dumbbell) plot: the cheapest and dearest build of each system type. */
function SpreadPlot({ rows, systemOptions }: { rows: OverallPricingRow[]; systemOptions: string[] }) {
  const groups = systemOptions
    .filter((s) => rows.some((r) => r.systemType === s))
    .map((s) => {
      const inGroup = rows.filter((r) => r.systemType === s)
      const prices = inGroup.map((r) => r.price)
      const low = Math.min(...prices)
      const high = Math.max(...prices)
      return {
        system: s,
        low,
        high,
        mean: prices.reduce((a, b) => a + b, 0) / prices.length,
        lowAt: inGroup.find((r) => r.price === low)!.configuration,
        highAt: inGroup.find((r) => r.price === high)!.configuration,
      }
    })

  const max = Math.max(...groups.map((g) => g.high))
  const rowH = 64
  const labelW = 190
  const width = 980
  const plotW = width - labelW - 120

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white p-4">
      <svg width={width} height={groups.length * rowH + 34} role="img">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            <line
              x1={labelW + plotW * t}
              x2={labelW + plotW * t}
              y1={20}
              y2={groups.length * rowH + 20}
              stroke="#e5e7eb"
              strokeDasharray={t ? '3 3' : undefined}
            />
            <text x={labelW + plotW * t} y={13} textAnchor="middle" className="fill-gray-500 text-[10px]">
              {formatPrice(max * t)}
            </text>
          </g>
        ))}
        {groups.map((g, i) => {
          const y = 20 + i * rowH + rowH / 2
          const x1 = labelW + (plotW * g.low) / max
          const x2 = labelW + (plotW * g.high) / max
          const xm = labelW + (plotW * g.mean) / max
          const color = colorFor(systemOptions.indexOf(g.system))
          return (
            <g key={g.system}>
              <text x={labelW - 10} y={y + 4} textAnchor="end" className="fill-gray-800 text-xs font-semibold">
                {g.system}
              </text>
              <line x1={x1} x2={x2} y1={y} y2={y} stroke={color} strokeWidth={6} opacity={0.3} strokeLinecap="round" />
              <line x1={xm} x2={xm} y1={y - 11} y2={y + 11} stroke={color} strokeWidth={2} strokeDasharray="3 2" />
              <circle cx={x1} cy={y} r={7} fill="#fff" stroke={color} strokeWidth={3} />
              <circle cx={x2} cy={y} r={7} fill={color} />
              <text x={x1} y={y - 16} textAnchor="middle" className="fill-gray-600 text-[10px]">
                {formatPrice(g.low)} · {g.lowAt}
              </text>
              <text x={x2} y={y + 24} textAnchor="middle" className="fill-gray-900 text-[10px] font-semibold">
                {formatPrice(g.high)} · {g.highAt}
              </text>
            </g>
          )
        })}
      </svg>
      <p className="mt-2 text-[11px] text-gray-500">
        Hollow dot: cheapest build. Filled dot: dearest. The dashed tick is the system type&apos;s average.
      </p>
    </div>
  )
}
