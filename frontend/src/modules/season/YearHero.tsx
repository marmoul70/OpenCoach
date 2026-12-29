/** Carte nuit : les kilomètres de l'année et leur relief, semaine par semaine. */

import { ChevronLeft, ChevronRight, Mail, Share } from 'lucide-react'
import { useId, type ReactNode } from 'react'

import { areaPath, smoothPath } from '../../components/charts/paths'
import { formatNumber, type SeasonReview } from './seasonApi'
import { evolution, heightAt, MONTH_INITIALS, reliefFlags, reliefPoints } from './seasonMath'

function RoundButton({ label, disabled, onClick, children }: { label: string, disabled?: boolean, onClick: () => void, children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-35 disabled:hover:bg-white/10">
      {children}
    </button>
  )
}

function Comparison({ review }: { review: SeasonReview }) {
  const change = evolution(review.totals.distance_km, review.previous?.distance_km)
  if (!change) return null
  const when = review.in_progress ? ' à la même date' : ''
  if (change === '=') return <>Autant qu’en {review.year - 1}{when}.</>
  return <><b className="font-bold text-white">{change.slice(1)} de {change.startsWith('+') ? 'plus' : 'moins'}</b> qu’en {review.year - 1}{when}.</>
}

function Relief({ review }: { review: SeasonReview }) {
  const id = useId()
  const points = reliefPoints(review)
  if (points.length < 2) return null
  // Marge en haut pour les drapeaux.
  const line = points.map(([x, y]) => [x * 1000, 96 - y * 72] as const)
  return (
    <div aria-hidden="true" className="relative h-[128px] lg:h-[170px]">
      <svg viewBox="0 0 1000 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#5b83ff" stopOpacity={0.75} />
            <stop offset="1" stopColor="#5b83ff" stopOpacity={0.05} />
          </linearGradient>
        </defs>
        <path d={areaPath(line, 100)} fill={`url(#${id})`} />
        <path d={smoothPath(line)} fill="none" stroke="#ffffff" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      {reliefFlags(review).map(flag => (
        <span key={flag.share} className="absolute" style={{ left: `${flag.share * 100}%`, top: `${96 - heightAt(points, flag.share) * 72}%` }}>
          <svg width="14" height="22" viewBox="0 0 14 22" className="absolute -top-[22px] left-0">
            <path d="M1 22V1" stroke="#ffffff" strokeWidth="1.5" />
            <path d="M1 1l12 4.5L1 10z" fill="#a9bcff" />
          </svg>
        </span>
      ))}
    </div>
  )
}

export function YearHero({ review, sharing, mailing, onYear, onShare, onMail }: {
  review: SeasonReview
  sharing: boolean
  mailing: boolean
  onYear: (year: number) => void
  onShare: () => void
  onMail: () => void
}) {
  const { totals, year, available_years: years } = review
  const hours = Math.floor(totals.minutes / 60)
  const figures = [
    [`${formatNumber(totals.elevation_gain_m)} m`, 'de D+'],
    [hours > 0 ? `${formatNumber(hours)} h` : `${Math.round(totals.minutes)} min`, 'de course'],
    [formatNumber(totals.count), totals.count > 1 ? 'sorties' : 'sortie'],
  ]
  return (
    <section
      aria-label={`Ton année ${year}`}
      className="relative overflow-hidden rounded-[18px] bg-[var(--oc-nav-bg)] text-white ring-1 ring-white/5"
      style={{ backgroundImage: 'radial-gradient(420px 300px at 92% 0%, rgba(91,131,255,0.46), transparent 70%)' }}
    >
      <div className="px-[18px] pt-3.5 lg:px-7 lg:pt-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <RoundButton label={`Année ${year - 1}`} disabled={!years.includes(year - 1)} onClick={() => onYear(year - 1)}><ChevronLeft className="h-5 w-5" aria-hidden="true" /></RoundButton>
            <span className="px-1 text-[20px] font-extrabold tabular-nums">{year}</span>
            <RoundButton label={`Année ${year + 1}`} disabled={!years.includes(year + 1)} onClick={() => onYear(year + 1)}><ChevronRight className="h-5 w-5" aria-hidden="true" /></RoundButton>
          </div>
          {totals.count > 0 && (
            <div className="flex gap-2">
              <RoundButton label="Recevoir par e-mail" disabled={mailing} onClick={onMail}><Mail className="h-5 w-5" aria-hidden="true" /></RoundButton>
              <RoundButton label="Partager mon année" disabled={sharing} onClick={onShare}><Share className="h-5 w-5" aria-hidden="true" /></RoundButton>
            </div>
          )}
        </div>
        {totals.count > 0 ? (
          <div className="mt-5 flex flex-col gap-[18px] lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="whitespace-nowrap text-[80px] font-extrabold leading-[0.9] tracking-[-0.055em] tabular-nums lg:text-[112px]">
                {formatNumber(totals.distance_km)}<span className="ml-2 text-[27px] tracking-[-0.02em] text-[#a9bcff] lg:text-[36px]">km</span>
              </p>
              <p className="mt-3 text-[15px] leading-[1.45] text-[#dfe5f5]"><Comparison review={review} /></p>
            </div>
            <dl className="flex flex-wrap gap-x-6 gap-y-3 lg:gap-x-10">
              {figures.map(([value, label]) => (
                <div key={label} className="flex flex-col-reverse">
                  <dt className="text-[13px] text-[#c3cce4]">{label}</dt>
                  <dd className="whitespace-nowrap text-[22px] font-extrabold leading-tight tabular-nums tracking-[-0.03em]">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : <p className="py-8 text-[17px] font-semibold">{review.headline}</p>}
      </div>
      {totals.count > 0 && (
        <>
          <Relief review={review} />
          <div aria-hidden="true" className="flex bg-[var(--oc-nav-bg)] pb-3 pt-2 text-[13px] text-[#9aa8c9]">
            {MONTH_INITIALS.map((initial, index) => <span key={index} className="flex-1 text-center">{initial}</span>)}
          </div>
        </>
      )}
    </section>
  )
}
