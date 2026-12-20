import { useState } from 'react'

/**
 * Champ que le navigateur et les gestionnaires de mots de passe ne doivent pas remplir
 * (code de connexion Claude, jeton, clé API) : un e-mail ou un mot de passe enregistré
 * glissé là serait envoyé à Claude et refusé.
 *
 * `autoComplete="off"` ne suffit pas (Chrome et Safari l'ignorent sur un champ secret) :
 * le champ reste en lecture seule, que personne ne remplit, jusqu'au premier toucher, clic
 * ou passage au clavier. Il se débloque avant la prise du focus, pour que le clavier de
 * l'iPhone s'ouvre bien.
 */
export function useNoAutofill(secret = false) {
  const [locked, setLocked] = useState(true)
  const unlock = () => setLocked(false)
  return {
    readOnly: locked,
    onPointerDown: unlock,
    onFocus: unlock,
    autoComplete: secret ? 'new-password' : 'off',
    autoCorrect: 'off',
    autoCapitalize: 'off',
    spellCheck: false,
    // Ni « email », ni « password », ni « code » : rien qui attire un remplissage.
    name: secret ? 'coach-ia-cle' : 'coach-ia-saisie',
    'data-1p-ignore': true,
    'data-lpignore': 'true',
    'data-bwignore': 'true',
    'data-form-type': 'other',
  } as const
}

/** Un e-mail ou un texte avec espaces n'est ni un code ni un jeton : on le dit sans l'envoyer. */
export function looksAutofilled(value: string): boolean {
  return value.includes('@') || /\s/.test(value.trim())
}
