'use client'

import { useMemo, useState } from 'react'
import type { AppJob } from '@/types/database'
import { formatCurrency, formatLocalDateInput, parseLocalDate } from '@/lib/utils'

type DateFilter = 'today' | 'week' | 'custom'
type WorkFilter = 'all' | 'jobs' | 'estimates'
type PinTone = 'blue' | 'orange' | 'green' | 'gray'

interface MapsProps {
  jobs: AppJob[]
  selectedJobId?: string | null
  isDemoMode?: boolean
  isPro?: boolean
  onNavigate?: (view: string) => void
}

interface MapStop {
  job: AppJob
  x: number
  y: number
  phone?: string
}

const DEMO_POSITIONS: Record<string, { x: number; y: number }> = {
  'demo-1': { x: 36, y: 31 },
  'demo-2': { x: 55, y: 43 },
  'demo-3': { x: 41, y: 68 },
  'demo-4': { x: 61, y: 38 },
  'demo-5': { x: 69, y: 54 },
  'demo-6': { x: 30, y: 74 },
}

const DEMO_PHONES: Record<string, string> = {
  'demo-1': '(555) 678-9012',
  'demo-2': '(555) 321-7711',
  'demo-3': '(555) 456-7890',
  'demo-4': '(555) 220-1188',
  'demo-5': '(555) 909-2424',
  'demo-6': '(555) 345-6789',
}

const PIN_STYLES: Record<PinTone, { pin: string; soft: string; text: string; label: string }> = {
  blue: {
    pin: 'bg-blue-500 border-blue-200 text-white',
    soft: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
    text: 'text-blue-600 dark:text-blue-400',
    label: 'Scheduled job',
  },
  orange: {
    pin: 'bg-orange-500 border-orange-200 text-white',
    soft: 'bg-orange-500/10 text-orange-600 dark:text-orange-400',
    text: 'text-orange-600 dark:text-orange-400',
    label: 'Estimate',
  },
  green: {
    pin: 'bg-green-500 border-green-200 text-white',
    soft: 'bg-green-500/10 text-green-600 dark:text-green-400',
    text: 'text-green-600 dark:text-green-400',
    label: 'Completed',
  },
  gray: {
    pin: 'bg-slate-400 border-slate-200 text-white',
    soft: 'bg-slate-500/10 text-slate-600 dark:text-slate-300',
    text: 'text-slate-600 dark:text-slate-300',
    label: 'Cancelled',
  },
}

function hashToPosition(seed: string) {
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) {
    hash = ((hash << 5) - hash + seed.charCodeAt(i)) | 0
  }
  const positive = Math.abs(hash)
  return {
    x: 18 + (positive % 64),
    y: 20 + ((Math.floor(positive / 97)) % 58),
  }
}

function getTone(job: AppJob): PinTone {
  if (job.status === 'cancelled') return 'gray'
  if (job.status === 'completed') return 'green'
  if (job.scheduledKind === 'estimate' || job.scheduledKind === 'free_estimate') return 'orange'
  return 'blue'
}

function isEstimate(job: AppJob) {
  return job.scheduledKind === 'estimate' || job.scheduledKind === 'free_estimate'
}

