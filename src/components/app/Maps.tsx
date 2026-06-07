'use client'

import { useMemo, useState } from 'react'
import type { AppJob } from '@/types/database'
import { formatCurrency, parseLocalDate } from '@/lib/utils'
import { useConfirm } from '@/components/providers/ConfirmProvider'

interface MapsProps {
  jobs: AppJob[]
  onNavigate?: (view: string) => void
  showSuccess?: (message: string) => void
}

interface MapPin {
  job: AppJob
  x: number
  y: number
}

const PIN_POSITIONS = [
  { x: 22, y: 34 },
  { x: 58, y: 27 },
  { x: 74, y: 56 },
  { x: 38, y: 68 },
  { x: 48, y: 45 },
  { x: 82, y: 32 },
  { x: 28, y: 78 },
]

function getEstimateLabel(job: AppJob) {
  if (job.estimateLow && job.estimateHigh) return `${formatCurrency(job.estimateLow)} - ${formatCurrency(job.estimateHigh)}`
  if (job.estimateLow) return `From ${formatCurrency(job.estimateLow)}`
  if (job.estimateHigh) return `Up to ${formatCurrency(job.estimateHigh)}`
  if (job.revenue) return formatCurrency(job.revenue)
  return 'Not set'
}

function getStatusLabel(job: AppJob) {
  if (job.status) return job.status.replace('_', ' ')
  return job.revenue > 0 ? 'completed' : 'scheduled'
}

