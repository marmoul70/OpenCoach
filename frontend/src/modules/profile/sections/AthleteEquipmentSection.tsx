import {
  Backpack,
} from 'lucide-react'

import {
  AthleteSection,
} from './shared'

import {
  BikesCard,
} from './AthleteEquipmentSection/BikesCard'

import {
  ShoesCard,
} from './AthleteEquipmentSection/ShoesCard'

import {
  WatchesCard,
} from './AthleteEquipmentSection/WatchesCard'

import {
  useEquipmentEditor,
} from './AthleteEquipmentSection/useEquipmentEditor'

import type {
  AthleteEquipmentSectionProps,
} from './AthleteEquipmentSection/types'


export function AthleteEquipmentSection({
  equipment,
  watermark,
}: AthleteEquipmentSectionProps) {
  const editor =
    useEquipmentEditor(equipment)

  const {
    editing,
    setEditing,
    saved,
    handleSave,
    handleCancel,
  } = editor


  return (
    <AthleteSection
      watermark={watermark}
      title="Chaussures, vélos et montres"
      description="Kilométrage suivi à chaque sortie"
      icon={
        <Backpack
          className="h-4 w-4"
        />
      }
      editing={editing}
      saved={saved}
      onEdit={() =>
        setEditing(true)
      }
      onCancel={handleCancel}
      onSave={handleSave}
    >
      <div
        className="
          grid
          gap-3
          lg:grid-cols-3
        "
      >
        {/* ==================================================
            CHAUSSURES
            ================================================== */}

        <ShoesCard editor={editor} />

        {/* ==================================================
            VÉLOS
            ================================================== */}

        <BikesCard editor={editor} />

        {/* ==================================================
            MONTRES
            ================================================== */}

        <WatchesCard editor={editor} />
      </div>
    </AthleteSection>
  )
}
