/**
 * Page Matériel : chaussures, vélos et montres (sortis du profil sportif)
 * et tout le reste du matériel (bâtons, sac, frontale…).
 */

import { CardWatermark } from '../../components/ui/CardWatermark'
import { useAthleteProfile } from '../../core/profile'
import { PageHeader } from '../../design-system/components/PageHeader'
import { AthleteEquipmentSection } from '../profile/sections/AthleteEquipmentSection'
import { GearSection } from './GearSection'

export function EquipmentPage() {
  const profile = useAthleteProfile()

  return (
    <main className="oc-app-shell min-h-screen">
      <div className="mx-auto max-w-[1120px] space-y-3 px-3 py-4 sm:px-5 lg:py-5">
        <PageHeader
          eyebrow="Ton équipement"
          title="Matériel"
          description="Ce que tu possèdes : le coach te dit ce qu’il faut emporter pour chaque course."
        />
        <AthleteEquipmentSection
          equipment={profile.equipment}
          watermark={<CardWatermark variant="strata" />}
        />
        <GearSection />
      </div>
    </main>
  )
}