function formatJobDate(date: string) {
  return parseLocalDate(date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}

function getMoneyLabel(job: AppJob) {
  if (job.status === 'completed') return formatCurrency(job.revenue || 0)
  if (job.estimateLow || job.estimateHigh) {
    const low = job.estimateLow ? formatCurrency(job.estimateLow) : '$0'
    return job.estimateHigh ? `${low} - ${formatCurrency(job.estimateHigh)}` : low
  }
  if (job.scheduledKind === 'free_estimate') return 'Free estimate'
  return job.revenue > 0 ? formatCurrency(job.revenue) : 'Not priced'
}

function googleMapsUrl(address: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
}

function routeUrl(stops: MapStop[]) {
  const addresses = stops
    .map(stop => stop.job.address)
    .filter((address): address is string => !!address)
    .slice(0, 9)

  if (addresses.length <= 1) return addresses[0] ? googleMapsUrl(addresses[0]) : 'https://www.google.com/maps'
  return `https://www.google.com/maps/dir/${addresses.map(address => encodeURIComponent(address)).join('/')}`
}

export function Maps({ jobs, selectedJobId, isDemoMode = false, isPro = false, onNavigate }: MapsProps) {
  const today = formatLocalDateInput()
  const [dateFilter, setDateFilter] = useState<DateFilter>('today')
  const [workFilter, setWorkFilter] = useState<WorkFilter>('all')
  const [manualSelectedStopId, setManualSelectedStopId] = useState<string | null>(null)

  const weekEnd = useMemo(() => {
    const end = new Date()
    end.setDate(end.getDate() + 6)
    return formatLocalDateInput(end)
  }, [])

  const mapStops = useMemo<MapStop[]>(() => {
    return jobs
      .filter(job => !!job.address)
      .map(job => {
        const demoPosition = DEMO_POSITIONS[job.id]
        const fallback = hashToPosition(`${job.id}-${job.address}`)
        return {
          job,
          x: demoPosition?.x ?? fallback.x,
          y: demoPosition?.y ?? fallback.y,
          phone: DEMO_PHONES[job.id],
        }
      })
      .sort((a, b) => a.job.date.localeCompare(b.job.date))
  }, [jobs])

  const filteredStops = useMemo(() => {
    return mapStops.filter(stop => {
      const { job } = stop
      const matchesWork =
        workFilter === 'all' ||
        (workFilter === 'jobs' && !isEstimate(job)) ||
        (workFilter === 'estimates' && isEstimate(job))

      if (!matchesWork) return false
      if (dateFilter === 'today') return job.date === today
      if (dateFilter === 'week') return job.date >= today && job.date <= weekEnd
      return job.date >= today
    })
  }, [dateFilter, mapStops, today, weekEnd, workFilter])

  const requestedStopId = manualSelectedStopId || selectedJobId || null
  const requestedStop = mapStops.find(stop => stop.job.id === requestedStopId) || null
  const visibleStops = requestedStop && !filteredStops.some(stop => stop.job.id === requestedStop.job.id)
    ? [requestedStop, ...filteredStops]
    : filteredStops
  const selectedStop = visibleStops.find(stop => stop.job.id === requestedStopId) || visibleStops[0] || null
  const activeStopId = selectedStop?.job.id || null
  const todayCount = visibleStops.filter(stop => stop.job.date === today).length
  const routeStops = visibleStops.filter(stop => stop.job.status !== 'cancelled')
  const downtownCluster = visibleStops.filter(stop => stop.x >= 50 && stop.x <= 64 && stop.y >= 34 && stop.y <= 48)

  const selectDateFilter = (filter: DateFilter) => {
    if (!isPro && filter !== 'today') return
    setDateFilter(filter)
  }

  return (
    <div className="page-content">
      <div className="page-header">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-orange-500/10 text-orange-600 dark:text-orange-400 text-xs font-semibold mb-3">
            {isDemoMode ? 'Demo mode map - no Google API calls' : 'Demo map - no Google API calls'}
          </div>
          <h1 className="page-title">Maps</h1>
          <p className="page-subtitle">
            Plan today geographically with pins for jobs, estimates, completed work, and cancellations.
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <a
            href={routeUrl(routeStops)}
            target="_blank"
            rel="noopener noreferrer"
            className={`app-btn-primary text-sm py-2.5 px-4 ${!isPro ? 'opacity-60 pointer-events-none' : ''}`}
            aria-disabled={!isPro}
          >
            Open route in Google
          </a>
        </div>
      </div>

      <div className="app-card p-3 sm:p-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {(['today', 'week', 'custom'] as DateFilter[]).map(filter => (
              <button
                key={filter}
                type="button"
                onClick={() => selectDateFilter(filter)}
                disabled={!isPro && filter !== 'today'}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  dateFilter === filter
                    ? 'bg-orange-500 text-white shadow-sm'
                    : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                } ${!isPro && filter !== 'today' ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                {filter === 'today' ? 'Today' : filter === 'week' ? 'This Week' : 'Custom'}
                {!isPro && filter !== 'today' && <span className="ml-1 text-[10px]">PRO</span>}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'jobs', 'estimates'] as WorkFilter[]).map(filter => (
              <button
                key={filter}
                type="button"
                onClick={() => setWorkFilter(filter)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  workFilter === filter
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                }`}
              >
                {filter === 'all' ? 'Jobs + Estimates' : filter === 'jobs' ? 'Jobs' : 'Estimates'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 app-card overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--color-border-light)] flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-[var(--color-text-primary)]">Austin service area</p>
              <p className="text-xs text-[var(--color-text-muted)]">
                {visibleStops.length} visible stop{visibleStops.length !== 1 ? 's' : ''} - {todayCount} today
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-[10px] font-semibold">
              {(['blue', 'orange', 'green', 'gray'] as PinTone[]).map(tone => (
                <span key={tone} className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full ${PIN_STYLES[tone].soft}`}>
                  <span className={`w-2 h-2 rounded-full ${PIN_STYLES[tone].pin.split(' ')[0]}`} />
                  {PIN_STYLES[tone].label}
                </span>
              ))}
            </div>
          </div>

          <div className="relative h-[520px] overflow-hidden bg-[#edf6f9] dark:bg-[#111827]">
            <div className="absolute inset-0 opacity-80 dark:opacity-50" style={{
              backgroundImage: 'linear-gradient(35deg, transparent 0 46%, rgba(148, 163, 184, .38) 46% 48%, transparent 48% 100%), linear-gradient(145deg, transparent 0 42%, rgba(249, 115, 22, .28) 42% 44%, transparent 44% 100%), linear-gradient(90deg, rgba(37, 99, 235, .10) 0 18%, transparent 18% 100%), radial-gradient(circle at 62% 40%, rgba(249, 115, 22, .18), transparent 20%), radial-gradient(circle at 38% 70%, rgba(34, 197, 94, .16), transparent 22%)',
            }} />
            <div className="absolute inset-4 rounded-2xl border border-white/70 dark:border-white/10 pointer-events-none" />
            <div className="absolute left-8 top-8 rounded-xl bg-white/85 dark:bg-slate-950/80 border border-white/70 dark:border-white/10 shadow-sm px-3 py-2">
              <p className="text-xs font-bold text-[var(--color-text-primary)]">Dyia Maps demo</p>
              <p className="text-[10px] text-[var(--color-text-muted)]">Cached coordinates preview</p>
            </div>

            {downtownCluster.length >= 2 && (
              <button
                type="button"
                onClick={() => setManualSelectedStopId(downtownCluster[0].job.id)}
                className="absolute z-20 -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-slate-900 text-white border-4 border-white shadow-lg flex items-center justify-center text-sm font-bold hover:scale-105 transition-transform"
                style={{ left: '58%', top: '40%' }}
                aria-label={`${downtownCluster.length} stops clustered downtown`}
              >
                {downtownCluster.length}
              </button>
            )}

            {visibleStops.map(stop => {
              const tone = getTone(stop.job)
              const isSelected = activeStopId === stop.job.id
              const isToday = stop.job.date === today
              return (
                <button
                  key={stop.job.id}
                  type="button"
                  onClick={() => setManualSelectedStopId(stop.job.id)}
                  className={`absolute z-30 -translate-x-1/2 -translate-y-full transition-all ${isSelected ? 'scale-125' : 'hover:scale-110'}`}
                  style={{ left: `${stop.x}%`, top: `${stop.y}%` }}
                  aria-label={`Show ${stop.job.customerName} map details`}
                >
                  {isSelected && (
                    <span className="absolute left-1/2 -top-8 -translate-x-1/2 whitespace-nowrap rounded-full bg-slate-900 px-2 py-1 text-[10px] font-bold text-white shadow-lg dark:bg-white dark:text-slate-900">
                      {stop.job.customerName}
                    </span>
                  )}
                  {isToday && <span className="absolute inset-0 rounded-full bg-orange-400/40 animate-ping" />}
                  <span className={`relative flex h-9 w-9 items-center justify-center rounded-full border-4 shadow-lg ${PIN_STYLES[tone].pin} ${isToday ? 'h-11 w-11' : ''} ${isSelected ? 'ring-4 ring-orange-300/70 dark:ring-orange-400/60' : ''}`}>
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18s6-5.686 6-11A6 6 0 104 7c0 5.314 6 11 6 11zm0-8a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
                    </svg>
                  </span>
                </button>
              )
            })}

            {visibleStops.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center p-6">
                <div className="max-w-sm text-center bg-white/90 dark:bg-slate-950/90 border border-white/70 dark:border-white/10 rounded-2xl p-6 shadow-lg">
                  <p className="text-sm font-bold text-[var(--color-text-primary)]">No mapped stops yet</p>
                  <p className="text-xs text-[var(--color-text-muted)] mt-1">
                    Add addresses to scheduled jobs and they will appear here when Maps connects to saved coordinates.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        <aside className="app-card overflow-hidden">
          {selectedStop ? (
            <>
              <div className="px-5 py-4 border-b border-[var(--color-border-light)] bg-gradient-to-r from-orange-50 to-amber-50 dark:from-orange-900/20 dark:to-amber-900/20">
                <span className={`inline-flex items-center px-2 py-1 rounded-full text-[10px] font-bold ${PIN_STYLES[getTone(selectedStop.job)].soft}`}>
                  {PIN_STYLES[getTone(selectedStop.job)].label}
                </span>
                <h2 className="text-lg font-bold text-[var(--color-text-primary)] mt-2">{selectedStop.job.customerName}</h2>
                <p className="text-xs text-[var(--color-text-muted)]">
                  {formatJobDate(selectedStop.job.date)}{selectedStop.job.appointmentWindow ? ` - ${selectedStop.job.appointmentWindow}` : ''}
                </p>
              </div>

              <div className="p-5 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[var(--color-bg-subtle)] p-3">
                    <p className="text-[10px] uppercase tracking-wide text-[var(--color-text-faint)] font-bold">Value</p>
                    <p className={`text-sm font-bold ${PIN_STYLES[getTone(selectedStop.job)].text}`}>{getMoneyLabel(selectedStop.job)}</p>
                  </div>
                  <div className="rounded-xl bg-[var(--color-bg-subtle)] p-3">
                    <p className="text-[10px] uppercase tracking-wide text-[var(--color-text-faint)] font-bold">Status</p>
                    <p className="text-sm font-bold text-[var(--color-text-primary)] capitalize">{selectedStop.job.status || 'scheduled'}</p>
                  </div>
                </div>

                <div>
                  <p className="text-[10px] uppercase tracking-wide text-[var(--color-text-faint)] font-bold mb-1">Address</p>
                  <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">{selectedStop.job.address}</p>
                </div>

                {selectedStop.job.notes && (
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-[var(--color-text-faint)] font-bold mb-1">Notes</p>
                    <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">{selectedStop.job.notes}</p>
                  </div>
                )}

                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigate?.('jobs')}
                    className="w-full app-btn-primary justify-center text-sm py-2.5"
                  >
                    Open in Jobs
                  </button>
                  <a
                    href={selectedStop.job.address ? googleMapsUrl(selectedStop.job.address) : 'https://www.google.com/maps'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full app-btn-secondary justify-center text-sm py-2.5"
                  >
                    Open in Google Maps
                  </a>
                  {selectedStop.phone ? (
                    <a href={`tel:${selectedStop.phone}`} className="w-full app-btn-secondary justify-center text-sm py-2.5">
                      Call customer
                    </a>
                  ) : (
                    <button type="button" disabled className="w-full app-btn-secondary justify-center text-sm py-2.5 opacity-50 cursor-not-allowed">
                      Call customer
                    </button>
                  )}
                </div>

                <div className="rounded-xl border border-orange-500/20 bg-orange-500/10 p-3">
                  <p className="text-xs font-bold text-orange-600 dark:text-orange-400">Pro route planning</p>
                  <p className="text-xs text-[var(--color-text-muted)] mt-1">
                    Week ranges, custom dates, multi-stop Google links, and AI route suggestions are the upgrade hooks.
                  </p>
                </div>
              </div>
            </>
          ) : (
            <div className="p-8 text-center">
              <p className="text-sm font-bold text-[var(--color-text-primary)]">Select a pin</p>
              <p className="text-xs text-[var(--color-text-muted)] mt-1">Job details and map actions will appear here.</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
