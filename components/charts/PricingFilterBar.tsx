'use client'

/**
 * The filter strip both pricing boards sit under.
 *
 * Each filter is a chip row rather than a dropdown: the option counts here are
 * small (five system types, six configurations), and chips show what is
 * selected without being opened. An empty selection means "all", which keeps
 * the default state readable rather than listing every option back.
 */

import { RotateCcw } from 'lucide-react'

export interface FilterSpec {
  label: string
  options: string[]
  selected: string[]
  onChange: (next: string[]) => void
  /** Collapse past this many options, so a 28-company list does not fill the page. */
  collapseAfter?: number
}

export interface ToggleSpec {
  label: string
  value: boolean
  onChange: (next: boolean) => void
}

export function PricingFilterBar({
  filters,
  toggles = [],
  onReset,
  matched,
  total,
}: {
  filters: FilterSpec[]
  toggles?: ToggleSpec[]
  onReset: () => void
  matched: number
  total: number
}) {
  const active = filters.some((f) => f.selected.length) || toggles.some((t) => t.value)

  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Filters</span>
        <div className="flex items-center gap-3">
          <span className="text-xs text-gray-600">
            Showing <span className="font-semibold text-gray-900">{matched.toLocaleString()}</span> of{' '}
            {total.toLocaleString()} rows
          </span>
          {active && (
            <button
              onClick={onReset}
              className="flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-100"
            >
              <RotateCcw className="h-3 w-3" />
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="space-y-3">
        {filters.map((f) => (
          <ChipRow key={f.label} spec={f} />
        ))}
      </div>

      {toggles.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-4 border-t border-gray-200 pt-3">
          {toggles.map((t) => (
            <label key={t.label} className="flex cursor-pointer items-center gap-2 text-xs text-gray-700">
              <input
                type="checkbox"
                checked={t.value}
                onChange={(e) => t.onChange(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-gray-300 text-[#1A759F] focus:ring-[#1A759F]"
              />
              {t.label}
            </label>
          ))}
        </div>
      )}
    </div>
  )
}

function ChipRow({ spec }: { spec: FilterSpec }) {
  const toggle = (opt: string) =>
    spec.onChange(
      spec.selected.includes(opt) ? spec.selected.filter((o) => o !== opt) : [...spec.selected, opt]
    )

  return (
    <div>
      <div className="mb-1.5 text-[11px] font-medium text-gray-600">
        {spec.label}
        {spec.selected.length > 0 && (
          <span className="ml-1.5 text-gray-400">({spec.selected.length} selected)</span>
        )}
      </div>
      <div
        className={`flex flex-wrap gap-1.5 ${
          spec.collapseAfter && spec.options.length > spec.collapseAfter
            ? 'max-h-24 overflow-y-auto pr-1'
            : ''
        }`}
      >
        {spec.options.map((opt) => {
          const on = spec.selected.includes(opt)
          return (
            <button
              key={opt}
              onClick={() => toggle(opt)}
              className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                on
                  ? 'border-[#1A759F] bg-[#1A759F] text-white'
                  : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400'
              }`}
            >
              {opt}
            </button>
          )
        })}
      </div>
    </div>
  )
}
