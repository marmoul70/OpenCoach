


export function DebriefMetric({
  label,
  value,
  detail,
}: {
  label: string
  value: string
  detail: string
}) {
  return (
    <div className="rounded-[10px] bg-[var(--oc-surface-muted)] px-3 py-3 dark:bg-[var(--oc-surface)]/[0.025]">
      <p className="text-[8px] font-bold uppercase tracking-[0.08em] text-[var(--oc-muted)]">
        {label}
      </p>

      <p className="mt-1 text-[17px] font-bold tracking-[-0.025em] text-[var(--oc-text-secondary)] dark:text-[var(--oc-text-secondary)]">
        {value}
      </p>

      <p className="mt-0.5 text-[8.5px] text-[var(--oc-muted)] dark:text-[var(--oc-muted)]">
        {detail}
      </p>
    </div>
  )
}


export function CockpitDecisionPill({
  action,
}: {
  action: string
}) {
  const config =
    action === 'keep'
      ? ['Maintenir', 'text-emerald-600 bg-emerald-500/[0.07] dark:text-emerald-400']
      : action === 'reduce'
        ? ['Alléger', 'text-amber-600 bg-amber-500/[0.08] dark:text-amber-400']
        : action === 'rest'
          ? ['Récupération', 'text-sky-600 bg-sky-500/[0.08] dark:text-sky-400']
          : ['Adapter', 'text-[var(--oc-muted)] bg-[var(--oc-surface-muted)]0/[0.07]']

  return (
    <span className={`rounded-full px-2 py-0.5 text-[7.5px] font-bold uppercase tracking-[0.06em] ${config[1]}`}>
      {config[0]}
    </span>
  )
}


export function RailMetric({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone: 'good' | 'warning' | 'critical'
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[11px] text-[var(--oc-muted)] dark:text-[var(--oc-muted)]">
        {label}
      </span>

      <div className="flex items-center gap-1.5">
        <span
          className={[
            'h-1.5 w-1.5 rounded-full',
            tone === 'critical'
              ? 'bg-red-500'
              : tone === 'warning'
                ? 'bg-amber-500'
                : 'bg-emerald-500',
          ].join(' ')}
        />

        <span className="text-[11px] font-semibold text-[var(--oc-text-secondary)] dark:text-[var(--oc-muted-soft)]">
          {value}
        </span>
      </div>
    </div>
  )
}


export function TrajectoryMetric({
  value,
  label,
  align = 'left',
}: {
  value: string
  label: string
  align?: 'left' | 'right'
}) {
  return (
    <div className={align === 'right' ? 'text-right' : ''}>
      <p className="text-[22px] font-bold tracking-[-0.035em] tabular-nums text-[var(--oc-text)] dark:text-[var(--oc-text-secondary)]">
        {value}
      </p>

      <p className="mt-0.5 text-[8px] font-medium uppercase tracking-[0.07em] text-[var(--oc-muted)]">
        {label}
      </p>
    </div>
  )
}


export function CockpitTrajectory({
  actual,
  projected,
}: {
  actual: number
  projected: number
}) {
  const a = Math.max(0, Math.min(100, actual))
  const p = Math.max(0, Math.min(100, projected))

  return (
    <div className="mt-4">
      <div className="relative h-[6px] rounded-full bg-[var(--oc-surface-muted)] dark:bg-[var(--oc-surface)]/[0.055]">
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-emerald-500"
          style={{ width: `${a}%` }}
        />

        <span
          className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-[var(--oc-surface)] bg-emerald-500 shadow-sm dark:border-[var(--oc-surface)]"
          style={{ left: `${a}%` }}
        />

        <span
          className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-500 bg-[var(--oc-surface)] dark:border-slate-300 "
          style={{ left: `${p}%` }}
        />

        <span className="absolute right-0 top-1/2 h-3.5 w-[2px] -translate-y-1/2 bg-[var(--oc-border-strong)] dark:bg-[var(--oc-muted)]" />
      </div>

      <div className="relative mt-2 h-3 text-[7px] font-medium text-[var(--oc-muted-soft)] dark:text-[var(--oc-muted)]">
        <span
          className="absolute -translate-x-1/2"
          style={{ left: `${a}%` }}
        >
          maintenant
        </span>

        <span className="absolute right-0">
          cible
        </span>
      </div>
    </div>
  )
}


