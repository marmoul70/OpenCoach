/** Champ numérique avec son unité, pour les repères de la page Nutrition. */

export function NumberField({ label, value, onChange, unit }: {
  label: string
  value: string
  onChange: (value: string) => void
  unit?: string
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-semibold text-[var(--oc-muted)]">{label}</span>
      <span className="flex h-11 items-center rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface-muted)] focus-within:border-[var(--oc-accent)] focus-within:ring-2 focus-within:ring-[var(--oc-accent)]/20">
        <input
          type="number"
          inputMode="decimal"
          value={value}
          onChange={event => onChange(event.target.value)}
          className="min-w-0 flex-1 bg-transparent px-3 text-[16px] font-medium text-[var(--oc-text)] outline-none lg:text-[14px]"
        />
        {unit && <span className="pr-3 text-[13px] text-[var(--oc-muted)]">{unit}</span>}
      </span>
    </label>
  )
}
