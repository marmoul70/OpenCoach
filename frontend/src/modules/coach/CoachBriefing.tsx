/** Décision du coach expliquée avec les chiffres du jour. */
export function CoachBriefing({
  lines,
}: {
  lines: string[]
}) {
  return (
    <ul
      aria-label="Briefing du coach"
      className="
        mt-2
        max-w-2xl
        space-y-1.5
        text-sm
        leading-6
        text-[var(--oc-text-secondary)]
      "
    >
      {lines.map(
        (line) => (
          <li
            key={line}
            className="flex gap-2"
          >
            <span
              aria-hidden="true"
              className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--oc-accent)]"
            />
            <span>{line}</span>
          </li>
        ),
      )}
    </ul>
  )
}
