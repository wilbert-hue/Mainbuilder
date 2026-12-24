'use client'

import { useEffect, useState } from 'react'
import { dashboardIdFromParam } from '@/lib/dashboard-slug'
import { useParams } from 'next/navigation'
import { useDashboardStore } from '@/lib/store'
import { DashboardShell } from '@/components/DashboardShell'
import type { DashboardDocument } from '@/lib/dashboard-mongo'
import { parseIntelligenceCuts, parseIntelligenceSheet } from '@/lib/intelligence-sheet-types'
import { reviveBuyerSurvey } from '@/lib/buyer-survey-types'
import { reviveQuadrantReport } from '@/lib/quadrant-types'
import { parseTradeTables } from '@/lib/trade-tables'
import { parseOverallPricingBoard, parseCompanyPricingBoard } from '@/lib/pricing-boards'
import { isBrandId } from '@/lib/brand'
import { parseRelatedMarkets, type RelatedMarket } from '@/lib/related-markets'
import { slugifyDashboardName } from '@/lib/dashboard-slug'

export default function SharedDashboardPage() {
  const params = useParams()
  const rawParam = params?.id as string
  // Support both formats:
  //   new: "global-market-of-asp--cdabd5ce93d5f120ffddd3ee"  → extract after last "--"
  //   old: "cdabd5ce93d5f120ffddd3ee"                        → use as-is
  const id = dashboardIdFromParam(rawParam)

  const {
    setData,
    setDashboardName,
    setCustomerModuleLabel,
    setGeographyStripLabel,
    setIntelligenceCuts,
    setCustomerScope,
    setDistributorScope,
    setCurrency,
    setIntelligenceType,
    setRawIntelligenceData,
    setProposition2Data,
    setProposition3Data,
    setDistributorRawIntelligenceData,
    setDistributorProposition2Data,
    setDistributorProposition3Data,
    setRawMaterialSupplierData,
    setPricingAnalysisData,
    setOverallPricingData,
    setCompanyPricingData,
    setB2bSurveyData,
    setB2cSurveyData,
    setBuyerSurveyType,
    setQuadrantData,
    setTradeTables,
    setShowDemoNote,
    setShowDemoQuadrant,
    setShowDemoB2bSurvey,
    setShowDemoB2cSurvey,
    setLockedMarketAnalysis,
    setStaticCustomerProp1,
    setStaticDistributorProp1,
    setPreviewUnlocked,
    setSingleGeographyStrip,
    setLogoChoice,
    loadDefaultFilters,
    clearData,
  } = useDashboardStore()

  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [errorMsg, setErrorMsg] = useState('')
  /** Sibling markets, and which of them is on screen. */
  const [relatedMarkets, setRelatedMarkets] = useState<RelatedMarket[]>([])
  const [activeId, setActiveId] = useState(id)
  const [switching, setSwitching] = useState(false)

  async function load(targetId: string) {
    try {
      const res = await fetch(`/api/dashboards/${targetId}`)

      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || `HTTP ${res.status}`)
      }

      const snapshot: DashboardDocument = await res.json()

        // Clear any previously loaded dashboard before hydrating
        clearData()

        if (snapshot.data) {
          setData(snapshot.data)
          loadDefaultFilters()
        }
        setDashboardName(snapshot.name || null)
        setCustomerModuleLabel(snapshot.customerModuleLabel ?? null)
        setGeographyStripLabel(snapshot.geographyStripLabel ?? null)
        setIntelligenceCuts(parseIntelligenceCuts(snapshot.intelligenceCuts))
        setCustomerScope(snapshot.customerScope ?? null)
        setDistributorScope(snapshot.distributorScope ?? null)
        setCurrency(snapshot.currency || 'USD')
        if (snapshot.intelligenceType) setIntelligenceType(snapshot.intelligenceType)
        const rawIntel = parseIntelligenceSheet(snapshot.rawIntelligenceData)
        if (rawIntel) setRawIntelligenceData(rawIntel)
        const prop2 = parseIntelligenceSheet(snapshot.proposition2Data)
        if (prop2) setProposition2Data(prop2)
        const prop3 = parseIntelligenceSheet(snapshot.proposition3Data)
        if (prop3) setProposition3Data(prop3)
        const distRaw = parseIntelligenceSheet(snapshot.distributorRawIntelligenceData)
        if (distRaw) setDistributorRawIntelligenceData(distRaw)
        const distProp2 = parseIntelligenceSheet(snapshot.distributorProposition2Data)
        if (distProp2) setDistributorProposition2Data(distProp2)
        const distProp3 = parseIntelligenceSheet(snapshot.distributorProposition3Data)
        if (distProp3) setDistributorProposition3Data(distProp3)
        // Set either way: a dashboard without the module must not inherit the
        // directory of whichever one was read before it.
        setRawMaterialSupplierData(parseIntelligenceSheet(snapshot.rawMaterialSupplierData))
      if (snapshot.pricingAnalysisData) setPricingAnalysisData(snapshot.pricingAnalysisData)
      // Set either way, so a dashboard without a board does not inherit the last one.
      setOverallPricingData(parseOverallPricingBoard(snapshot.overallPricingData))
      setCompanyPricingData(parseCompanyPricingBoard(snapshot.companyPricingData))

      // Surveys are set unconditionally (null included) so a dashboard without
      // them never inherits the previously viewed dashboard's reports.
      setB2bSurveyData(reviveBuyerSurvey(snapshot.b2bSurveyData, 'b2b'))
      setB2cSurveyData(reviveBuyerSurvey(snapshot.b2cSurveyData, 'b2c'))
      setBuyerSurveyType(snapshot.buyerSurveyType ?? null)
      setQuadrantData(reviveQuadrantReport(snapshot.quadrantData))
      setTradeTables(parseTradeTables(snapshot.tradeTables))
      setShowDemoNote(snapshot.showDemoNote || false)
      setShowDemoQuadrant(snapshot.showDemoQuadrant || false)
      setShowDemoB2bSurvey(snapshot.showDemoB2bSurvey || false)
      setShowDemoB2cSurvey(snapshot.showDemoB2cSurvey || false)
      setLockedMarketAnalysis(snapshot.lockedMarketAnalysis || false)
      setStaticCustomerProp1(snapshot.staticCustomerProp1 || false)
      setStaticDistributorProp1(snapshot.staticDistributorProp1 || false)
      setPreviewUnlocked(snapshot.previewUnlocked || false)
      setSingleGeographyStrip(snapshot.singleGeographyStrip || false)
      setLogoChoice(isBrandId(snapshot.logoChoice) ? snapshot.logoChoice : 'coherent')
      setRelatedMarkets(parseRelatedMarkets(snapshot.relatedMarkets))
      setActiveId(targetId)

      setStatus('ready')
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load dashboard'
      setErrorMsg(msg)
      setStatus('error')
    }
  }

  useEffect(() => {
    if (!id) {
      setErrorMsg('Invalid dashboard link.')
      setStatus('error')
      return
    }
    load(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  /**
   * Switch markets in place. Each market is its own document, so this is a
   * fetch and a re-hydrate rather than a navigation — the reader keeps their
   * place on the page, and the address bar is rewritten so the link they copy
   * points at the market they are actually looking at.
   */
  async function switchMarket(market: RelatedMarket) {
    if (market.id === activeId || switching) return
    setSwitching(true)
    try {
      await load(market.id)
      const slug = `${slugifyDashboardName(market.name)}--${market.id}`
      window.history.replaceState(null, '', `/shared/${slug}`)
      window.scrollTo({ top: 0 })
    } finally {
      setSwitching(false)
    }
  }

  if (status === 'loading') {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-blue-600 mx-auto" />
          <p className="mt-4 text-lg text-gray-600">Loading dashboard…</p>
        </div>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="text-center max-w-md px-6">
          <div className="text-5xl mb-4">🔗</div>
          <h1 className="text-2xl font-bold text-gray-800 mb-2">Dashboard Not Found</h1>
          <p className="text-gray-500 mb-6">{errorMsg}</p>
          <a
            href="/dashboard-builder"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
          >
            Create a New Dashboard
          </a>
        </div>
      </div>
    )
  }

  // Pass readOnly so the "Dashboard Builder" button is hidden for clients
  return (
    <>
      {relatedMarkets.length > 1 && (
        <div className="sticky top-0 z-50 border-b border-gray-200 bg-white/95 backdrop-blur">
          <div className="container mx-auto flex flex-wrap items-center gap-2 px-6 py-2.5">
            <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
              Market
            </span>
            {relatedMarkets.map((market) => {
              const isActive = market.id === activeId
              return (
                <button
                  key={market.id}
                  type="button"
                  onClick={() => switchMarket(market)}
                  disabled={switching}
                  aria-current={isActive ? 'page' : undefined}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors disabled:cursor-wait ${
                    isActive
                      ? 'bg-blue-600 text-white'
                      : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                  }`}
                >
                  {market.label}
                </button>
              )
            })}
          </div>
        </div>
      )}
      <DashboardShell readOnly />
    </>
  )
}
