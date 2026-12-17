/**
 * Dashboard taxonomy — the report's scope expressed as a numbered outline.
 *
 * Everything here is derived from the uploaded market workbook (metadata +
 * dimensions), so the taxonomy always matches the data the dashboard charts.
 */

import type { ComparisonData } from '@/lib/types'

export interface TaxonomyNode {
  /** Display number, e.g. "1.2" or "1.2.3". */
  number: string
  label: string
  children: TaxonomyNode[]
}

export interface TaxonomyGroup {
  /** Heading, e.g. "System Type Insights (Revenue, USD Mn, 2021 - 2033)". */
  title: string
  nodes: TaxonomyNode[]
}

export interface TaxonomySection {
  title: string
  groups: TaxonomyGroup[]
}

export interface Taxonomy {
  marketName: string
  /** "Revenue, USD Mn, 2021 - 2033" — reused in every group heading. */
  scope: string
  sections: TaxonomySection[]
}

/** "Million" → "Mn", "Billion" → "Bn"; anything else passes through. */
function abbreviateUnit(unit: string): string {
  const u = (unit || '').trim().toLowerCase()
  if (u.startsWith('bn') || u.startsWith('billion')) return 'Bn'
  if (u.startsWith('mn') || u.startsWith('million')) return 'Mn'
  if (u.startsWith('tn') || u.startsWith('trillion')) return 'Tn'
  if (u.startsWith('th') || u.startsWith('thousand')) return 'Th'
  return unit || ''
}

/** "By System Type" → "System Type"; the "Insights" suffix is added by the caller. */
function segmentTypeLabel(type: string): string {
  return type.replace(/^by\s+/i, '').trim() || type
}

export function buildTaxonomy(data: ComparisonData, dashboardName?: string | null): Taxonomy | null {
  if (!data?.dimensions) return null

  const meta = data.metadata
  const years = meta?.years || []
  const first = meta?.start_year ?? years[0]
  const last = meta?.forecast_year ?? years[years.length - 1]
  const unit = [meta?.currency, abbreviateUnit(meta?.value_unit || '')].filter(Boolean).join(' ')
  const scope = ['Revenue', unit, first && last ? `${first} - ${last}` : '']
    .filter(Boolean)
    .join(', ')

  const sections: TaxonomySection[] = []

  // ── Market segmentation ────────────────────────────────────────────────
  const segments = data.dimensions.segments || {}
  const segmentGroups: TaxonomyGroup[] = Object.entries(segments)
    .filter(([, dim]) => dim?.items?.length)
    .map(([type, dim], groupIndex) => {
      const hierarchy = dim.hierarchy || {}
      /**
       * A segment tree as deep as the workbook made it. This used to stop one
       * level below the type, which left a three-level segmentation showing
       * its middle rows and not the products inside them. A label is followed
       * only once down any one branch, so a hierarchy that names itself
       * somewhere beneath itself cannot loop here.
       */
      const branch = (label: string, number: string, seen: Set<string>): TaxonomyNode => ({
        number,
        label,
        children: seen.has(label)
          ? []
          : (hierarchy[label] || []).map((child, j) =>
              branch(child, `${number}.${j + 1}`, new Set([...seen, label]))
            ),
      })
      const nodes = dim.items.map((item, i) => branch(item, `${groupIndex + 1}.${i + 1}`, new Set()))
      return { title: `${segmentTypeLabel(type)} Insights (${scope})`, nodes }
    })

  if (segmentGroups.length) {
    sections.push({ title: 'Market Segmentation', groups: segmentGroups })
  }

  // ── Geographical coverage ──────────────────────────────────────────────
  const geo = data.dimensions.geographies
  const hierarchy = geo?.geography_hierarchy || geo?.countries || {}
  const keys = Object.keys(hierarchy)

  /**
   * Only the top of the tree starts a numbered entry. A geography that is
   * listed beneath another one belongs there and nowhere else: listing every
   * key at the top printed the middle of the tree twice — "EU-5 Countries"
   * once as a child of the parent territory and again as a heading of its
   * own, with the five countries under it.
   *
   * A hierarchy whose keys are all children of one another leaves no root to
   * start from, so the keys are used as they were before.
   */
  const children = new Set(keys.flatMap((key) => hierarchy[key] || []))
  const roots = keys.filter((key) => !children.has(key))
  const tops = roots.length ? roots : keys.length ? keys : geo?.regions || []

  if (tops.length) {
    /**
     * The tree as deep as the data makes it, matching how the segment trees
     * above are built. A label is followed only once down any one branch, so
     * a hierarchy that names itself beneath itself cannot loop here.
     */
    const branch = (label: string, number: string, seen: Set<string>): TaxonomyNode => ({
      number,
      label,
      children: seen.has(label)
        ? []
        : (hierarchy[label] || []).map((child, j) =>
            branch(child, `${number}.${j + 1}`, new Set([...seen, label]))
          ),
    })
    const nodes = tops.map((top, i) => branch(top, `${segmentGroups.length + 1}.${i + 1}`, new Set()))
    sections.push({
      title: 'Geographical Coverage',
      groups: [{ title: `Regional Insights (${scope})`, nodes }],
    })
  }

  if (!sections.length) return null

  return {
    marketName: dashboardName || meta?.market_name || 'Market',
    scope,
    sections,
  }
}
