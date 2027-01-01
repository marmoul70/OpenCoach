import { beforeEach } from 'vitest'

import { forgetRemembered } from '../core/cache/remembered'

// Données gardées d'une page à l'autre : chaque test repart d'une mémoire vide.
beforeEach(() => forgetRemembered())
