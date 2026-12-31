/**
 * Types des réponses et des corps de requête de l'API, tirés du schéma du serveur (./schema.ts, généré).
 * Exemple : `type Gear = ApiResponse<'/api/training-sessions/{session_id}/gear'>`.
 * Une réponse qui change côté serveur casse alors la compilation, pas la page en production.
 */

import type { paths } from './schema'

type Method = 'get' | 'post' | 'put' | 'delete'
type Json<T> = T extends { content: { 'application/json': infer Body } } ? Body : never
type Operation<P extends keyof paths, M extends Method> = NonNullable<paths[P][M]>

/** Réponse réussie (200 ou 201) d'une route. */
export type ApiResponse<P extends keyof paths, M extends Method = 'get'> =
  Operation<P, M> extends { responses: infer R }
    ? R extends { 200: infer Ok } ? Json<Ok> : R extends { 201: infer Created } ? Json<Created> : never
    : never

/** Corps JSON attendu par une route. */
export type ApiBody<P extends keyof paths, M extends Method = 'post'> =
  Operation<P, M> extends { requestBody?: infer B } ? Json<NonNullable<B>> : never

/** Type de l'écran avec ses listes de textes (« planned » | « completed »…) élargies en texte libre, comme le serveur les décrit. */
export type Widened<T> =
  T extends string ? string
    : T extends number ? number
      : T extends boolean ? boolean
        : T extends readonly (infer Item)[] ? Widened<Item>[]
          : T extends object ? { [Key in keyof T]: Widened<T[Key]> }
            : T

/**
 * Vérifie à la compilation qu'une réponse du serveur (type généré) a bien la forme du type de l'écran :
 * mêmes champs, mêmes nullables, mêmes nombres. Seules les listes de textes restent celles de l'écran.
 */
export function fromServer<Screen>(value: Widened<Screen>): Screen {
  return value as Screen
}