function formatDate(date: string) {
  return parseLocalDate(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function Maps({ jobs, onNavigate, showSuccess }: MapsProps) {
  const { confirm } = useConfirm()
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null)

  const pins = useMemo<MapPin[]>(() => {
    return jobs
      .filter(job => job.customerName)
      .slice(0, PIN_POSITIONS.length)
      .map((job, index) => ({
        job,
        ...PIN_POSITIONS[index],
      }))
  }, [jobs])

  const selectedPin = pins.find(pin => pin.job.id === selectedJobId) || null
  const selectedJob = selectedPin?.job || null

  const handleChange = async () => {
    if (!selectedJob) return

    const confirmed = await confirm({
      title: 'Change this contact?',
      message: `Are you sure you want to go back and change "${selectedJob.customerName}"?`,
      confirmLabel: 'Change',
      variant: 'warning',
    })

    if (!confirmed) return
    showSuccess?.(`Ready to change "${selectedJob.customerName}" in Jobs.`)
    onNavigate?.('jobs')
  }

  return (
    <div className="page-content">
      <div className="page-header">
        <div>
          <h1 className="page-title">Map</h1>
          <p className="page-subtitle">
            Click a pin to open the customer, time window, estimate, and status.
          </p>
        </div>
        <button onClick={() => onNavigate?.('calendar')} className="app-btn-secondary text-sm py-2.5 px-4">
          View Calendar
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--color-border-light)] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[var(--color-text-primary)]">Mock service map</h2>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">{pins.length} mapped contact{pins.length !== 1 ? 's' : ''}</p>
            </div>
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-orange-500/10 text-orange-600 dark:text-orange-400">
              Demo map
            </span>
          </div>

          {pins.length > 0 ? (
            <div className="relative h-[520px] overflow-hidden bg-gradient-to-br from-slate-100 via-orange-50 to-amber-100 dark:from-slate-950 dark:via-slate-900 dark:to-orange-950">
              <div className="absolute inset-0 opacity-40">
                <div className="absolute left-[12%] top-0 h-full w-16 -rotate-12 bg-white/60 dark:bg-white/5" />
                <div className="absolute left-[42%] top-0 h-full w-10 rotate-6 bg-white/70 dark:bg-white/5" />
                <div className="absolute left-0 top-[38%] h-12 w-full -rotate-3 bg-white/70 dark:bg-white/5" />
                <div className="absolute left-0 top-[68%] h-10 w-full rotate-2 bg-white/60 dark:bg-white/5" />
              </div>
              <div className="absolute inset-0 bg-[linear-gradient(rgba(15,23,42,0.08)_1px,transparent_1px),linear-gradient(90deg,rgba(15,23,42,0.08)_1px,transparent_1px)] bg-[length:48px_48px] dark:bg-[linear-gradient(rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.05)_1px,transparent_1px)]" />

              {pins.map((pin, index) => {
                const isSelected = selectedJobId === pin.job.id
                return (
                  <button
                    key={pin.job.id}
                    type="button"
                    onClick={() => setSelectedJobId(pin.job.id)}
                    aria-label={`Open ${pin.job.customerName}`}
                    className={`absolute -translate-x-1/2 -translate-y-full group transition-all ${isSelected ? 'z-20 scale-110' : 'z-10 hover:scale-105'}`}
                    style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
                  >
                    <span className={`block min-w-[132px] rounded-xl border px-3 py-2 text-left shadow-lg backdrop-blur transition-colors ${
                      isSelected
                        ? 'bg-orange-500 text-white border-orange-400'
                        : 'bg-white/95 dark:bg-slate-900/95 border-white/80 dark:border-slate-700 text-slate-900 dark:text-white'
                    }`}>
                      <span className="block text-xs font-bold truncate">{pin.job.customerName}</span>
                      <span className={`block text-[10px] truncate ${isSelected ? 'text-orange-50' : 'text-slate-500 dark:text-slate-400'}`}>
                        {pin.job.appointmentWindow || formatDate(pin.job.date)}
                      </span>
                    </span>
                    <span className={`mx-auto block h-5 w-5 rotate-45 rounded-br-full rounded-tl-full rounded-tr-full border-2 shadow-md ${
                      isSelected ? 'bg-orange-500 border-white' : 'bg-white dark:bg-slate-900 border-orange-500'
                    }`}>
                      <span className={`absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full ${isSelected ? 'bg-white' : 'bg-orange-500'}`} />
                    </span>
                    <span className="sr-only">Pin {index + 1}</span>
                  </button>
                )
              })}
            </div>
          ) : (
            <div className="h-[420px] flex items-center justify-center p-6 text-center">
              <div>
                <div className="w-14 h-14 rounded-2xl bg-orange-500/10 text-orange-500 flex items-center justify-center mx-auto mb-3">
                  <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                  </svg>
                </div>
                <h2 className="text-lg font-semibold text-[var(--color-text-primary)]">No contacts to map yet</h2>
                <p className="text-sm text-[var(--color-text-muted)] mt-1">Add jobs or scheduled estimates to see pins here.</p>
              </div>
            </div>
          )}
        </div>

        <aside className="bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-2xl overflow-hidden h-fit xl:sticky xl:top-6">
          <div className="px-5 py-4 border-b border-[var(--color-border-light)]">
            <p className="text-[10px] uppercase tracking-widest font-semibold text-[var(--color-text-faint)]">Selected pin</p>
            <h2 className="text-lg font-bold text-[var(--color-text-primary)] mt-1">
              {selectedJob ? selectedJob.customerName : 'Pick a contact'}
            </h2>
          </div>

          {selectedJob ? (
            <div className="p-5 space-y-4">
              <div className="grid gap-3">
                <label className="block">
                  <span className="text-xs font-semibold text-[var(--color-text-muted)]">Customer</span>
                  <input readOnly value={selectedJob.customerName} className="mt-1 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] px-3 py-2.5 text-sm text-[var(--color-text-primary)]" />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-[var(--color-text-muted)]">Time window</span>
                  <input readOnly value={selectedJob.appointmentWindow || formatDate(selectedJob.date)} className="mt-1 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] px-3 py-2.5 text-sm text-[var(--color-text-primary)]" />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-[var(--color-text-muted)]">Estimate</span>
                  <input readOnly value={getEstimateLabel(selectedJob)} className="mt-1 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] px-3 py-2.5 text-sm text-[var(--color-text-primary)]" />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-[var(--color-text-muted)]">Status</span>
                  <input readOnly value={getStatusLabel(selectedJob)} className="mt-1 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] px-3 py-2.5 text-sm capitalize text-[var(--color-text-primary)]" />
                </label>
              </div>

              {selectedJob.address && (
                <div className="rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-light)] px-3 py-2.5">
                  <p className="text-xs font-semibold text-[var(--color-text-muted)] mb-1">Address</p>
                  <p className="text-sm text-[var(--color-text-primary)]">{selectedJob.address}</p>
                </div>
              )}

              <button onClick={handleChange} className="app-btn-primary w-full justify-center">
                Change
              </button>
            </div>
          ) : (
            <div className="p-5 text-sm text-[var(--color-text-muted)]">
              Click any pin on the mock map to fill this contact form from existing job data.
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
