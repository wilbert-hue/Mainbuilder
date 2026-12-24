/**
 * The two pricing boards.
 *
 * "Overall Pricing" is a price per system type and configuration — a small
 * grid of list prices. "Company Level Pricing" is the same market read vendor
 * by vendor: one price per product, repeated across the performance criteria
 * that product is measured on.
 *
 * Both are stored verbatim as rows and charted in the browser, so the shapes
 * here are deliberately flat: a chart decides how to aggregate, not the store.
 */

/** One list price in the overall board. */
export interface OverallPricingRow {
  systemType: string
  configuration: string
  price: number
  /** The workbook marks a published price with an asterisk; a budget figure has none. */
  published: boolean
}

/** One company's price against one performance criterion. */
export interface CompanyPricingRow {
  company: string
  product: string
  systemType: string
  configuration: string
  parameterGroup: string
  /** The outcome the criterion is measured against, e.g. "Scheduled uptime ≥ 99%". */
  outcome: string
  price: number
  published: boolean
  /** A dagger in the workbook marks a historical component total. */
  historical: boolean
  /** Software is licensed annually; hardware is a one-off system price. */
  annual: boolean
}

export interface OverallPricingReport {
  title: string
  subtitle?: string
  /** The workbook's own basis note, shown above the charts. */
  basis?: string
  currency: string
  /** True when the figures are illustrative rather than researched. */
  isDemo?: boolean
  rows: OverallPricingRow[]
}

export interface CompanyPricingReport {
  title: string
  subtitle?: string
  basis?: string
  currency: string
  isDemo?: boolean
  rows: CompanyPricingRow[]
}

/** Money as the boards print it: $1.2M, $85.0K, $1,099. */
export function formatPrice(value: number): string {
  if (!Number.isFinite(value)) return '—'
  if (Math.abs(value) >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`
  if (Math.abs(value) >= 10_000) return `$${(value / 1_000).toFixed(0)}K`
  if (Math.abs(value) >= 1_000) return `$${(value / 1_000).toFixed(1)}K`
  return `$${Math.round(value).toLocaleString()}`
}

/** The five-number summary a box plot draws, on a sorted copy of the input. */
export function quartiles(values: number[]): {
  min: number
  q1: number
  median: number
  q3: number
  max: number
  count: number
} | null {
  const v = values.filter((n) => Number.isFinite(n)).sort((a, b) => a - b)
  if (!v.length) return null
  // Linear interpolation between order statistics, so a four-value set does
  // not collapse its hinges onto the extremes.
  const at = (p: number) => {
    const i = (v.length - 1) * p
    const lo = Math.floor(i)
    const hi = Math.ceil(i)
    return lo === hi ? v[lo] : v[lo] + (v[hi] - v[lo]) * (i - lo)
  }
  return { min: v[0], q1: at(0.25), median: at(0.5), q3: at(0.75), max: v[v.length - 1], count: v.length }
}

/** Distinct values of one field, in first-seen order. */
export function distinct<T, K extends keyof T>(rows: T[], field: K): string[] {
  const seen: string[] = []
  for (const r of rows) {
    const v = String(r[field] ?? '').trim()
    if (v && !seen.includes(v)) seen.push(v)
  }
  return seen
}

/* ------------------------------------------------------------ server parse */

const str = (v: unknown, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const num = (v: unknown) => {
  const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(/[^0-9.-]/g, ''))
  return Number.isFinite(n) ? n : NaN
}
const bool = (v: unknown) => v === true

/** How many rows a stored board may carry, so a bad payload cannot fill a document. */
const MAX_ROWS = 5000

/**
 * Read a board off a save request.
 *
 * Returns null for anything that is not a board with at least one priced row,
 * which is what the dashboard's "is this module present?" check reads.
 */
export function parseOverallPricingBoard(input: unknown): OverallPricingReport | null {
  if (!input || typeof input !== 'object') return null
  const src = input as Record<string, unknown>
  const rows = Array.isArray(src.rows) ? src.rows.slice(0, MAX_ROWS) : []
  const parsed: OverallPricingRow[] = []
  for (const r of rows) {
    if (!r || typeof r !== 'object') continue
    const row = r as Record<string, unknown>
    const price = num(row.price)
    const systemType = str(row.systemType, 120)
    const configuration = str(row.configuration, 120)
    if (!systemType || !configuration || !Number.isFinite(price)) continue
    parsed.push({ systemType, configuration, price, published: bool(row.published) })
  }
  if (!parsed.length) return null
  return {
    title: str(src.title, 160) || 'Overall Pricing',
    subtitle: str(src.subtitle, 300) || undefined,
    basis: str(src.basis, 800) || undefined,
    currency: str(src.currency, 8) || 'USD',
    isDemo: bool(src.isDemo),
    rows: parsed,
  }
}

export function parseCompanyPricingBoard(input: unknown): CompanyPricingReport | null {
  if (!input || typeof input !== 'object') return null
  const src = input as Record<string, unknown>
  const rows = Array.isArray(src.rows) ? src.rows.slice(0, MAX_ROWS) : []
  const parsed: CompanyPricingRow[] = []
  for (const r of rows) {
    if (!r || typeof r !== 'object') continue
    const row = r as Record<string, unknown>
    const price = num(row.price)
    const company = str(row.company, 160)
    const product = str(row.product, 160)
    if (!company || !product || !Number.isFinite(price)) continue
    parsed.push({
      company,
      product,
      systemType: str(row.systemType, 120),
      configuration: str(row.configuration, 120),
      parameterGroup: str(row.parameterGroup, 160),
      outcome: str(row.outcome, 300),
      price,
      published: bool(row.published),
      historical: bool(row.historical),
      annual: bool(row.annual),
    })
  }
  if (!parsed.length) return null
  return {
    title: str(src.title, 160) || 'Company Level Pricing',
    subtitle: str(src.subtitle, 300) || undefined,
    basis: str(src.basis, 800) || undefined,
    currency: str(src.currency, 8) || 'USD',
    isDemo: bool(src.isDemo),
    rows: parsed,
  }
}
