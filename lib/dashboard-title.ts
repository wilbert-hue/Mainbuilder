/**
 * Dashboard heading text.
 *
 * A survey-backed dashboard names the modules it ships with under the market
 * name. It lists only the modules that are actually loaded: a dashboard built
 * from a buyer survey alone used to advertise the full suite — customer and
 * distributor directories, a vendor quadrant, a forecast — none of which it
 * carried, which reads as four broken promises to whoever opens the link.
 */

export interface SuiteModules {
  /** Customer Intelligence directory. */
  customer: boolean
  /** Distributor / channel-partner directory. */
  distributor: boolean
  /** Vendor Intelligence, i.e. the Coherent Quadrant. */
  vendor: boolean
  /** Voice of Customer — the B2B buyer survey. */
  b2b: boolean
  /** Future Outlook, which is drawn from the market model. */
  outlook: boolean
}

const MODULE_LABELS: Array<[keyof SuiteModules, string]> = [
  ['customer', 'Customer Intelligence'],
  ['distributor', 'Distributor Intelligence'],
  ['vendor', 'Vendor Intelligence'],
  ['b2b', 'Voice of Customer - B2B'],
  ['outlook', 'Future Outlook'],
]

/** Every module the platform can ship, in display order. */
export const SUITE_MODULES = MODULE_LABELS.map(([, label]) => label)

/** The modules present, in display order. */
export function suiteModuleList(present: SuiteModules): string[] {
  return MODULE_LABELS.filter(([key]) => present[key]).map(([, label]) => label)
}

/**
 * The modules line rendered under the market name, or "" when not applicable.
 *
 * The line belongs to the survey presentation, so it appears only once a buyer
 * survey is loaded — `present.b2b` is both the trigger and a listed module.
 */
export function suiteSubtitle(present: SuiteModules): string {
  if (!present.b2b) return ''
  return suiteModuleList(present).join(', ')
}

/** Market name with its module list appended. */
export function expandDashboardTitle(name: string, present: SuiteModules): string {
  const base = name.trim()
  const modules = base ? suiteSubtitle(present) : ''
  return modules ? `${base}, ${modules}` : base
}
