'use client'

import { useState, useEffect, type Dispatch, type SetStateAction } from 'react'
import { useRouter } from 'next/navigation'
import { Upload, Loader2, CheckCircle2, XCircle, FileSpreadsheet, Eye, Users, Building2, ArrowRight, TrendingUp, DollarSign, LayoutList, X, FileJson, Factory, ShoppingCart, Grid2x2 } from 'lucide-react'
import Image from 'next/image'
import { useDashboardStore } from '@/lib/store'
import type { ComparisonData } from '@/lib/types'
import { IntelligenceDataInput, type IntelligenceMode } from '@/components/dashboard-builder/IntelligenceDataInput'
import { BuyerSurveyDataInput, type BuyerSurveyMode } from '@/components/dashboard-builder/BuyerSurveyDataInput'
import { parseBuyerSurvey, type BuyerSurveyKind } from '@/lib/buyer-survey-types'
import { parseQuadrantReport } from '@/lib/quadrant-types'
import {
  buildStaticCustomerTemplate,
  buildStaticDistributorTemplate,
} from '@/lib/static-customer-template'
import { postDashboardSave } from '@/lib/share-upload'
import { snapshotFile, fileBytes, wasUnreadableAtPick } from '@/lib/file-bytes'
import { AuthStatus } from '@/components/AuthStatus'
import { PreviousDashboards } from '@/components/PreviousDashboards'
import { PasteDataBox } from '@/components/PasteDataBox'

function modeToStoreType(m: IntelligenceMode): 'customer' | 'distributor' | 'both' | null {
  if (m.customer && m.distributor) return 'both'
  if (m.customer) return 'customer'
  if (m.distributor) return 'distributor'
  return null
}

function surveyModeToStoreType(m: BuyerSurveyMode): 'b2b' | 'b2c' | 'both' | null {
  if (m.b2b && m.b2c) return 'both'
  if (m.b2b) return 'b2b'
  if (m.b2c) return 'b2c'
  return null
}

