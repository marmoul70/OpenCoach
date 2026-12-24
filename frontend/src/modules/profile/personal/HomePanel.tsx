/** Ton domicile (facultatif) : petite maison sur les cartes, départ d'un parcours en un toucher. */

import { useState } from 'react'

import { useToast } from '../../../components/ui/ToastProvider'
import { deleteHome, saveHome, type HomePlace } from '../../../core/map/homePlace'
import { PlaceSearch } from '../../navigation/PlaceSearch'
import type { Place } from '../../navigation/routeApi'
import { PanelForm } from '../PanelForm'

export function HomePanel({ home, onClose }: { home: HomePlace | null, onClose: () => void }) {
  const { toast } = useToast()
  const [place, setPlace] = useState<Place | null>(home ? { label: home.address, position: [home.latitude, home.longitude] } : null)
  return (
    <PanelForm
      eyebrow="Profil perso"
      title="Ton domicile"
      saved="Adresse enregistrée"
      hint="Facultatif. Une petite maison apparaît sur tes cartes, et tu peux partir de chez toi pour tracer ou proposer un parcours. Rien n’est envoyé ailleurs : la recherche ne transmet que le texte tapé à la Géoplateforme de l’IGN."
      onClose={onClose}
      onSave={async () => {
        if (!place) throw new Error('Choisis ton adresse dans la liste.')
        const address = place.label === 'Ma position' ? 'Position de mon téléphone' : place.label
        await saveHome({ address, latitude: place.position[0], longitude: place.position[1] })
      }}
    >
      <div>
        <p className="mb-1.5 text-[13px] font-semibold text-[var(--oc-text-secondary)]">Adresse</p>
        <PlaceSearch
          label="Ton adresse"
          value={place}
          onGo={setPlace}
          onError={message => toast({ type: 'error', title: 'Adresse introuvable', message })}
        />
        {place && (
          <p className="mt-2 text-[14px] text-[var(--oc-text)]">
            Choisie : <span className="font-semibold">{place.label}</span>
          </p>
        )}
      </div>
      {home && (
        <button
          type="button"
          onClick={() => {
            void deleteHome()
              .then(() => { toast({ type: 'success', title: 'Adresse retirée' }); onClose() })
              .catch(reason => toast({ type: 'error', title: 'Action impossible', message: reason instanceof Error ? reason.message : undefined }))
          }}
          className="oc-tap text-[14px] font-semibold text-[var(--oc-danger)]"
        >
          Retirer mon adresse
        </button>
      )}
    </PanelForm>
  )
}
