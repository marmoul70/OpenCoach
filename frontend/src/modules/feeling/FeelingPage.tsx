import {
  FeelingWidgets,
} from './FeelingWidgets'

import { PageHeader } from '../../design-system/components/PageHeader'

import { ReturnToTrainingCard } from './ReturnToTraining/ReturnToTrainingCard'


const TODAY_LABEL = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })


export function FeelingPage() {
  return (
    <main
      className="
        oc-app-shell
        min-h-screen
      "
    >
      <div
        className="
          mx-auto
          max-w-[1180px]
          px-3
          py-4
          sm:px-5
          lg:py-5
        "
      >
        <PageHeader
          eyebrow={`Check-in · ${TODAY_LABEL.format(new Date())}`}
          title="Ressenti"
        />


        <ReturnToTrainingCard />

        <FeelingWidgets />
      </div>
    </main>
  )
}