export default function DashboardBuilderPage() {
  const router = useRouter()
  const { 
    setData, 
    setLoading, 
    setError, 
    clearData,
    setIntelligenceType,
    setParentHeaders,
    setRawIntelligenceData,
    setProposition2Data,
    setProposition3Data,
    setDistributorRawIntelligenceData,
    setDistributorProposition2Data,
    setDistributorProposition3Data,
    setCompetitiveIntelligenceData,
    setPricingAnalysisData,
    setB2bSurveyData,
    setB2cSurveyData,
    setBuyerSurveyType,
    setQuadrantData,
    setDashboardName,
    setCurrency,
    setShowDemoNote,
    setShowDemoQuadrant,
    setShowDemoB2bSurvey,
    setShowDemoB2cSurvey,
    logoChoice,
    setLogoChoice,
    staticCustomerProp1,
    setStaticCustomerProp1,
    staticDistributorProp1,
    setStaticDistributorProp1,
    setDashboardId,
    dashboardName: storedDashboardName,
  } = useDashboardStore()
  
  // Section 1: Market Intelligence
  const [dashboardNameInput, setDashboardNameInput] = useState('India Market Analysis')
  const [currencyInput, setCurrencyInput] = useState<'USD' | 'INR' | 'EUR'>('USD')
  const [volumeUnitInput, setVolumeUnitInput] = useState<
    'million-units' | 'units' | 'th-units' | 'tons'
  >('units')
  const [valueFile, setValueFile] = useState<File | null>(null)
  const [volumeFile, setVolumeFile] = useState<File | null>(null)
  const [crossValueFile, setCrossValueFile] = useState<File | null>(null)
  const [crossVolumeFile, setCrossVolumeFile] = useState<File | null>(null)
  const [isProcessingMarket, setIsProcessingMarket] = useState(false)
  const [marketStatus, setMarketStatus] = useState<'idle' | 'processing' | 'success' | 'error'>('idle')
  const [marketStatusMessage, setMarketStatusMessage] = useState('')
  const [processedData, setProcessedData] = useState<ComparisonData | null>(null)
  const [showDemoNoteToggle, setShowDemoNoteToggle] = useState(false)
  const [showDemoQuadrantToggle, setShowDemoQuadrantToggle] = useState(false)
  const [showDemoB2bSurveyToggle, setShowDemoB2bSurveyToggle] = useState(false)
  const [showDemoB2cSurveyToggle, setShowDemoB2cSurveyToggle] = useState(false)
  const [shareUrl, setShareUrl] = useState<string | null>(null)
  const [isGeneratingLink, setIsGeneratingLink] = useState(false)
  const [linkCopied, setLinkCopied] = useState(false)
  const [shareLinkError, setShareLinkError] = useState<string | null>(null)
  
  // Section 2: Intelligence Data (Optional)
  const [intelMode, setIntelMode] = useState<IntelligenceMode>({ customer: true, distributor: false })
  const [customerIntelFile, setCustomerIntelFile] = useState<File | null>(null)
  const [customerIntelFileData, setCustomerIntelFileData] = useState<{ name: string; data: string } | null>(null)
  const [distributorIntelFile, setDistributorIntelFile] = useState<File | null>(null)
  const [distributorIntelFileData, setDistributorIntelFileData] = useState<{ name: string; data: string } | null>(null)
  const [intelProcessing, setIntelProcessing] = useState<null | 'customer' | 'distributor'>(null)
  const [customerIntelStatus, setCustomerIntelStatus] = useState<'idle' | 'processing' | 'success' | 'error'>('idle')
  const [customerIntelStatusMessage, setCustomerIntelStatusMessage] = useState('')
  const [distributorIntelStatus, setDistributorIntelStatus] = useState<'idle' | 'processing' | 'success' | 'error'>('idle')
  const [distributorIntelStatusMessage, setDistributorIntelStatusMessage] = useState('')
  const [activeTab, setActiveTab] = useState<'market' | 'intelligence' | 'competitive' | 'pricing' | 'survey' | 'quadrant' | 'previous'>('market')

  useEffect(() => {
    setIntelligenceType(modeToStoreType(intelMode))
  }, [intelMode, setIntelligenceType])

  const [isDraggingValue, setIsDraggingValue] = useState(false)
  const [isDraggingVolume, setIsDraggingVolume] = useState(false)
  const [isDraggingCustomerIntel, setIsDraggingCustomerIntel] = useState(false)
  const [isDraggingDistributorIntel, setIsDraggingDistributorIntel] = useState(false)

  // Section 3: Competitive Intelligence Data
  const [competitiveFile, setCompetitiveFile] = useState<File | null>(null)
  const [isProcessingCompetitive, setIsProcessingCompetitive] = useState(false)
  const [competitiveStatus, setCompetitiveStatus] = useState<'idle' | 'processing' | 'success' | 'error'>('idle')
  const [competitiveStatusMessage, setCompetitiveStatusMessage] = useState('')

  // Section 4: Pricing Analysis Data
  const [pricingFile, setPricingFile] = useState<File | null>(null)
  const [isProcessingPricing, setIsProcessingPricing] = useState(false)
  const [pricingStatus, setPricingStatus] = useState<'idle' | 'processing' | 'success' | 'error'>('idle')
  const [pricingStatusMessage, setPricingStatusMessage] = useState('')

  // Section 5: B2B / B2C buyer survey JSON
  const [surveyMode, setSurveyMode] = useState<BuyerSurveyMode>({ b2b: true, b2c: false })
  const [b2bSurveyFile, setB2bSurveyFile] = useState<File | null>(null)
  const [b2cSurveyFile, setB2cSurveyFile] = useState<File | null>(null)
  const [b2bSurveyStatus, setB2bSurveyStatus] = useState<'idle' | 'processing' | 'success' | 'error'>('idle')
  const [b2cSurveyStatus, setB2cSurveyStatus] = useState<'idle' | 'processing' | 'success' | 'error'>('idle')
  const [b2bSurveyStatusMessage, setB2bSurveyStatusMessage] = useState('')
  const [b2cSurveyStatusMessage, setB2cSurveyStatusMessage] = useState('')
  const [isDraggingB2bSurvey, setIsDraggingB2bSurvey] = useState(false)
  const [isDraggingB2cSurvey, setIsDraggingB2cSurvey] = useState(false)

  // Section 6: Coherent Quadrant JSON
  const [quadrantFile, setQuadrantFile] = useState<File | null>(null)
  const [quadrantStatus, setQuadrantStatus] = useState<'idle' | 'processing' | 'success' | 'error'>('idle')
  const [quadrantStatusMessage, setQuadrantStatusMessage] = useState('')
  const [isDraggingQuadrant, setIsDraggingQuadrant] = useState(false)

  // Keep the store in step with the survey checkboxes. Turning a type off also
  // drops its report, so the dashboard never shows a tab the user disabled.
  useEffect(() => {
    setBuyerSurveyType(surveyModeToStoreType(surveyMode))
    if (!surveyMode.b2b) {
      setB2bSurveyData(null)
      setB2bSurveyFile(null)
      setB2bSurveyStatus('idle')
      setB2bSurveyStatusMessage('')
    }
    if (!surveyMode.b2c) {
      setB2cSurveyData(null)
      setB2cSurveyFile(null)
      setB2cSurveyStatus('idle')
      setB2cSurveyStatusMessage('')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surveyMode])

  /**
   * A market file the machine would not hand over, said while the user is
   * still at the picker. The upload is not abandoned — Process tries the disk
   * again — so this is a warning about the machine, not a refusal.
   */
  const warnUnreadable = (message: string) => {
    setMarketStatus('error')
    setMarketStatusMessage(message)
  }

  const handleValueFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setValueFile(snapshotFile(e.target.files[0], warnUnreadable))
      setMarketStatus('idle')
      setMarketStatusMessage('')
      setProcessedData(null)
    }
  }

  const handleVolumeFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setVolumeFile(snapshotFile(e.target.files[0], warnUnreadable))
    }
  }

  const handleCrossValueFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setCrossValueFile(snapshotFile(e.target.files[0], warnUnreadable))
    }
  }

  const handleCrossVolumeFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setCrossVolumeFile(snapshotFile(e.target.files[0], warnUnreadable))
    }
  }

  const readIntelFileToState = (
    file: File,
    setFile: Dispatch<SetStateAction<File | null>>,
    setFileData: Dispatch<SetStateAction<{ name: string; data: string } | null>>,
    setStatus: Dispatch<SetStateAction<'idle' | 'processing' | 'success' | 'error'>>,
    setStatusMessage: Dispatch<SetStateAction<string>>
  ) => {
    setFile(file)
    setStatus('idle')
    setStatusMessage('Reading file...')

    const reader = new FileReader()

    reader.onload = (event) => {
      try {
        const result = event.target?.result as string
        if (result) {
          const base64 = result.split(',')[1]
          if (base64) {
            setFileData({ name: file.name, data: base64 })
            setStatusMessage('')
            console.log('Intelligence file read successfully:', file.name, 'base64 length:', base64.length)
          } else {
            throw new Error('Failed to extract base64 data')
          }
        } else {
          throw new Error('FileReader returned empty result')
        }
      } catch (error: any) {
        console.error('Error processing file:', error)
        setStatus('error')
        setStatusMessage(`Error reading file: ${error.message}`)
        setFileData(null)
      }
    }

    reader.onerror = () => {
      console.error('FileReader error:', reader.error)
      setStatus('error')
      const errorMsg = reader.error?.message || 'Unknown error'
      if (errorMsg.includes('NotReadableError') || reader.error?.name === 'NotReadableError') {
        setStatusMessage('File cannot be read due to Windows permissions. Please copy the file to your Documents folder and try again.')
      } else {
        setStatusMessage(`Error reading file: ${errorMsg}`)
      }
      setFileData(null)
    }

    reader.readAsDataURL(file)
  }

  const handleCustomerIntelFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) {
      readIntelFileToState(f, setCustomerIntelFile, setCustomerIntelFileData, setCustomerIntelStatus, setCustomerIntelStatusMessage)
    }
  }

  const handleDistributorIntelFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) {
      readIntelFileToState(
        f,
        setDistributorIntelFile,
        setDistributorIntelFileData,
        setDistributorIntelStatus,
        setDistributorIntelStatusMessage
      )
    }
  }

  const handleCompetitiveFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setCompetitiveFile(snapshotFile(e.target.files[0], (m) => { setCompetitiveStatus('error'); setCompetitiveStatusMessage(m) }))
      setCompetitiveStatus('idle')
      setCompetitiveStatusMessage('')
    }
  }

  // Drag and drop handlers - these often have different permission handling
  const processDroppedFile = (
    file: File,
    setFile: (f: File) => void,
    setFileData: (d: { name: string; data: string } | null) => void,
    setStatus: (s: 'idle' | 'processing' | 'success' | 'error') => void,
    setStatusMessage: (m: string) => void
  ) => {
    // Validate file type
    const validTypes = ['.csv', '.xlsx', '.xls']
    const fileName = file.name.toLowerCase()
    const isValid = validTypes.some(type => fileName.endsWith(type))

    if (!isValid) {
      setStatus('error')
      setStatusMessage('Invalid file type. Please upload CSV, XLSX, or XLS files.')
      return
    }

    setFile(file)
    setStatus('idle')
    setStatusMessage('Reading dropped file...')

    // Read the file immediately using FileReader
    const reader = new FileReader()

    reader.onload = (event) => {
      try {
        const result = event.target?.result as string
        if (result) {
          const base64 = result.split(',')[1]
          if (base64) {
            setFileData({ name: file.name, data: base64 })
            setStatusMessage('File ready for upload!')
            console.log('Dropped file read successfully:', file.name, 'base64 length:', base64.length)
          } else {
            throw new Error('Failed to extract base64 data')
          }
        } else {
          throw new Error('FileReader returned empty result')
        }
      } catch (error: any) {
        console.error('Error processing dropped file:', error)
        setStatus('error')
        setStatusMessage(`Error reading file: ${error.message}`)
        setFileData(null)
      }
    }

    reader.onerror = () => {
      console.error('FileReader error for dropped file:', reader.error)
      setStatus('error')
      const errorMsg = reader.error?.message || 'Unknown error'
      if (errorMsg.includes('NotReadableError') || reader.error?.name === 'NotReadableError') {
        setStatusMessage('File cannot be read. Try copying the file to a different folder (e.g., Documents) first.')
      } else {
        setStatusMessage(`Error reading file: ${errorMsg}`)
      }
      setFileData(null)
    }

    reader.readAsDataURL(file)
  }

  // Intelligence file drop handlers
  /** Accepts the spreadsheet formats the market ingest understands. */
  const isMarketFile = (file: File) => /.(csv|xlsx|xls)$/i.test(file.name)

  const handleValueFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDraggingValue(false)

    const file = e.dataTransfer.files?.[0]
    if (!file) return
    if (!isMarketFile(file)) {
      setMarketStatus('error')
      setMarketStatusMessage('Value file must be a CSV, XLSX or XLS file.')
      return
    }
    setValueFile(snapshotFile(file, warnUnreadable))
    setMarketStatus('idle')
    setMarketStatusMessage('')
    setProcessedData(null)
  }

  const handleVolumeFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDraggingVolume(false)

    const file = e.dataTransfer.files?.[0]
    if (!file) return
    if (!isMarketFile(file)) {
      setMarketStatus('error')
      setMarketStatusMessage('Volume file must be a CSV, XLSX or XLS file.')
      return
    }
    setVolumeFile(snapshotFile(file, warnUnreadable))
  }

  const handleCustomerIntelDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDraggingCustomerIntel(false)

    const files = e.dataTransfer.files
    if (files && files.length > 0) {
      processDroppedFile(
        files[0],
        setCustomerIntelFile,
        setCustomerIntelFileData,
        setCustomerIntelStatus,
        setCustomerIntelStatusMessage
      )
    }
  }

  const handleDistributorIntelDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDraggingDistributorIntel(false)

    const files = e.dataTransfer.files
    if (files && files.length > 0) {
      processDroppedFile(
        files[0],
        setDistributorIntelFile,
        setDistributorIntelFileData,
        setDistributorIntelStatus,
        setDistributorIntelStatusMessage
      )
    }
  }

  // ── B2B / B2C survey JSON ────────────────────────────────────────────────
  // Parsed entirely in the browser: the export is plain JSON, so there is no
  // spreadsheet decoding to push to the server as the Excel uploads need.
  const processSurveyFile = async (file: File, kind: BuyerSurveyKind) => {
    const setFile = kind === 'b2b' ? setB2bSurveyFile : setB2cSurveyFile
    const setStatus = kind === 'b2b' ? setB2bSurveyStatus : setB2cSurveyStatus
    const setMessage = kind === 'b2b' ? setB2bSurveyStatusMessage : setB2cSurveyStatusMessage
    const setStoreData = kind === 'b2b' ? setB2bSurveyData : setB2cSurveyData
    const label = kind.toUpperCase()

    setFile(file)
    setStatus('processing')
    setMessage(`Reading ${file.name}…`)

    if (!/\.json$/i.test(file.name)) {
      setStatus('error')
      setMessage('Please upload a .json survey export.')
      return
    }

    try {
      const text = await file.text()
      let raw: unknown
      try {
        raw = JSON.parse(text)
      } catch {
        setStatus('error')
        setMessage('That file is not valid JSON. Re-export it and try again.')
        return
      }

      const { report, error } = parseBuyerSurvey(raw, kind)
      if (!report) {
        setStatus('error')
        setMessage(error || 'Could not read this survey file.')
        return
      }

      setStoreData(report)
      setBuyerSurveyType(surveyModeToStoreType(surveyMode))
      setStatus('success')
      setMessage(
        `${label} survey loaded — ${report.industry} · ${report.geo} · ` +
          `${report.segments.length} section${report.segments.length === 1 ? '' : 's'}, ` +
          `${report.questionCount} question${report.questionCount === 1 ? '' : 's'}` +
          (report.sampleSize ? ` · n = ${report.sampleSize}` : '')
      )
    } catch (err) {
      setStatus('error')
      setMessage(err instanceof Error ? err.message : 'Failed to read the survey file.')
    }
  }

  const handleSurveyFileChange = (e: React.ChangeEvent<HTMLInputElement>, kind: BuyerSurveyKind) => {
    const f = e.target.files?.[0]
    if (f) processSurveyFile(f, kind)
  }

  const handleSurveyDrop = (e: React.DragEvent<HTMLDivElement>, kind: BuyerSurveyKind) => {
    e.preventDefault()
    e.stopPropagation()
    if (kind === 'b2b') setIsDraggingB2bSurvey(false)
    else setIsDraggingB2cSurvey(false)

    const files = e.dataTransfer.files
    if (files && files.length > 0) processSurveyFile(files[0], kind)
  }

  const clearSurveyFile = (kind: BuyerSurveyKind) => {
    if (kind === 'b2b') {
      setB2bSurveyFile(null)
      setB2bSurveyStatus('idle')
      setB2bSurveyStatusMessage('')
      setB2bSurveyData(null)
    } else {
      setB2cSurveyFile(null)
      setB2cSurveyStatus('idle')
      setB2cSurveyStatusMessage('')
      setB2cSurveyData(null)
    }
  }

  // ── Coherent Quadrant JSON ───────────────────────────────────────────────
  const processQuadrantFile = async (file: File) => {
    setQuadrantFile(file)
    setQuadrantStatus('processing')
    setQuadrantStatusMessage(`Reading ${file.name}…`)

    if (!/\.json$/i.test(file.name)) {
      setQuadrantStatus('error')
      setQuadrantStatusMessage('Please upload a .json quadrant export.')
      return
    }

    try {
      const text = await file.text()
      let raw: unknown
      try {
        raw = JSON.parse(text)
      } catch {
        setQuadrantStatus('error')
        setQuadrantStatusMessage('That file is not valid JSON. Re-export it and try again.')
        return
      }

      const { report, error } = parseQuadrantReport(raw)
      if (!report) {
        setQuadrantStatus('error')
        setQuadrantStatusMessage(error || 'Could not read this quadrant file.')
        return
      }

      setQuadrantData(report)
      setQuadrantStatus('success')
      setQuadrantStatusMessage(
        `Quadrant loaded — ${report.market} · ${report.geo} · ` +
          `${report.charted.length} charted, ${report.others.length} other ` +
          `(${report.companyCount} scored)`
      )
    } catch (err) {
      setQuadrantStatus('error')
      setQuadrantStatusMessage(err instanceof Error ? err.message : 'Failed to read the file.')
    }
  }

  const handleQuadrantFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) processQuadrantFile(f)
  }

  const handleQuadrantDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDraggingQuadrant(false)
    const files = e.dataTransfer.files
    if (files && files.length > 0) processQuadrantFile(files[0])
  }

  const clearQuadrantFile = () => {
    setQuadrantFile(null)
    setQuadrantStatus('idle')
    setQuadrantStatusMessage('')
    setQuadrantData(null)
  }

  // Generic drag event handlers
  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
  }

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>, setDragging: (v: boolean) => void) => {
    e.preventDefault()
    e.stopPropagation()
    setDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>, setDragging: (v: boolean) => void) => {
    e.preventDefault()
    e.stopPropagation()
    setDragging(false)
  }

  // Generate a shareable permanent link for the current dashboard
  const handleGenerateLink = async () => {
    const storeState = useDashboardStore.getState()
    const {
      data,
      dashboardName: name,
      currency,
      intelligenceType,
      rawIntelligenceData,
      proposition2Data,
      proposition3Data,
      distributorRawIntelligenceData,
      distributorProposition2Data,
      distributorProposition3Data,
      rawMaterialSupplierData,
      pricingAnalysisData,
      showDemoNote,
      showDemoQuadrant,
      showDemoB2bSurvey,
      showDemoB2cSurvey,
      staticCustomerProp1: staticCustomer,
      staticDistributorProp1: staticDistributor,
      logoChoice,
      b2bSurveyData,
      b2cSurveyData,
      buyerSurveyType,
      quadrantData,
    } = storeState

    if (demoOnlyReady && !name) setDashboardName(dashboardNameInput.trim())

    if (
      !data &&
      !rawIntelligenceData &&
      !pricingAnalysisData &&
      !b2bSurveyData &&
      !b2cSurveyData &&
      !quadrantData &&
      !demoOnlyReady
    ) {
      setShareLinkError('Please process your dashboard data first before generating a link.')
      return
    }

    setIsGeneratingLink(true)
    setShareLinkError(null)

    try {
      const { dashboardId: existingDashboardId } = useDashboardStore.getState()
      const payload = {
        name: name || dashboardNameInput || 'Untitled Dashboard',
        currency: currency || currencyInput,
        dashboardId: existingDashboardId ?? undefined,
        data,
        intelligenceType,
        rawIntelligenceData,
        proposition2Data,
        proposition3Data,
        distributorRawIntelligenceData,
        distributorProposition2Data,
        distributorProposition3Data,
        rawMaterialSupplierData,
        pricingAnalysisData,
        buyerSurveyType,
        b2bSurveyData,
        b2cSurveyData,
        quadrantData,
        showDemoNote,
        showDemoQuadrant,
        showDemoB2bSurvey,
        showDemoB2cSurvey,
        staticCustomerProp1: staticCustomer,
        staticDistributorProp1: staticDistributor,
        logoChoice,
      }

      const serialised = JSON.stringify(payload)
      if (serialised.length > 48 * 1024 * 1024) {
        setShareLinkError(`Dashboard data is too large (~${(serialised.length / 1_048_576).toFixed(0)} MB). Try reducing segments or geographies.`)
        return
      }

      const res = await postDashboardSave(payload)

      let body: any
      try { body = await res.json() } catch { body = {} }

      if (res.status === 401) {
        setShareLinkError('Your session expired. Please sign in again to generate a link.')
        return
      }
      if (!res.ok) {
        throw new Error(body?.error || `Server error (${res.status})`)
      }

      setShareUrl(body.shareUrl)
      if (body.id && typeof body.id === 'string') {
        setDashboardId(body.id)
      }
    } catch (err) {
      setShareLinkError(err instanceof Error ? err.message : 'Could not generate link – please try again.')
    } finally {
      setIsGeneratingLink(false)
    }
  }

  const handleCopyLink = async () => {
    if (!shareUrl) return
    try {
      await navigator.clipboard.writeText(shareUrl)
      setLinkCopied(true)
      setTimeout(() => setLinkCopied(false), 2500)
    } catch {
      const el = document.createElement('input')
      el.value = shareUrl
      el.style.position = 'fixed'
      el.style.opacity = '0'
      document.body.appendChild(el)
      el.focus()
      el.select()
      try { document.execCommand('copy') } catch {}
      document.body.removeChild(el)
      setLinkCopied(true)
      setTimeout(() => setLinkCopied(false), 2500)
    }
  }

  // Process Market Intelligence Data
  const handleProcessMarketIntelligence = async () => {
    if (!valueFile) {
      setMarketStatus('error')
      setMarketStatusMessage('Please upload a value file (CSV or Excel)')
      return
    }

    setIsProcessingMarket(true)
    setMarketStatus('processing')
    setMarketStatusMessage('Processing files and generating dashboard preview...')

    try {
      // The workbooks are read here rather than handed to fetch as file
      // references. A File is a pointer to something on disk, and the bytes are
      // only fetched when the request is sent: if Excel still holds the file,
      // if a save has replaced it since it was picked, or if it lives in
      // OneDrive and has not been downloaded, the send fails with a bare
      // "Failed to fetch" that names neither the file nor the reason. Reading
      // first turns that into a message that says which file and what to do.
      const formData = new FormData()
      formData.append('valueFile', await readFileForUpload(valueFile), valueFile.name)
      if (volumeFile) {
        formData.append('volumeFile', await readFileForUpload(volumeFile), volumeFile.name)
      }
      formData.append('volumeUnit', volumeUnitInput)
      if (crossValueFile) {
        formData.append('crossValueFile', await readFileForUpload(crossValueFile), crossValueFile.name)
      }
      if (crossVolumeFile) {
        formData.append('crossVolumeFile', await readFileForUpload(crossVolumeFile), crossVolumeFile.name)
      }

      const response = await fetchOrExplain('/api/process-excel', {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.details || errorData.error || 'Failed to process files')
      }

      const raw = await response.json()
      const { _ingestMetrics, _dashboardId, ...data } = raw as ComparisonData & {
        _ingestMetrics?: Record<string, number>
        _dashboardId?: string
      }
      if (_ingestMetrics) {
        console.log('[process-excel] server metrics:', _ingestMetrics)
      }

      // Clear old data and set new data
      clearData()
      setData(data)
      setLoading(false)
      setError(null)

      // Store the MongoDB dashboard ID so Generate Link doesn't need to re-upload
      if (_dashboardId) {
        setDashboardId(_dashboardId)
      }
      
      // Store dashboard name and currency
      setDashboardName(dashboardNameInput || 'India Market Analysis')
      setCurrency(currencyInput)
      
      // Store processed data
      setProcessedData(data)
      
      // Store context in the store
      const { setDashboardBuilderContext } = useDashboardStore.getState()
      setDashboardBuilderContext({
        valueFile,
        volumeFile,
        projectName: dashboardNameInput || 'market-dashboard'
      })
      
      setMarketStatus('success')
      setMarketStatusMessage('Market intelligence data processed successfully!')
    } catch (error) {
      console.error('Error processing files:', error)
      setMarketStatus('error')
      setMarketStatusMessage(
        error instanceof Error ? error.message : 'An error occurred while processing the files'
      )
    } finally {
      setIsProcessingMarket(false)
    }
  }

  /**
   * A file's bytes, as a Blob ready to upload.
   *
   * The bytes were normally taken when the file was picked (see
   * `@/lib/file-bytes`), so this usually hands back what is already in memory.
   * It still goes to disk when that snapshot is missing or failed, which is
   * where an unreadable file is reported — against a file we can name, before
   * a request exists to blame.
   */
  const readFileForUpload = async (file: File): Promise<Blob> => {
    if (file.size === 0) {
      throw new Error(`"${file.name}" is empty. Re-save it and select it again.`)
    }
    try {
      return new Blob([await fileBytes(file)], {
        type: file.type || 'application/octet-stream',
      })
    } catch (e: any) {
      console.error('Could not read file for upload:', file.name, e)
      // A file that was already unreadable when it was picked was never a
      // stale handle, so saying "it must have changed" sends the user after
      // the wrong thing. Two causes, two messages.
      throw new Error(
        wasUnreadableAtPick(file)
          ? `This computer will not let the browser read "${file.name}", and ` +
              `would not when it was picked either — so the file is fine and ` +
              `nothing changed it. That is security software or a policy on ` +
              `the machine blocking file access. Use "Paste the value sheet ` +
              `instead" below: the clipboard is not file access, so it goes ` +
              `straight past the block.`
          : `Couldn't read "${file.name}" from disk. This usually means the ` +
              `file changed after you picked it — saving it in Excel writes a ` +
              `new file over the old one, and renaming or moving it has the ` +
              `same effect. Close it in Excel, then select it again here. If ` +
              `it lives in OneDrive or SharePoint, make it available offline ` +
              `(right-click → Always keep on this device) or copy it to your ` +
              `Documents folder first.`
      )
    }
  }

  /**
   * fetch, with the browser's own refusals told apart from the server's.
   *
   * A request blocked on the machine — endpoint security, a DLP agent, a
   * content-scanning proxy — never reaches the server and rejects as a bare
   * TypeError, which reads to the user as though the platform were down. It
   * is worth saying plainly that nothing was uploaded and why.
   */
  const fetchOrExplain = async (url: string, init: RequestInit): Promise<Response> => {
    try {
      return await fetch(url, init)
    } catch (e: any) {
      console.error('Request blocked before it reached the server:', url, e)
      throw new Error(
        'The upload was blocked on this computer before it reached the server, ' +
          'so nothing was sent. This is usually security software, a company ' +
          'DLP agent or a filtering proxy blocking file uploads to this site — ' +
          'ask IT to allow uploads to this domain, or try the same file from ' +
          'another machine or network to confirm.'
      )
    }
  }

  // Helper function to read file as base64 using arrayBuffer (more reliable on Windows)
  const readFileAsBase64 = async (file: File): Promise<string> => {
    // Validate file first
    if (!file) {
      throw new Error('No file provided')
    }
    if (file.size === 0) {
      throw new Error('File is empty')
    }

    console.log('Reading file:', file.name, 'Size:', file.size, 'Type:', file.type)

    try {
      // The snapshot taken when the file was picked, or a fresh read with a
      // FileReader retry behind it.
      const arrayBuffer = await fileBytes(file)

      // Convert ArrayBuffer to base64
      const uint8Array = new Uint8Array(arrayBuffer)
      let binary = ''
      const chunkSize = 8192
      for (let i = 0; i < uint8Array.length; i += chunkSize) {
        const chunk = uint8Array.subarray(i, i + chunkSize)
        binary += String.fromCharCode.apply(null, Array.from(chunk))
      }
      const base64 = btoa(binary)

      console.log('File read successfully, base64 length:', base64.length)
      return base64
    } catch (e: any) {
      console.error('Error reading file:', e)
      // Provide helpful error message
      if (e.name === 'NotReadableError') {
        throw new Error('File cannot be read. Please try: (1) Copy the file to your Documents folder, (2) Close Excel if it\'s open, (3) Try a different browser.')
      }
      throw new Error(`Failed to read file: ${e.message}`)
    }
  }

  // Helper function to upload pre-read file data
  const uploadFileData = async (url: string, fileData: { name: string; data: string }, intelligenceType: string): Promise<any> => {
    const response = await fetchOrExplain(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fileName: fileData.name,
        fileData: fileData.data,
        intelligenceType: intelligenceType,
        marketName:
          dashboardNameInput?.trim() ||
          storedDashboardName?.trim() ||
          'Global market',
      }),
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      throw new Error(errorData.error || errorData.details || `Server error: ${response.status}`)
    }

    return response.json()
  }

  const applyIntelligenceApiResult = (
    result: any,
    target: 'customer' | 'distributor',
    onSuccessMessage: (msg: string) => void
  ) => {
    const setP1 = target === 'customer' ? setRawIntelligenceData : setDistributorRawIntelligenceData
    const setP2 = target === 'customer' ? setProposition2Data : setDistributorProposition2Data
    const setP3 = target === 'customer' ? setProposition3Data : setDistributorProposition3Data

    if (
      result.multiPropositionFramework &&
      result.proposition1 &&
      result.proposition2 &&
      result.proposition3
    ) {
      const p1 = result.proposition1
      const p2 = result.proposition2
      const p3 = result.proposition3

      setP1({
        headers: p1.headers || [],
        rows: p1.rows || [],
        parentHeaders: p1.parentHeaders ?? null,
        sheetLabel: p1.sheetLabel || undefined,
        notes: p1.notes || undefined,
        methodology: p1.methodology || undefined,
      })
      setP2({
        headers: p2.headers || [],
        rows: p2.rows || [],
        parentHeaders: p2.parentHeaders ?? null,
        sheetLabel: p2.sheetLabel || undefined,
        notes: p2.notes || undefined,
      })
      setP3({
        headers: p3.headers || [],
        rows: p3.rows || [],
        parentHeaders: p3.parentHeaders ?? null,
        sheetLabel: p3.sheetLabel || undefined,
        notes: p3.notes || undefined,
      })
      setIntelligenceType(modeToStoreType(intelMode))
      onSuccessMessage(
        `Processed workbook: ${p1.rowCount} rows (${p1.sheetName}), ${p2.rowCount} rows (${p2.sheetName}), ${p3.rowCount} rows (${p3.sheetName})`
      )
      return
    }

    if (!result.data) {
      throw new Error('Invalid response from server')
    }

    const processedData = result.data

    setP1({
      headers: processedData.headers || [],
      rows: processedData.rows || [],
      parentHeaders: processedData.parentHeaders || null,
      sheetLabel: processedData.sheetLabel || undefined,
      notes: processedData.notes || undefined,
      methodology: processedData.methodology || undefined,
    })
    setP2(null)
    setP3(null)
    setIntelligenceType(modeToStoreType(intelMode))
    onSuccessMessage(
      `Processed ${processedData.rows?.length || 0} rows${processedData.sheetName ? ` from ${processedData.sheetName}` : ''}`
    )
  }

  const handleProcessIntelligenceForTarget = async (target: 'customer' | 'distributor') => {
    const fileData = target === 'customer' ? customerIntelFileData : distributorIntelFileData
    const setStatus = target === 'customer' ? setCustomerIntelStatus : setDistributorIntelStatus
    const setStatusMessage = target === 'customer' ? setCustomerIntelStatusMessage : setDistributorIntelStatusMessage

    if (!fileData) {
      setStatus('error')
      setStatusMessage(
        'Please select a file to upload. If you already selected a file, try selecting it again.'
      )
      return
    }

    setIntelProcessing(target)
    setStatus('processing')
    setStatusMessage('Uploading file...')

    try {
      if (target === 'customer') {
        setRawIntelligenceData(null)
        setProposition2Data(null)
        setProposition3Data(null)
      } else {
        setDistributorRawIntelligenceData(null)
        setDistributorProposition2Data(null)
        setDistributorProposition3Data(null)
      }

      const apiType = target === 'customer' ? 'customer' : 'distributor'

      const result = await uploadFileData('/api/process-intelligence-file', fileData, apiType)

      if (!result.success) {
        throw new Error('Invalid response from server')
      }

      applyIntelligenceApiResult(result, target, (msg) => {
        setStatus('success')
        setStatusMessage(msg)
      })
    } catch (error: any) {
      console.error('Error processing intelligence file:', error)
      setStatus('error')

      let errorMessage = 'Failed to process intelligence file'
      if (error.message) {
        errorMessage = error.message
      }

      if (errorMessage.includes('Network error') || errorMessage.includes('ERR_ACCESS_DENIED')) {
        errorMessage +=
          '\n\nTroubleshooting:\n• Make sure the file is not open in Excel\n• Try closing and reopening your browser\n• Check if antivirus is blocking the upload'
      }

      setStatusMessage(errorMessage)
    } finally {
      setIntelProcessing(null)
    }
  }

  // Process Competitive Intelligence Data
  const handleProcessCompetitiveIntelligence = async () => {
    if (!competitiveFile) {
      setCompetitiveStatus('error')
      setCompetitiveStatusMessage('Please select a file to upload')
      return
    }

    setIsProcessingCompetitive(true)
    setCompetitiveStatus('processing')
    setCompetitiveStatusMessage('Processing competitive intelligence file...')

    try {
      const formData = new FormData()
      formData.append('competitiveFile', await readFileForUpload(competitiveFile), competitiveFile.name)

      const response = await fetchOrExplain('/api/process-competitive-intelligence', {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.error || errorData.details || 'Failed to process file')
      }

      const result = await response.json()
      
      if (!result.success || !result.data) {
        throw new Error('Invalid response from server')
      }

      const processedData = result.data
      
      // Store competitive intelligence data in the store
      setCompetitiveIntelligenceData({
        headers: processedData.headers || [],
        rows: processedData.rows || []
      })
      
      setCompetitiveStatus('success')
      setCompetitiveStatusMessage(`Processed ${processedData.rows?.length || 0} rows successfully`)
    } catch (error: any) {
      console.error('Error processing competitive intelligence file:', error)
      setCompetitiveStatus('error')
      setCompetitiveStatusMessage(error.message || 'Failed to process competitive intelligence file')
    } finally {
      setIsProcessingCompetitive(false)
    }
  }

  // Process Pricing Analysis Data
  const handleProcessPricingAnalysis = async () => {
    if (!pricingFile) {
      setPricingStatus('error')
      setPricingStatusMessage('Please select a file to upload')
      return
    }

    setIsProcessingPricing(true)
    setPricingStatus('processing')
    setPricingStatusMessage('Processing pricing analysis file...')

    try {
      const formData = new FormData()
      formData.append('pricingFile', await readFileForUpload(pricingFile), pricingFile.name)

      const response = await fetchOrExplain('/api/process-pricing-analysis', {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.error || errorData.details || 'Failed to process file')
      }

      const result = await response.json()

      if (!result.success || !result.data) {
        throw new Error('Invalid response from server')
      }

      // Store pricing analysis data in the store
      setPricingAnalysisData(result.data)

      setPricingStatus('success')
      const recordCount = result.data?.data?.value?.geography_segment_matrix?.length || 0
      const geoCount = result.data?.dimensions?.geographies?.all_geographies?.length || 0
      setPricingStatusMessage(`Processed ${recordCount} records across ${geoCount} geographies`)
    } catch (error: any) {
      console.error('Error processing pricing analysis file:', error)
      setPricingStatus('error')
      setPricingStatusMessage(error.message || 'Failed to process pricing analysis file')
    } finally {
      setIsProcessingPricing(false)
    }
  }

  // ── Process everything in one pass ───────────────────────────────────────
  // Each tab's processor already guards on its own file and cleans up in a
  // finally block, so they can be driven in sequence from one control instead
  // of making the user visit every tab to click its own button.
  const [isProcessingAll, setIsProcessingAll] = useState(false)
  const [processAllStep, setProcessAllStep] = useState('')

  type QueuedUpload = {
    key: string
    label: string
    tab: 'market' | 'intelligence' | 'pricing' | 'survey' | 'quadrant'
    /** Already loaded — shown for context, not re-processed. */
    done: boolean
    run?: () => Promise<void>
  }

  const queuedUploads: QueuedUpload[] = [
    {
      key: 'market',
      label: 'Market Intelligence',
      tab: 'market',
      done: marketStatus === 'success',
      run: valueFile ? handleProcessMarketIntelligence : undefined,
    },
    {
      key: 'customer',
      label: 'Customer Intelligence',
      tab: 'intelligence',
      done: customerIntelStatus === 'success',
      run:
        intelMode.customer && (customerIntelFileData || staticCustomerProp1)
          ? () => handleProcessIntelligenceForTarget('customer')
          : undefined,
    },
    {
      key: 'distributor',
      label: 'Distributor Intelligence',
      tab: 'intelligence',
      done: distributorIntelStatus === 'success',
      run:
        intelMode.distributor && (distributorIntelFileData || staticDistributorProp1)
          ? () => handleProcessIntelligenceForTarget('distributor')
          : undefined,
    },
    {
      key: 'pricing',
      label: 'Pricing Analysis',
      tab: 'pricing',
      done: pricingStatus === 'success',
      run: pricingFile ? handleProcessPricingAnalysis : undefined,
    },
    // JSON uploads parse in the browser the moment they are chosen, so by the
    // time this bar is used they are already loaded; list them for context.
    { key: 'b2b', label: 'B2B Survey', tab: 'survey', done: b2bSurveyStatus === 'success' },
    { key: 'b2c', label: 'B2C Survey', tab: 'survey', done: b2cSurveyStatus === 'success' },
    { key: 'quadrant', label: 'Coherent Quadrant', tab: 'quadrant', done: quadrantStatus === 'success' },
  ]

  /** Staged but not yet processed. */
  const pendingUploads = queuedUploads.filter((u) => u.run && !u.done)
  const loadedUploads = queuedUploads.filter((u) => u.done)

  /** Small dot on a tab button: amber = staged, green = processed. */
  const tabIndicator = (tab: QueuedUpload['tab']) => {
    const forTab = queuedUploads.filter((u) => u.tab === tab && (u.run || u.done))
    if (forTab.length === 0) return null
    const pending = forTab.some((u) => u.run && !u.done)
    return (
      <span
        className={`ml-1.5 h-2 w-2 shrink-0 rounded-full ${
          pending ? 'bg-amber-400' : 'bg-emerald-400'
        }`}
        title={pending ? 'File staged, not yet processed' : 'Processed'}
      />
    )
  }

  const handleProcessAll = async () => {
    if (pendingUploads.length === 0) return
    setIsProcessingAll(true)
    try {
      // Sequential, and market first: its processor calls clearData(), which
      // resets the selected chart group and dashboard id.
      for (const item of pendingUploads) {
        setProcessAllStep(item.label)
        await item.run!()
      }
    } finally {
      setProcessAllStep('')
      setIsProcessingAll(false)
    }
  }

  const hadIntelligenceUploadSuccess =
    (intelMode.customer && customerIntelStatus === 'success') ||
    (intelMode.distributor && distributorIntelStatus === 'success')

  const hadSurveyUploadSuccess =
    (surveyMode.b2b && b2bSurveyStatus === 'success') ||
    (surveyMode.b2c && b2cSurveyStatus === 'success')

  const hadQuadrantUploadSuccess = quadrantStatus === 'success'

  /**
   * A demo view is generated from the market name, so toggling one on is
   * enough to build a dashboard — no upload required. The name is the only
   * input it needs.
   */
  const demoOnlyReady =
    (showDemoQuadrantToggle || showDemoB2bSurveyToggle || showDemoB2cSurveyToggle) &&
    !!dashboardNameInput.trim()

  // Navigate to dashboard
  const handleViewDashboard = () => {
    // The demo views read the market name from the store, so make sure it is
    // there even when nothing was uploaded to carry it across.
    if (demoOnlyReady) setDashboardName(dashboardNameInput.trim())
    // If only intelligence data was processed (no market data in this session),
    // clear any existing market data from the store to show intelligence-only view
    if (marketStatus !== 'success' && (hadIntelligenceUploadSuccess || hadSurveyUploadSuccess || hadQuadrantUploadSuccess)) {
      console.log('Clearing market data for intelligence/survey-only view')
      clearData() // This clears market data but keeps intelligence and survey data
    }
    router.push('/')
  }

  const statusBlockClass = (status: 'idle' | 'processing' | 'success' | 'error') =>
    status === 'success'
      ? 'builder-status-success'
      : status === 'error'
        ? 'builder-status-error'
        : 'builder-status-warning'

  const renderIntelStatusBlock = (
    status: 'idle' | 'processing' | 'success' | 'error',
    message: string
  ) =>
    message ? (
      <div className={`p-4 rounded-xl flex items-start gap-3 ${statusBlockClass(status)}`}>
        {status === 'success' ? (
          <CheckCircle2 className="h-5 w-5 text-emerald-400 flex-shrink-0 mt-0.5" />
        ) : status === 'error' ? (
          <XCircle className="h-5 w-5 text-red-400 flex-shrink-0 mt-0.5" />
        ) : (
          <Loader2 className="h-5 w-5 text-sky-400 flex-shrink-0 mt-0.5 animate-spin" />
        )}
        <p className="text-sm whitespace-pre-wrap">{message}</p>
      </div>
    ) : null

  return (
    <div className="builder-page relative flex min-h-screen flex-col overflow-hidden">
      <div className="landing-bg-stack" aria-hidden>
        <div className="landing-bg-noise" />
        <div className="landing-bg-aurora" />
        <div className="landing-bg-grid-dark" />
        <div className="landing-bg-vignette" />
      </div>

      <div className="builder-content">
        {/* Header */}
        <header className="builder-header">
          <div className="container mx-auto px-6 py-4">
            <div className="flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => router.push('/?home=1')}
                className="flex min-w-0 cursor-pointer items-center gap-4 rounded-lg text-left transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
                title="Back to home"
              >
                <span className="shrink-0 rounded-lg bg-white px-3 py-2 shadow-sm">
                  <Image
                    src="/logo.png"
                    alt="Coherent Market Insights"
                    width={200}
                    height={48}
                    unoptimized
                    className="h-8 w-auto max-w-[180px] object-contain sm:h-9"
                    priority
                  />
                </span>
                <div className="min-w-0 border-l border-white/10 pl-4">
                  <h1 className="text-xl font-bold text-white">Dashboard Builder</h1>
                  <p className="text-sm text-slate-400">
                    Configure your analytics workspace in three guided steps
                  </p>
                </div>
              </button>
              <div className="flex shrink-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => router.push('/')}
                  className="builder-btn-ghost shrink-0"
                >
                  Back to Dashboard
                </button>
                <AuthStatus />
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <div className="container mx-auto flex-1 px-6 py-8">
          <div className="mx-auto max-w-5xl">
            {/* Tabs */}
            <div className="builder-tabs mb-6">
              <div className="flex border-b border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setActiveTab('market')}
                  className={`builder-tab ${
                    activeTab === 'market' ? 'builder-tab-active' : 'builder-tab-inactive'
                  }`}
                >
                  <FileSpreadsheet className="h-5 w-5" />
                  1. Market Intelligence
                  {tabIndicator('market')}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('intelligence')}
                  className={`builder-tab ${
                    activeTab === 'intelligence' ? 'builder-tab-active' : 'builder-tab-inactive'
                  }`}
                >
                  <Users className="h-5 w-5" />
                  2. Customer/Distributor Intelligence
                  {tabIndicator('intelligence')}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('pricing')}
                  className={`builder-tab ${
                    activeTab === 'pricing' ? 'builder-tab-active' : 'builder-tab-inactive'
                  }`}
                >
                  <DollarSign className="h-5 w-5" />
                  3. Pricing Analysis
                  {tabIndicator('pricing')}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('survey')}
                  className={`builder-tab ${
                    activeTab === 'survey' ? 'builder-tab-active' : 'builder-tab-inactive'
                  }`}
                >
                  <FileJson className="h-5 w-5" />
                  4. B2B / B2C Survey
                  {tabIndicator('survey')}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('quadrant')}
                  className={`builder-tab ${
                    activeTab === 'quadrant' ? 'builder-tab-active' : 'builder-tab-inactive'
                  }`}
                >
                  <Grid2x2 className="h-5 w-5" />
                  5. Coherent Quadrant
                  {tabIndicator('quadrant')}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('previous')}
                  className={`builder-tab ${
                    activeTab === 'previous' ? 'builder-tab-active' : 'builder-tab-inactive'
                  }`}
                >
                  <LayoutList className="h-5 w-5" />
                  Previous Dashboards
                </button>
              </div>
            </div>

          {/* Tab Content */}
          {activeTab === 'market' && (
          <div className="builder-card p-8">
            <div className="mb-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-white mb-2">1. Market Intelligence</h2>
                  <p className="text-sm text-slate-400">Upload your value and volume sheets to build the market analysis dashboard</p>
                </div>
                {/* Demo Note Toggle + Logo Toggle */}
                <div className="flex items-center gap-5 ml-6 flex-shrink-0">
                  {/* Logo selector */}
                  <div className="flex items-center gap-1 bg-slate-800 rounded-lg p-1">
                    {(['coherent', 'mi', 'wmr', 'stratagem'] as const).map((choice) => (
                      <button
                        key={choice}
                        type="button"
                        onClick={() => setLogoChoice(choice)}
                        className={`px-3 py-1 rounded-md text-sm font-medium transition-colors ${
                          logoChoice === choice
                            ? 'bg-sky-500 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {choice === 'coherent' ? 'Coherent' : choice === 'mi' ? 'Coherent MI' : choice === 'wmr' ? 'WMR' : 'Stratagem'}
                      </button>
                    ))}
                  </div>
                  {/* Demo note toggle */}
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-slate-400 font-medium">Show Demo Note</span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !showDemoNoteToggle
                        setShowDemoNoteToggle(next)
                        setShowDemoNote(next)
                      }}
                      className={`builder-toggle focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2 focus:ring-offset-slate-900 ${
                        showDemoNoteToggle ? 'builder-toggle-on' : 'builder-toggle-off'
                      }`}
                      aria-pressed={showDemoNoteToggle}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                          showDemoNoteToggle ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              {/* Dashboard Name */}
              <div>
                <label htmlFor="dashboardName" className="block text-sm font-medium text-slate-200 mb-2">
                  Dashboard Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  id="dashboardName"
                  value={dashboardNameInput}
                  onChange={(e) => setDashboardNameInput(e.target.value)}
                  className="builder-input"
                  placeholder="India Market Analysis"
                />
                <p className="mt-1 text-xs text-slate-500">
                  This name will appear as the subtitle below "Coherent Dashboard"
                </p>
              </div>

              {/* Currency Selector */}
              <div>
                <label className="block text-sm font-medium text-slate-200 mb-2">
                  Currency <span className="text-red-500">*</span>
                </label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="currency"
                      value="USD"
                      checked={currencyInput === 'USD'}
                      onChange={() => setCurrencyInput('USD')}
                      className="builder-radio"
                    />
                    <span className="text-sm font-medium text-slate-200">USD ($)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="currency"
                      value="INR"
                      checked={currencyInput === 'INR'}
                      onChange={() => setCurrencyInput('INR')}
                      className="builder-radio"
                    />
                    <span className="text-sm font-medium text-slate-200">INR Cr. (₹)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="currency"
                      value="EUR"
                      checked={currencyInput === 'EUR'}
                      onChange={() => setCurrencyInput('EUR')}
                      className="builder-radio"
                    />
                    <span className="text-sm font-medium text-slate-200">EUR (€)</span>
                  </label>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Select the currency for displaying values throughout the dashboard
                </p>
              </div>

              {/* Value File Upload */}
              <div>
                <label className="block text-sm font-medium text-slate-200 mb-2">
                  Value File (Required) <span className="text-red-500">*</span>
                </label>
                <div
                  className={`mt-1 flex justify-center px-6 pt-5 pb-6 ${
                    isDraggingValue ? 'builder-upload-zone-active' : 'builder-upload-zone'
                  }`}
                  onDrop={handleValueFileDrop}
                  onDragOver={handleDragOver}
                  onDragEnter={(e) => handleDragEnter(e, setIsDraggingValue)}
                  onDragLeave={(e) => handleDragLeave(e, setIsDraggingValue)}
                >
                  <div className="space-y-1 text-center">
                    <FileSpreadsheet className="mx-auto h-12 w-12 text-slate-500" />
                    <div className="flex text-sm text-slate-400">
                      <label
                        htmlFor="valueFile"
                        className="builder-upload-link focus-within:outline-none focus-within:ring-2 focus-within:ring-sky-500 focus-within:ring-offset-2 focus-within:ring-offset-slate-900"
                      >
                        <span>Upload a file</span>
                        <input
                          id="valueFile"
                          name="valueFile"
                          type="file"
                          accept=".csv,.xlsx,.xls"
                          className="sr-only"
                          onChange={handleValueFileChange}
                        />
                      </label>
                      <p className="pl-1">or drag and drop</p>
                    </div>
                    <p className="text-xs text-slate-500">CSV, XLSX, or XLS up to 50MB</p>
                    {valueFile && (
                      <div className="flex items-center justify-center gap-2 mt-2">
                        <p className="text-sm text-emerald-400">
                          ✓ {valueFile.name} ({(valueFile.size / 1024 / 1024).toFixed(2)} MB)
                        </p>
                        <button
                          type="button"
                          onClick={() => { setValueFile(null); setMarketStatus('idle'); setMarketStatusMessage(''); setProcessedData(null) }}
                          className="text-slate-400 hover:text-red-400 transition-colors"
                          title="Remove file"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                <PasteDataBox
                  fileName="pasted-value.csv"
                  label="value sheet"
                  onAccept={(f) => {
                    setValueFile(f)
                    setMarketStatus('idle')
                    setMarketStatusMessage('')
                    setProcessedData(null)
                  }}
                />
              </div>

              {/* Volume File Upload */}
              <div>
                <label className="block text-sm font-medium text-slate-200 mb-2">
                  Volume File (Optional)
                </label>
                <div className="mb-3">
                  <span className="block text-sm font-medium text-slate-200 mb-2">Volume units</span>
                  <div className="grid grid-cols-2 gap-4 sm:flex sm:flex-wrap sm:gap-6">
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="radio"
                        name="volumeUnit"
                        className="builder-radio"
                        checked={volumeUnitInput === 'million-units'}
                        onChange={() => setVolumeUnitInput('million-units')}
                      />
                      <span className="text-sm text-slate-200">Million units</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="radio"
                        name="volumeUnit"
                        className="builder-radio"
                        checked={volumeUnitInput === 'units'}
                        onChange={() => setVolumeUnitInput('units')}
                      />
                      <span className="text-sm text-slate-200">Units</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="radio"
                        name="volumeUnit"
                        className="builder-radio"
                        checked={volumeUnitInput === 'th-units'}
                        onChange={() => setVolumeUnitInput('th-units')}
                      />
                      <span className="text-sm text-slate-200">Th units</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="radio"
                        name="volumeUnit"
                        className="builder-radio"
                        checked={volumeUnitInput === 'tons'}
                        onChange={() => setVolumeUnitInput('tons')}
                      />
                      <span className="text-sm text-slate-200">Tons</span>
                    </label>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Select how volume figures in your file should be labeled on charts and KPIs
                  </p>
                </div>
                <div
                  className={`mt-1 flex justify-center px-6 pt-5 pb-6 ${
                    isDraggingVolume ? 'builder-upload-zone-active' : 'builder-upload-zone'
                  }`}
                  onDrop={handleVolumeFileDrop}
                  onDragOver={handleDragOver}
                  onDragEnter={(e) => handleDragEnter(e, setIsDraggingVolume)}
                  onDragLeave={(e) => handleDragLeave(e, setIsDraggingVolume)}
                >
                  <div className="space-y-1 text-center">
                    <FileSpreadsheet className="mx-auto h-12 w-12 text-slate-500" />
                    <div className="flex text-sm text-slate-400">
                      <label
                        htmlFor="volumeFile"
                        className="builder-upload-link focus-within:outline-none focus-within:ring-2 focus-within:ring-sky-500 focus-within:ring-offset-2 focus-within:ring-offset-slate-900"
                      >
                        <span>Upload a file</span>
                        <input
                          id="volumeFile"
                          name="volumeFile"
                          type="file"
                          accept=".csv,.xlsx,.xls"
                          className="sr-only"
                          onChange={handleVolumeFileChange}
                        />
                      </label>
                      <p className="pl-1">or drag and drop</p>
                    </div>
                    <p className="text-xs text-slate-500">CSV, XLSX, or XLS up to 50MB</p>
                    {volumeFile && (
                      <div className="flex items-center justify-center gap-2 mt-2">
                        <p className="text-sm text-emerald-400">
                          ✓ {volumeFile.name} ({(volumeFile.size / 1024 / 1024).toFixed(2)} MB)
                        </p>
                        <button
                          type="button"
                          onClick={() => setVolumeFile(null)}
                          className="text-slate-400 hover:text-red-400 transition-colors"
                          title="Remove file"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                <PasteDataBox
                  fileName="pasted-volume.csv"
                  label="volume sheet"
                  onAccept={(f) => { setVolumeFile(f) }}
                />
              </div>

              {/* Cross Value File Upload */}
              <div>
                <label className="block text-sm font-medium text-slate-200 mb-1">
                  Cross Value File <span className="text-slate-500 font-normal">(Optional)</span>
                </label>
                <p className="text-xs text-slate-500 mb-2">
                  CSV/Excel with columns: Region, Segment, Sub-segment, Sub-segment 1, [years…] — adds a cross-tabulated segment to the dashboard.
                </p>
                <div className="mt-1 flex justify-center px-6 pt-5 pb-6 builder-upload-zone">
                  <div className="space-y-1 text-center">
                    <FileSpreadsheet className="mx-auto h-12 w-12 text-slate-500" />
                    <div className="flex text-sm text-slate-400">
                      <label
                        htmlFor="crossValueFile"
                        className="builder-upload-link focus-within:outline-none focus-within:ring-2 focus-within:ring-sky-500 focus-within:ring-offset-2 focus-within:ring-offset-slate-900"
                      >
                        <span>Upload a file</span>
                        <input
                          id="crossValueFile"
                          name="crossValueFile"
                          type="file"
                          accept=".csv,.xlsx,.xls"
                          className="sr-only"
                          onChange={handleCrossValueFileChange}
                        />
                      </label>
                      <p className="pl-1">or drag and drop</p>
                    </div>
                    <p className="text-xs text-slate-500">CSV, XLSX, or XLS up to 50MB</p>
                    {crossValueFile && (
                      <div className="flex items-center justify-center gap-2 mt-2">
                        <p className="text-sm text-emerald-400">
                          ✓ {crossValueFile.name} ({(crossValueFile.size / 1024 / 1024).toFixed(2)} MB)
                        </p>
                        <button
                          type="button"
                          onClick={() => setCrossValueFile(null)}
                          className="text-slate-400 hover:text-red-400 transition-colors"
                          title="Remove file"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Cross Volume File Upload */}
              <div>
                <label className="block text-sm font-medium text-slate-200 mb-1">
                  Cross Volume File <span className="text-slate-500 font-normal">(Optional)</span>
                </label>
                <p className="text-xs text-slate-500 mb-2">
                  Same format as Cross Value but for volume data.
                </p>
                <div className="mt-1 flex justify-center px-6 pt-5 pb-6 builder-upload-zone">
                  <div className="space-y-1 text-center">
                    <FileSpreadsheet className="mx-auto h-12 w-12 text-slate-500" />
                    <div className="flex text-sm text-slate-400">
                      <label
                        htmlFor="crossVolumeFile"
                        className="builder-upload-link focus-within:outline-none focus-within:ring-2 focus-within:ring-sky-500 focus-within:ring-offset-2 focus-within:ring-offset-slate-900"
                      >
                        <span>Upload a file</span>
                        <input
                          id="crossVolumeFile"
                          name="crossVolumeFile"
                          type="file"
                          accept=".csv,.xlsx,.xls"
                          className="sr-only"
                          onChange={handleCrossVolumeFileChange}
                        />
                      </label>
                      <p className="pl-1">or drag and drop</p>
                    </div>
                    <p className="text-xs text-slate-500">CSV, XLSX, or XLS up to 50MB</p>
                    {crossVolumeFile && (
                      <div className="flex items-center justify-center gap-2 mt-2">
                        <p className="text-sm text-emerald-400">
                          ✓ {crossVolumeFile.name} ({(crossVolumeFile.size / 1024 / 1024).toFixed(2)} MB)
                        </p>
                        <button
                          type="button"
                          onClick={() => setCrossVolumeFile(null)}
                          className="text-slate-400 hover:text-red-400 transition-colors"
                          title="Remove file"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Status Message */}
              {marketStatusMessage && (
                <div className={`p-4 rounded-xl flex items-start gap-3 ${statusBlockClass(marketStatus)}`}>
                  {marketStatus === 'success' ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-400 flex-shrink-0 mt-0.5" />
                  ) : marketStatus === 'error' ? (
                    <XCircle className="h-5 w-5 text-red-400 flex-shrink-0 mt-0.5" />
                  ) : (
                    <Loader2 className="h-5 w-5 text-sky-400 flex-shrink-0 mt-0.5 animate-spin" />
                  )}
                  <p className="text-sm">{marketStatusMessage}</p>
                </div>
              )}

              {/* Action Button */}
              <button
                onClick={handleProcessMarketIntelligence}
                disabled={!valueFile || isProcessingMarket}
                className="builder-btn-primary"
              >
                {isProcessingMarket ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Processing Files...
                  </>
                ) : (
                  <>
                    <Upload className="h-5 w-5" />
                    Process Market Intelligence Data
                  </>
                )}
              </button>
            </div>
          </div>
          )}

          {activeTab === 'intelligence' && (
          <div className="builder-card p-8">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-white mb-2">2. Intelligence Data Input</h2>
              <p className="text-sm text-slate-400">Add customer or distributor intelligence data to your dashboard</p>
            </div>

            {/* Market Name for intelligence-only dashboards */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-slate-200 mb-2">
                Market Name
              </label>
              <input
                type="text"
                value={dashboardNameInput}
                onChange={(e) => {
                  setDashboardNameInput(e.target.value)
                  setDashboardName(e.target.value)
                }}
                className="builder-input"
                placeholder="e.g. India ASP Market Analysis"
              />
              <p className="mt-1 text-xs text-slate-500">
                Used as the title in Customer / Distributor Intelligence Database tables
              </p>
            </div>

            <IntelligenceDataInput mode={intelMode} onModeChange={setIntelMode} />

            <div className="mt-6 pt-6 border-t border-white/[0.06] space-y-8">
              <div>
                <h3 className="text-sm font-semibold text-slate-100 mb-2">Upload intelligence workbooks</h3>
                <p className="text-xs text-slate-400 mb-4">
                  Each workbook may include three worksheets whose names contain{' '}
                  <span className="font-medium text-slate-200">Proposition 1</span>,{' '}
                  <span className="font-medium text-slate-200">Proposition 2</span>, and{' '}
                  <span className="font-medium text-slate-200">Proposition 3</span>. Basic, Advance, and Premium tables
                  map to those sheets. CSV or single-sheet Excel files use the first sheet as Proposition 1. When{' '}
                  <strong>both</strong> customer and distributor are enabled, upload <strong>two separate files</strong>{' '}
                  and process each one so parsers apply the correct column rules.
                </p>
              </div>

              {intelMode.customer && (
                <div className="builder-panel-nested space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Users className="h-5 w-5 text-sky-400/80" />
                      <h4 className="text-sm font-semibold text-slate-100">Customer intelligence workbook</h4>
                    </div>
                    {/* Static Proposition 1 toggle */}
                    <label className="flex items-center gap-2 cursor-pointer select-none shrink-0">
                      <span className="text-xs font-medium text-slate-300">Static Proposition 1</span>
                      <div className="relative" onClick={() => setStaticCustomerProp1(!staticCustomerProp1)}>
                        <div className={`w-10 h-5 rounded-full transition-colors ${staticCustomerProp1 ? 'bg-teal-500' : 'bg-slate-600'}`} />
                        <div className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${staticCustomerProp1 ? 'translate-x-5' : 'translate-x-0'}`} />
                      </div>
                    </label>
                  </div>
                  {staticCustomerProp1 && (
                    <div className="rounded-md border border-teal-500/30 bg-teal-500/10 px-3 py-2 text-xs text-teal-300">
                      Static Proposition 1 is ON — the customer intelligence tab will show the 20-row reference template instead of uploaded data.
                    </div>
                  )}
                  <label className="block text-sm font-medium text-slate-200 mb-2">
                    Customer workbook <span className="text-red-500">*</span>
                  </label>
                  <div
                    className={`mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-dashed rounded-md transition-colors ${
                      isDraggingCustomerIntel
                        ? 'builder-upload-zone-active'
                        : 'builder-upload-zone'
                    }`}
                    onDrop={handleCustomerIntelDrop}
                    onDragOver={handleDragOver}
                    onDragEnter={(e) => handleDragEnter(e, setIsDraggingCustomerIntel)}
                    onDragLeave={(e) => handleDragLeave(e, setIsDraggingCustomerIntel)}
                  >
                    <div className="space-y-1 text-center">
                      <FileSpreadsheet
                        className={`mx-auto h-12 w-12 ${isDraggingCustomerIntel ? 'text-sky-400' : 'text-slate-500'}`}
                      />
                      <div className="flex text-sm text-slate-400">
                        <label
                          htmlFor="customerIntelFile"
                          className="builder-upload-link focus-within:outline-none focus-within:ring-2 focus-within:ring-sky-500 focus-within:ring-offset-2 focus-within:ring-offset-slate-900"
                        >
                          <span>Upload a file</span>
                          <input
                            id="customerIntelFile"
                            name="customerIntelFile"
                            type="file"
                            accept=".csv,.xlsx,.xls"
                            className="sr-only"
                            onChange={handleCustomerIntelFileChange}
                          />
                        </label>
                        <p className="pl-1">or drag and drop</p>
                      </div>
                      <p className="text-xs text-slate-500">CSV, XLSX, or XLS up to 50MB</p>
                      {isDraggingCustomerIntel && (
                        <p className="text-sm text-sky-400 mt-2 font-medium">Drop file here!</p>
                      )}
                      {customerIntelFile && !isDraggingCustomerIntel && (
                        <div className="flex items-center justify-center gap-2 mt-2">
                          <p className="text-sm text-emerald-400">
                            {customerIntelFileData ? '✓' : '⏳'} {customerIntelFile.name} (
                            {(customerIntelFile.size / 1024 / 1024).toFixed(2)} MB)
                            {customerIntelFileData && <span className="text-emerald-300 ml-1">(Ready)</span>}
                          </p>
                          <button
                            type="button"
                            onClick={() => { setCustomerIntelFile(null); setCustomerIntelFileData(null); setCustomerIntelStatus('idle'); setCustomerIntelStatusMessage('') }}
                            className="text-slate-400 hover:text-red-400 transition-colors"
                            title="Remove file"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                  {renderIntelStatusBlock(customerIntelStatus, customerIntelStatusMessage)}
                  <button
                    type="button"
                    onClick={() => {
                      if (staticCustomerProp1) {
                        // Load static data directly into the store — no file needed
                        setRawIntelligenceData(
                          buildStaticCustomerTemplate(
                            useDashboardStore.getState().data,
                            useDashboardStore.getState().dashboardName ?? dashboardNameInput
                          )
                        )
                        setProposition2Data(null)
                        setProposition3Data(null)
                        setIntelligenceType(modeToStoreType(intelMode))
                        setCustomerIntelStatus('success')
                        setCustomerIntelStatusMessage('Static Proposition 1 template loaded — 20 rows ready.')
                      } else {
                        handleProcessIntelligenceForTarget('customer')
                      }
                    }}
                    disabled={(!customerIntelFileData && !staticCustomerProp1) || intelProcessing !== null}
                    className="builder-btn-primary"
                  >
                    {intelProcessing === 'customer' ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Processing...
                      </>
                    ) : staticCustomerProp1 ? (
                      <>
                        <Upload className="w-5 h-5" />
                        Load Static Proposition 1
                      </>
                    ) : (
                      <>
                        <Upload className="w-5 h-5" />
                        Process Customer Intelligence Data
                      </>
                    )}
                  </button>
                </div>
              )}

              {intelMode.distributor && (
                <div className="builder-panel-nested space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Building2 className="h-5 w-5 text-violet-400/80" />
                      <h4 className="text-sm font-semibold text-slate-100">Distributor intelligence workbook</h4>
                    </div>
                    {/* Static Proposition 1 toggle */}
                    <label className="flex items-center gap-2 cursor-pointer select-none shrink-0">
                      <span className="text-xs font-medium text-slate-300">Static Proposition 1</span>
                      <div className="relative" onClick={() => setStaticDistributorProp1(!staticDistributorProp1)}>
                        <div className={`w-10 h-5 rounded-full transition-colors ${staticDistributorProp1 ? 'bg-teal-500' : 'bg-slate-600'}`} />
                        <div className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${staticDistributorProp1 ? 'translate-x-5' : 'translate-x-0'}`} />
                      </div>
                    </label>
                  </div>
                  {staticDistributorProp1 && (
                    <div className="rounded-md border border-teal-500/30 bg-teal-500/10 px-3 py-2 text-xs text-teal-300">
                      Static Proposition 1 is ON — the distributor intelligence tab will show the 20-row reference template instead of uploaded data.
                    </div>
                  )}
                  <label className="block text-sm font-medium text-slate-200 mb-2">
                    Distributor workbook <span className="text-red-500">*</span>
                  </label>
                  <div
                    className={`mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-dashed rounded-md transition-colors ${
                      isDraggingDistributorIntel
                        ? 'builder-upload-zone-active'
                        : 'builder-upload-zone'
                    }`}
                    onDrop={handleDistributorIntelDrop}
                    onDragOver={handleDragOver}
                    onDragEnter={(e) => handleDragEnter(e, setIsDraggingDistributorIntel)}
                    onDragLeave={(e) => handleDragLeave(e, setIsDraggingDistributorIntel)}
                  >
                    <div className="space-y-1 text-center">
                      <FileSpreadsheet
                        className={`mx-auto h-12 w-12 ${isDraggingDistributorIntel ? 'text-sky-400' : 'text-slate-500'}`}
                      />
                      <div className="flex text-sm text-slate-400">
                        <label
                          htmlFor="distributorIntelFile"
                          className="builder-upload-link focus-within:outline-none focus-within:ring-2 focus-within:ring-sky-500 focus-within:ring-offset-2 focus-within:ring-offset-slate-900"
                        >
                          <span>Upload a file</span>
                          <input
                            id="distributorIntelFile"
                            name="distributorIntelFile"
                            type="file"
                            accept=".csv,.xlsx,.xls"
                            className="sr-only"
                            onChange={handleDistributorIntelFileChange}
                          />
                        </label>
                        <p className="pl-1">or drag and drop</p>
                      </div>
                      <p className="text-xs text-slate-500">CSV, XLSX, or XLS up to 50MB</p>
                      {isDraggingDistributorIntel && (
                        <p className="text-sm text-sky-400 mt-2 font-medium">Drop file here!</p>
                      )}
                      {distributorIntelFile && !isDraggingDistributorIntel && (
                        <div className="flex items-center justify-center gap-2 mt-2">
                          <p className="text-sm text-emerald-400">
                            {distributorIntelFileData ? '✓' : '⏳'} {distributorIntelFile.name} (
                            {(distributorIntelFile.size / 1024 / 1024).toFixed(2)} MB)
                            {distributorIntelFileData && <span className="text-emerald-300 ml-1">(Ready)</span>}
                          </p>
                          <button
                            type="button"
                            onClick={() => { setDistributorIntelFile(null); setDistributorIntelFileData(null); setDistributorIntelStatus('idle'); setDistributorIntelStatusMessage('') }}
                            className="text-slate-400 hover:text-red-400 transition-colors"
                            title="Remove file"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                  {renderIntelStatusBlock(distributorIntelStatus, distributorIntelStatusMessage)}
                  <button
                    type="button"
                    onClick={() => {
                      if (staticDistributorProp1) {
                        setDistributorRawIntelligenceData(buildStaticDistributorTemplate())
                        setDistributorProposition2Data(null)
                        setDistributorProposition3Data(null)
                        setIntelligenceType(modeToStoreType(intelMode))
                        setDistributorIntelStatus('success')
                        setDistributorIntelStatusMessage('Static Proposition 1 template loaded — 20 rows ready.')
                      } else {
                        handleProcessIntelligenceForTarget('distributor')
                      }
                    }}
                    disabled={(!distributorIntelFileData && !staticDistributorProp1) || intelProcessing !== null}
                    className="builder-btn-primary"
                  >
                    {intelProcessing === 'distributor' ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Processing...
                      </>
                    ) : staticDistributorProp1 ? (
                      <>
                        <Upload className="w-5 h-5" />
                        Load Static Proposition 1
                      </>
                    ) : (
                      <>
                        <Upload className="w-5 h-5" />
                        Process Distributor Intelligence Data
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
          )}

          {activeTab === 'pricing' && (
          <div className="builder-card p-8">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-white mb-2">3. Pricing Analysis</h2>
              <p className="text-sm text-slate-400">Upload pricing analysis CSV/Excel file to display average selling price trends and analysis</p>
            </div>

            <div className="space-y-6">
              {/* Pricing Analysis File Upload */}
              <div>
                <label className="block text-sm font-medium text-slate-200 mb-2">
                  Pricing Analysis File <span className="text-red-500">*</span>
                </label>
                <div className="mt-1 flex justify-center px-6 pt-5 pb-6 builder-upload-zone">
                  <div className="space-y-1 text-center">
                    <DollarSign className="mx-auto h-12 w-12 text-slate-500" />
                    <div className="flex text-sm text-slate-400">
                      <label
                        htmlFor="pricingFile"
                        className="builder-upload-link focus-within:outline-none focus-within:ring-2 focus-within:ring-sky-500 focus-within:ring-offset-2 focus-within:ring-offset-slate-900"
                      >
                        <span>Upload a file</span>
                        <input
                          id="pricingFile"
                          name="pricingFile"
                          type="file"
                          accept=".csv,.xlsx,.xls"
                          className="sr-only"
                          onChange={(e) => {
                            if (e.target.files && e.target.files[0]) {
                              setPricingFile(snapshotFile(e.target.files[0], (m) => { setPricingStatus('error'); setPricingStatusMessage(m) }))
                              setPricingStatus('idle')
                              setPricingStatusMessage('')
                            }
                          }}
                        />
                      </label>
                      <p className="pl-1">or drag and drop</p>
                    </div>
                    <p className="text-xs text-slate-500">CSV, XLSX, or XLS up to 50MB</p>
                    {pricingFile && (
                      <p className="text-sm text-emerald-400 mt-2">
                        ✓ {pricingFile.name} ({(pricingFile.size / 1024 / 1024).toFixed(2)} MB)
                      </p>
                    )}
                  </div>
                </div>
                <div className="builder-callout-info mt-2">
                  <p>
                    <strong>Expected Format:</strong> The file should include columns: Region, Segment, Sub-segment, and year columns (e.g., 2020, 2021, 2022...) with pricing values. Similar structure to market value/volume data.
                  </p>
                </div>
              </div>

              {/* Status Message */}
              {pricingStatusMessage && (
                <div className={`p-4 rounded-xl flex items-start gap-3 ${statusBlockClass(pricingStatus)}`}>
                  {pricingStatus === 'success' ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-400 flex-shrink-0 mt-0.5" />
                  ) : pricingStatus === 'error' ? (
                    <XCircle className="h-5 w-5 text-red-400 flex-shrink-0 mt-0.5" />
                  ) : (
                    <Loader2 className="h-5 w-5 text-sky-400 flex-shrink-0 mt-0.5 animate-spin" />
                  )}
                  <p className="text-sm">{pricingStatusMessage}</p>
                </div>
              )}

              {/* Process Button */}
              <button
                onClick={handleProcessPricingAnalysis}
                disabled={!pricingFile || isProcessingPricing}
                className="builder-btn-primary"
              >
                {isProcessingPricing ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <Upload className="w-5 h-5" />
                    Process Pricing Analysis Data
                  </>
                )}
              </button>
            </div>
          </div>
          )}

          {activeTab === 'survey' && (
          <div className="builder-card p-8">
            <div className="mb-6 flex items-start justify-between gap-6">
              <div>
                <h2 className="text-2xl font-bold text-white mb-2">4. B2B / B2C Survey</h2>
                <p className="text-sm text-slate-400">
                  Add buyer-survey findings to your dashboard from a JSON export
                </p>
              </div>
              <div className="flex items-center gap-5 flex-shrink-0">
                  {/* Demo Voice of Customer (B2C) toggle */}
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-slate-400 font-medium">Demo Voice of Customer — B2C</span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !showDemoB2cSurveyToggle
                        setShowDemoB2cSurveyToggle(next)
                        setShowDemoB2cSurvey(next)
                      }}
                      className={`builder-toggle focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2 focus:ring-offset-slate-900 ${
                        showDemoB2cSurveyToggle ? 'builder-toggle-on' : 'builder-toggle-off'
                      }`}
                      aria-pressed={showDemoB2cSurveyToggle}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                          showDemoB2cSurveyToggle ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                  {/* Demo Voice of Customer (B2B) toggle */}
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-slate-400 font-medium">Demo Voice of Customer — B2B</span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !showDemoB2bSurveyToggle
                        setShowDemoB2bSurveyToggle(next)
                        setShowDemoB2bSurvey(next)
                      }}
                      className={`builder-toggle focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2 focus:ring-offset-slate-900 ${
                        showDemoB2bSurveyToggle ? 'builder-toggle-on' : 'builder-toggle-off'
                      }`}
                      aria-pressed={showDemoB2bSurveyToggle}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                          showDemoB2bSurveyToggle ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
              </div>
            </div>

            <BuyerSurveyDataInput mode={surveyMode} onModeChange={setSurveyMode} />

            <div className="mt-6 pt-6 border-t border-white/[0.06] space-y-8">
              <div>
                <h3 className="text-sm font-semibold text-slate-100 mb-2">Upload survey exports</h3>
                <p className="text-xs text-slate-400">
                  Each file is the analyst JSON export for one market, containing a{' '}
                  <span className="font-medium text-slate-200">segments</span> array of sections and
                  their questions. The market name, geography, respondent counts, executive summary
                  and methodology are all read from the file — nothing else to fill in. Each uploaded
                  survey becomes its own tab in the dashboard.
                </p>
              </div>

              {([
                {
                  kind: 'b2b' as BuyerSurveyKind,
                  enabled: surveyMode.b2b,
                  title: 'B2B survey export',
                  inputId: 'b2bSurveyFile',
                  Icon: Factory,
                  iconClass: 'text-sky-400/80',
                  file: b2bSurveyFile,
                  status: b2bSurveyStatus,
                  message: b2bSurveyStatusMessage,
                  dragging: isDraggingB2bSurvey,
                  setDragging: setIsDraggingB2bSurvey,
                },
                {
                  kind: 'b2c' as BuyerSurveyKind,
                  enabled: surveyMode.b2c,
                  title: 'B2C survey export',
                  inputId: 'b2cSurveyFile',
                  Icon: ShoppingCart,
                  iconClass: 'text-emerald-400/80',
                  file: b2cSurveyFile,
                  status: b2cSurveyStatus,
                  message: b2cSurveyStatusMessage,
                  dragging: isDraggingB2cSurvey,
                  setDragging: setIsDraggingB2cSurvey,
                },
              ]).filter((s) => s.enabled).map((s) => (
                <div key={s.kind} className="builder-panel-nested space-y-4">
                  <div className="flex items-center gap-2">
                    <s.Icon className={`h-5 w-5 ${s.iconClass}`} />
                    <h4 className="text-sm font-semibold text-slate-100">{s.title}</h4>
                  </div>

                  <label className="block text-sm font-medium text-slate-200">
                    Survey JSON <span className="text-red-500">*</span>
                  </label>
                  <div
                    className={`mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-dashed rounded-md transition-colors ${
                      s.dragging ? 'builder-upload-zone-active' : 'builder-upload-zone'
                    }`}
                    onDrop={(e) => handleSurveyDrop(e, s.kind)}
                    onDragOver={handleDragOver}
                    onDragEnter={(e) => handleDragEnter(e, s.setDragging)}
                    onDragLeave={(e) => handleDragLeave(e, s.setDragging)}
                  >
                    <div className="space-y-1 text-center">
                      <FileJson
                        className={`mx-auto h-12 w-12 ${s.dragging ? 'text-sky-400' : 'text-slate-500'}`}
                      />
                      <div className="flex text-sm text-slate-400">
                        <label
                          htmlFor={s.inputId}
                          className="builder-upload-link focus-within:outline-none focus-within:ring-2 focus-within:ring-sky-500 focus-within:ring-offset-2 focus-within:ring-offset-slate-900"
                        >
                          <span>Upload a file</span>
                          <input
                            id={s.inputId}
                            name={s.inputId}
                            type="file"
                            accept=".json,application/json"
                            className="sr-only"
                            onChange={(e) => handleSurveyFileChange(e, s.kind)}
                          />
                        </label>
                        <p className="pl-1">or drag and drop</p>
                      </div>
                      <p className="text-xs text-slate-500">JSON up to 50MB</p>
                      {s.dragging && (
                        <p className="text-sm text-sky-400 mt-2 font-medium">Drop file here!</p>
                      )}
                      {s.file && !s.dragging && (
                        <div className="flex items-center justify-center gap-2 mt-2">
                          <p className="text-sm text-emerald-400">
                            {s.status === 'success' ? '✓' : '⏳'} {s.file.name} (
                            {(s.file.size / 1024 / 1024).toFixed(2)} MB)
                            {s.status === 'success' && (
                              <span className="text-emerald-300 ml-1">(Loaded)</span>
                            )}
                          </p>
                          <button
                            type="button"
                            onClick={() => clearSurveyFile(s.kind)}
                            className="text-slate-400 hover:text-red-400 transition-colors"
                            title="Remove file"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                  {renderIntelStatusBlock(s.status, s.message)}
                </div>
              ))}

              <div className="builder-callout-info">
                <p>
                  <strong>Expected format:</strong> a JSON object with{' '}
                  <code>industry</code>, <code>geo</code>, <code>sample_size</code>,{' '}
                  <code>buyer_landscape</code>, <code>survey_methodology</code> and a{' '}
                  <code>segments</code> array. Each segment needs a <code>title</code> and a{' '}
                  <code>questions</code> array, where each question has <code>text</code> and{' '}
                  <code>options</code> (<code>label</code> + <code>pct</code>). Optional{' '}
                  <code>chart_type</code> values: pie, donut, horizontal_bar, vertical_bar,
                  lollipop. An <code>executive_summary</code> block is rendered when present.
                </p>
              </div>
            </div>
          </div>
          )}

          {activeTab === 'quadrant' && (
          <div className="builder-card p-8">
            <div className="mb-6 flex items-start justify-between gap-6">
              <div>
                <h2 className="text-2xl font-bold text-white mb-2">5. Coherent Quadrant</h2>
                <p className="text-sm text-slate-400">
                  Add competitive quadrant positioning to your dashboard from a JSON export
                </p>
              </div>
              <div className="flex items-center gap-5 flex-shrink-0">
                  {/* Demo quadrant toggle */}
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-slate-400 font-medium">Show Demo Quadrant</span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !showDemoQuadrantToggle
                        setShowDemoQuadrantToggle(next)
                        setShowDemoQuadrant(next)
                      }}
                      className={`builder-toggle focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2 focus:ring-offset-slate-900 ${
                        showDemoQuadrantToggle ? 'builder-toggle-on' : 'builder-toggle-off'
                      }`}
                      aria-pressed={showDemoQuadrantToggle}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                          showDemoQuadrantToggle ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
              </div>
            </div>

            <div className="space-y-8">
              <div>
                <h3 className="text-sm font-semibold text-slate-100 mb-2">Upload quadrant export</h3>
                <p className="text-xs text-slate-400">
                  The analyst JSON export for one market, containing the scored company
                  population and the two capability axes. Market name, geography, axis
                  parameters, per-company scores and quadrant placement are all read from the
                  file. The upload becomes its own{' '}
                  <span className="font-medium text-slate-200">Coherent Quadrant</span> tab in
                  the dashboard.
                </p>
              </div>

              <div className="builder-panel-nested space-y-4">
                <div className="flex items-center gap-2">
                  <Grid2x2 className="h-5 w-5 text-teal-400/80" />
                  <h4 className="text-sm font-semibold text-slate-100">Quadrant export</h4>
                </div>

                <label className="block text-sm font-medium text-slate-200">
                  Quadrant JSON <span className="text-red-500">*</span>
                </label>
                <div
                  className={`mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-dashed rounded-md transition-colors ${
                    isDraggingQuadrant ? 'builder-upload-zone-active' : 'builder-upload-zone'
                  }`}
                  onDrop={handleQuadrantDrop}
                  onDragOver={handleDragOver}
                  onDragEnter={(e) => handleDragEnter(e, setIsDraggingQuadrant)}
                  onDragLeave={(e) => handleDragLeave(e, setIsDraggingQuadrant)}
                >
                  <div className="space-y-1 text-center">
                    <FileJson
                      className={`mx-auto h-12 w-12 ${isDraggingQuadrant ? 'text-sky-400' : 'text-slate-500'}`}
                    />
                    <div className="flex text-sm text-slate-400">
                      <label
                        htmlFor="quadrantFile"
                        className="builder-upload-link focus-within:outline-none focus-within:ring-2 focus-within:ring-sky-500 focus-within:ring-offset-2 focus-within:ring-offset-slate-900"
                      >
                        <span>Upload a file</span>
                        <input
                          id="quadrantFile"
                          name="quadrantFile"
                          type="file"
                          accept=".json,application/json"
                          className="sr-only"
                          onChange={handleQuadrantFileChange}
                        />
                      </label>
                      <p className="pl-1">or drag and drop</p>
                    </div>
                    <p className="text-xs text-slate-500">JSON up to 50MB</p>
                    {isDraggingQuadrant && (
                      <p className="text-sm text-sky-400 mt-2 font-medium">Drop file here!</p>
                    )}
                    {quadrantFile && !isDraggingQuadrant && (
                      <div className="flex items-center justify-center gap-2 mt-2">
                        <p className="text-sm text-emerald-400">
                          {quadrantStatus === 'success' ? '✓' : '⏳'} {quadrantFile.name} (
                          {(quadrantFile.size / 1024 / 1024).toFixed(2)} MB)
                          {quadrantStatus === 'success' && (
                            <span className="text-emerald-300 ml-1">(Loaded)</span>
                          )}
                        </p>
                        <button
                          type="button"
                          onClick={clearQuadrantFile}
                          className="text-slate-400 hover:text-red-400 transition-colors"
                          title="Remove file"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                {renderIntelStatusBlock(quadrantStatus, quadrantStatusMessage)}
              </div>

              <div className="builder-callout-info">
                <p>
                  <strong>Expected format:</strong> a JSON object with <code>market</code>,{' '}
                  <code>geo</code>, <code>x_axis</code> and <code>y_axis</code> (each with a{' '}
                  <code>name</code> and a <code>parameters</code> list), plus a{' '}
                  <code>companies</code> array. Each company needs a <code>company</code> name
                  and a <code>quadrant</code> (Leaders, Challengers, Trailblazers or Evolving
                  Players), with optional <code>x_score</code>, <code>y_score</code>,{' '}
                  <code>overall_score</code>, and <code>x_parameters</code> /{' '}
                  <code>y_parameters</code> carrying per-parameter <code>score</code>,{' '}
                  <code>basis</code> and <code>evidence</code>. Companies that include
                  parameter detail are plotted on the chart; the rest are listed under Other
                  Noticeable Player.
                </p>
              </div>
            </div>
          </div>
          )}

          {activeTab === 'previous' && <PreviousDashboards />}

          {/* Process-all bar: stage files across every tab, then run them all
              from one place rather than visiting each tab to click its button. */}
          {activeTab !== 'previous' && (pendingUploads.length > 0 || loadedUploads.length > 0) && (
            <div className="sticky bottom-4 z-30 mt-6">
              <div className="builder-card border border-sky-500/30 bg-slate-900/95 p-4 shadow-xl backdrop-blur">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-6">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-sky-300">
                      {pendingUploads.length > 0
                        ? `${pendingUploads.length} file${pendingUploads.length === 1 ? '' : 's'} ready to process`
                        : 'All uploaded files processed'}
                    </h3>

                    <div className="mt-2 flex flex-wrap gap-2">
                      {queuedUploads
                        .filter((u) => u.done || u.run)
                        .map((u) => {
                          const isRunning = isProcessingAll && processAllStep === u.label
                          return (
                            <button
                              key={u.key}
                              type="button"
                              onClick={() => setActiveTab(u.tab)}
                              title={`Go to ${u.label}`}
                              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors ${
                                u.done
                                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                                  : isRunning
                                  ? 'border-sky-400/50 bg-sky-500/10 text-sky-300'
                                  : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                              }`}
                            >
                              {isRunning ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : u.done ? (
                                <CheckCircle2 className="h-3 w-3" />
                              ) : (
                                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                              )}
                              {u.label}
                            </button>
                          )
                        })}
                    </div>
                  </div>

                  {/* Not builder-btn-primary: that class hard-codes width:100%,
                      which would squeeze the summary beside it. */}
                  <button
                    type="button"
                    onClick={handleProcessAll}
                    disabled={
                      pendingUploads.length === 0 ||
                      isProcessingAll ||
                      isProcessingMarket ||
                      intelProcessing !== null ||
                      isProcessingPricing
                    }
                    className="flex w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-sky-500 via-indigo-500 to-violet-500 px-6 py-3 font-semibold text-white shadow-lg transition-transform hover:-translate-y-px disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0 lg:w-auto"
                  >
                    {isProcessingAll ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" />
                        Processing {processAllStep}…
                      </>
                    ) : (
                      <>
                        <Upload className="h-5 w-5" />
                        Process All ({pendingUploads.length})
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* View Dashboard Button - Shows when any data is processed (hidden on Previous tab) */}
        {activeTab !== 'previous' && (marketStatus === 'success' || hadIntelligenceUploadSuccess || pricingStatus === 'success' || hadSurveyUploadSuccess || hadQuadrantUploadSuccess || demoOnlyReady) && (
          <div className="mt-6 space-y-4">
            {/* View Dashboard */}
            <div className="builder-callout-ready">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-sky-300 mb-1">Ready to View Dashboard</h3>
                  <p className="text-sm text-slate-400">
                    {[
                      marketStatus === 'success' && 'Market',
                      hadIntelligenceUploadSuccess && 'Intelligence',
                      pricingStatus === 'success' && 'Pricing',
                      hadSurveyUploadSuccess && 'Survey',
                      hadQuadrantUploadSuccess && 'Quadrant',
                      !hadQuadrantUploadSuccess && showDemoQuadrantToggle && 'Demo Quadrant',
                      showDemoB2bSurveyToggle && 'Demo Voice of Customer - B2B',
                      showDemoB2cSurveyToggle && 'Demo Voice of Customer - B2C',
                    ].filter(Boolean).join(', ')} data processed. Open your workspace when you are ready.
                  </p>
                </div>
                {/* Plain Tailwind rather than builder-btn-primary, whose
                    width:100% overrode w-auto and crushed the text beside it. */}
                <button
                  type="button"
                  onClick={handleViewDashboard}
                  className="flex w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-sky-500 via-indigo-500 to-violet-500 px-6 py-3 font-semibold text-white shadow-lg transition-transform hover:-translate-y-px sm:w-auto"
                >
                  <Eye className="h-5 w-5" />
                  View Dashboard
                  <ArrowRight className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Generate Shareable Link */}
            <div className="builder-callout-share">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <h3 className="text-sm font-semibold text-emerald-300 mb-1 flex items-center gap-2">
                    <svg className="h-4 w-4 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                    </svg>
                    Generate Shareable Link
                  </h3>
                  <p className="text-sm text-slate-400 mb-3">
                    Create a permanent link to share this dashboard with your client. The link works on any browser and never expires.
                  </p>

                  {shareLinkError && (
                    <div className="flex items-start gap-2 p-2.5 mb-3 builder-status-error rounded-lg">
                      <svg className="h-4 w-4 text-red-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <p className="text-xs">{shareLinkError}</p>
                    </div>
                  )}

                  {shareUrl ? (
                    <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={shareUrl}
                        className="builder-input flex-1 min-w-[200px] font-mono text-sm select-all"
                        onClick={e => (e.target as HTMLInputElement).select()}
                      />
                      <button
                        type="button"
                        onClick={handleCopyLink}
                        className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                          linkCopied
                            ? 'bg-emerald-600 text-white'
                            : 'builder-btn-ghost text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/10'
                        }`}
                      >
                        {linkCopied ? (
                          <>
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                            Copied!
                          </>
                        ) : (
                          <>
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                            </svg>
                            Copy Link
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setShareUrl(null); setLinkCopied(false); setShareLinkError(null) }}
                        className="builder-btn-ghost text-emerald-300 border-emerald-500/30"
                        title="Generate a new link"
                      >
                        New Link
                      </button>
                    </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={handleGenerateLink}
                      disabled={isGeneratingLink}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-45 disabled:cursor-not-allowed transition-colors font-medium text-sm"
                    >
                      {isGeneratingLink ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Saving Dashboard…
                        </>
                      ) : (
                        <>
                          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                          </svg>
                          Generate Shareable Link
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  )
}