export function DecisionFactor({
  label,
  detail,
  level,
}: {
  label: string
  detail: string
  level: string
}) {
  const warning = level === 'warning'
  const critical = level === 'critical'

  return (
    <div className="grid grid-cols-[18px_105px_minmax(0,1fr)] items-start gap-2 border-b border-[var(--oc-border)] py-2.5 last:border-b-0 dark:border-[var(--oc-border)]">
      <div
        className={[
          'mt-[2px] flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold',
          critical
            ? 'bg-red-500/[0.08] text-red-500'
            : warning
              ? 'bg-amber-500/[0.08] text-amber-500'
              : 'bg-emerald-500/[0.08] text-emerald-600 dark:text-emerald-400',
        ].join(' ')}
      >
        {critical || warning ? '!' : '✓'}
      </div>

      <span className="text-[11px] font-semibold text-[var(--oc-text-secondary)] dark:text-[var(--oc-muted-soft)]">
        {label}
      </span>

      <span className="text-[11px] leading-5 text-[var(--oc-muted)] dark:text-[var(--oc-muted)]">
        {detail}
      </span>
    </div>
  )
}


export function CockpitDetail({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <div className="rounded-[8px] bg-[var(--oc-surface-muted)] px-3 py-2 dark:bg-[var(--oc-surface)]/[0.025]">
      <p className="text-[7.5px] font-medium uppercase tracking-[0.06em] text-[var(--oc-muted)]">
        {label}
      </p>

      <p className="mt-1 text-[10px] font-semibold tabular-nums text-[var(--oc-text-secondary)] dark:text-[var(--oc-muted-soft)]">
        {value}
      </p>
    </div>
  )
}


export function WeeklyStatusPill({
  status,
}: {
  status: string
}) {
  const config =
    status === 'aligned'
      ? {
          label:
            'Sous contrôle',

          className:
            (
              'bg-emerald-500/[0.07] '
              + 'text-emerald-700 '
              + 'dark:text-emerald-400'
            ),
        }
      : status === 'over_target'
        ? {
            label:
              'Charge élevée',

            className:
              (
                'bg-amber-500/[0.08] '
                + 'text-amber-700 '
                + 'dark:text-amber-400'
              ),
          }
        : status === 'under_target'
          ? {
              label:
                'Sous la cible',

              className:
                (
                  'bg-sky-500/[0.08] '
                  + 'text-sky-700 '
                  + 'dark:text-sky-400'
                ),
            }
          : {
              label:
                'Analyse en cours',

              className:
                (
                  'bg-[var(--oc-surface-muted)]0/[0.07] '
                  + 'text-[var(--oc-muted)] '
                  + 'dark:text-[var(--oc-muted)]'
                ),
            }

  return (
    <span
      className={[
        (
          'rounded-full '
          + 'px-2 py-1 '
          + 'text-[7.5px] '
          + 'font-bold '
          + 'uppercase '
          + 'tracking-[0.06em]'
        ),
        config.className,
      ].join(' ')}
    >
      {config.label}
    </span>
  )
}


export function PageContainer({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <main
      className="
        min-h-screen
        bg-[#f5f7f6]
        dark:bg-[#0b1014]
      "
    >
      <div
        className="
          mx-auto
          max-w-[1180px]
          px-3
          py-4
          sm:px-5
          lg:px-5
          lg:py-[18px]
        "
      >
        {children}
      </div>
    </main>
  )
}


export function SessionStatusBadge({
  status,
}: {
  status: 'planned' | 'completed' | 'skipped'
}) {
  const presentation = {
    planned: {
      label: 'À faire',
      className: (
        'border-sky-400/20 '
        + 'bg-sky-400/[0.08] '
        + 'text-sky-300'
      ),
    },
    completed: {
      label: 'Réalisé',
      className: (
        'border-emerald-400/20 '
        + 'bg-emerald-400/[0.08] '
        + 'text-emerald-300'
      ),
    },
    skipped: {
      label: 'Non réalisé',
      className: (
        'border-slate-400/20 '
        + 'bg-[var(--oc-surface-muted)] '
        + 'text-[var(--oc-muted-soft)]'
      ),
    },
  }[status]

  return (
    <span
      className={[
        (
          'inline-flex items-center '
          + 'rounded-full border '
          + 'px-2 py-0.5 '
          + 'text-[9px] font-bold '
          + 'uppercase tracking-[0.08em]'
        ),
        presentation.className,
      ].join(' ')}
    >
      {presentation.label}
    </span>
  )
}
