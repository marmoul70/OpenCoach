/** Thème de l'application, pour cet appareil : clair, sombre ou comme le téléphone. */

import { Moon, Smartphone, Sun, type LucideIcon } from 'lucide-react'

import { THEME_LABELS, type Theme } from './overview/summaries'

const CHOICES: { value: Theme, icon: LucideIcon, note: string }[] = [
  { value: 'light', icon: Sun, note: 'Toujours' },
  { value: 'dark', icon: Moon, note: 'Toujours' },
  { value: 'system', icon: Smartphone, note: 'Comme le téléphone' },
]

export function AppearanceSection({ theme, onThemeChange }: { theme: Theme, onThemeChange: (theme: Theme) => void }) {
  return (
    <div className="space-y-3">
      <p className="text-[14px] text-[var(--oc-muted)]">Le thème est gardé sur cet appareil. « Automatique » passe en sombre le soir si ton téléphone le fait.</p>
      <div role="radiogroup" aria-label="Thème" className="grid grid-cols-3 gap-2">
        {CHOICES.map(({ value, icon: Icon, note }) => {
          const active = theme === value
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onThemeChange(value)}
              className={`flex min-h-[108px] flex-col items-center justify-center gap-1.5 rounded-[14px] bg-[var(--oc-surface)] px-2 py-3 text-center transition ${active ? 'border-2 border-[var(--oc-accent)]' : 'border border-[var(--oc-border)] hover:border-[var(--oc-accent)]'}`}
            >
              <Icon className={`h-6 w-6 ${active ? 'text-[var(--oc-accent)]' : 'text-[var(--oc-muted)]'}`} aria-hidden="true" />
              <span className="text-[14px] font-bold text-[var(--oc-text)]">{THEME_LABELS[value]}</span>
              <span className="text-[13px] leading-tight text-[var(--oc-muted)]">{note}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
