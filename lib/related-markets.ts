/**
 * Sibling markets reachable from a dashboard's market switcher.
 *
 * A multi-market study is delivered as one link. Each market remains its own
 * dashboard document — its own modules, its own share URL, its own size budget
 * — and every one of them carries the same list of siblings. The shared page
 * turns that list into a strip and swaps between them in place.
 *
 * Keeping the markets as separate documents rather than nesting four payloads
 * in one is what keeps this cheap: nothing about saving, offloading to object
 * storage or loading a single market changes.
 */

import { isValidDashboardId } from './dashboard-slug'

export interface RelatedMarket {
  /** The market's full name, which is what its own share URL is slugged from. */
  name: string
  /** Short form for the switcher tab; falls back to the full name. */
  label: string
  id: string
}

/** The most markets one switcher will carry; beyond this the strip is unusable. */
const MAX_RELATED_MARKETS = 12

/**
 * Validate a stored or uploaded list. Anything malformed is dropped rather
 * than thrown on: a bad entry should cost one tab, not the whole dashboard.
 */
export function parseRelatedMarkets(value: unknown): RelatedMarket[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const out: RelatedMarket[] = []
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') continue
    const { name, label, id } = entry as Record<string, unknown>
    if (typeof name !== 'string' || typeof id !== 'string') continue
    const trimmed = name.trim()
    if (!trimmed || !isValidDashboardId(id) || seen.has(id)) continue
    seen.add(id)
    const short = typeof label === 'string' && label.trim() ? label.trim() : trimmed
    out.push({ name: trimmed, label: short, id })
    if (out.length >= MAX_RELATED_MARKETS) break
  }
  // A single entry is just this dashboard: there is nothing to switch between.
  return out.length > 1 ? out : []
}
