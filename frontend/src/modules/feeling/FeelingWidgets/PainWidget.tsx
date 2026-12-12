import { useEffect, useState } from 'react'

import { Star } from 'lucide-react'

import { useToast } from '../../../components/ui/ToastProvider'
import type { PainLocation } from '../../../core/checkin'

import { FeelingCard } from './FeelingCard'
import { RatingButtons } from './RatingButtons'
import { RATING_ICON_CLASSES } from './ratingStyles'
import { getErrorMessage, painLabel } from './utils'

/** Note de bien-être ; la zone se précise dans le panneau. */
export function PainWidget({ value, locations, onSave, onOpen }: {
  value: number
  locations: PainLocation[]
  onSave: (value: number) => Promise<void>
  onOpen: () => void
}) {
  const { toast } = useToast()
  const [current, setCurrent] = useState(value)
  const [saving, setSaving] = useState(false)

  useEffect(() => { setCurrent(value) }, [value])

  async function select(next: number) {
    const previous = current
    setCurrent(next)
    setSaving(true)
    try {
      await onSave(next)
    } catch (reason) {
      setCurrent(previous)
      toast({ type: 'error', title: 'Bien-être', message: getErrorMessage(reason) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <FeelingCard icon={Star} iconClassName={RATING_ICON_CLASSES.pain} title="Bien-être" saving={saving}>
      <RatingButtons value={current} disabled={saving} variant="pain" onChange={next => void select(next)} />
      {value < 5 && (
        <button type="button" onClick={onOpen} className="mt-3 min-h-9 text-left">
          <span className="text-[14px] font-semibold text-[var(--oc-accent)]">
            {locations.length > 0 ? `Gêne : ${painLabel(locations)} · modifier` : 'Préciser où tu as mal'}
          </span>
        </button>
      )}
    </FeelingCard>
  )
}
