const CACHE_PREFIX =
  'opencoach'

const SHELL_CACHE =
  `${CACHE_PREFIX}-shell-v4`

const RUNTIME_CACHE =
  `${CACHE_PREFIX}-runtime-v4`

/*
 * Mode hors ligne : dernière réponse connue des lectures utiles
 * (écran Coach, plan, fiches de séance, forme, courses).
 * Servie seulement si le serveur est injoignable ; effacée à
 * chaque connexion ou déconnexion (appareil partagé).
 */
const DATA_CACHE =
  `${CACHE_PREFIX}-data-v1`

const OFFLINE_API_PREFIXES = [
  '/api/auth/session',
  '/api/profile',
  '/api/coach/today',
  '/api/coach/training-block',
  '/api/coach/weekly-plan',
  '/api/coach/trajectory',
  '/api/coach/weeks/',
  '/api/coach/pending-sessions',
  '/api/coach/check-in/today',
  '/api/coach/return-to-training',
  '/api/training-sessions',
  '/api/readiness/today',
  '/api/wellness/',
  '/api/races',
  '/api/integrations/coros/fitness-status',
  '/api/training-stats',
]

const AUTH_CHANGES = [
  '/api/auth/login',
  '/api/auth/logout',
  '/api/auth/logout-all',
  '/api/auth/register',
]


const SHELL_FILES = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.png',
  '/favicon.svg',
  '/opencoach-logo.png',
  '/icons/apple-touch-icon.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-192.png',
  '/icons/icon-maskable-512.png',
  '/icons/badge-96.png',
]

/*
 * Fichiers des anciennes versions : le cache garde au plus ce nombre
 * d'entrées, les plus anciennes sont retirées (une version par mise à jour,
 * sinon le cache grossit sans fin sur le téléphone).
 */
const RUNTIME_CACHE_MAX_ENTRIES = 160


self.addEventListener(
  'install',
  (event) => {
    event.waitUntil(
      caches
        .open(
          SHELL_CACHE,
        )
        .then(
          (cache) =>
            cache.addAll(
              SHELL_FILES,
            ),
        ),
    )

    self.skipWaiting()
  },
)


self.addEventListener(
  'activate',
  (event) => {
    const validCaches =
      new Set([
        SHELL_CACHE,
        RUNTIME_CACHE,
        DATA_CACHE,
      ])

    event.waitUntil(
      caches
        .keys()
        .then(
          (cacheNames) =>
            Promise.all(
              cacheNames
                .filter(
                  (cacheName) =>
                    cacheName.startsWith(
                      `${CACHE_PREFIX}-`,
                    )
                    && !validCaches.has(
                      cacheName,
                    ),
                )
                .map(
                  (cacheName) =>
                    caches.delete(
                      cacheName,
                    ),
                ),
            ),
        )
        .then(
          () =>
            self.clients.claim(),
        ),
    )
  },
)


self.addEventListener(
  'fetch',
  (event) => {
    const request =
      event.request

    if (
      request.method
      !== 'GET'
    ) {
      // Changement de compte : plus aucune donnée hors ligne
      // de l'utilisateur précédent ne doit rester sur l'appareil.
      const path =
        new URL(request.url).pathname

      if (AUTH_CHANGES.includes(path)) {
        event.waitUntil(
          caches.delete(DATA_CACHE),
        )
      }

      return
    }


    const url =
      new URL(
        request.url,
      )


    /*
     * Ne jamais intercepter
     * une origine externe.
     */
    if (
      url.origin
      !== self.location.origin
    ) {
      return
    }


    /*
     * Les données métier OpenCoach
     * doivent toujours provenir
     * directement de FastAPI.
     */
    if (
      url.pathname.startsWith(
        '/api/',
      )
    ) {
      if (
        OFFLINE_API_PREFIXES.some(
          (prefix) =>
            url.pathname.startsWith(prefix),
        )
      ) {
        event.respondWith(
          networkFirstData(
            request,
            url,
          ),
        )
      }

      return
    }


    /*
     * Le VersionWatcher doit toujours
     * connaître la release réellement
     * publiée sur Nginx.
     */
    if (
      url.pathname
      === '/version.json'
    ) {
      return
    }


    /*
     * Navigation :
     *
     * réseau en priorité.
     * Si le serveur est inaccessible,
     * on démarre le shell PWA local.
     */
    if (
      request.mode
      === 'navigate'
    ) {
      event.respondWith(
        networkFirstNavigation(
          request,
        ),
      )

      return
    }


    /*
     * Assets statiques :
     *
     * réponse cache immédiate lorsqu'elle
     * existe, avec rafraîchissement réseau
     * en arrière-plan.
     */
    if (
      isStaticAsset(
        request,
        url,
      )
    ) {
      event.respondWith(
        staleWhileRevalidate(
          request,
        ),
      )
    }
  },
)


async function networkFirstNavigation(
  request,
) {
  try {
    const response =
      await fetch(
        request,
      )

    if (
      response.ok
    ) {
      const cache =
        await caches.open(
          SHELL_CACHE,
        )

      await cache.put(
        '/',
        response.clone(),
      )
    }

    return response
  } catch {
    const cached =
      await caches.match(
        '/',
      )

    if (
      cached
    ) {
      return cached
    }

    const fallback =
      await caches.match(
        '/index.html',
      )

    if (
      fallback
    ) {
      return fallback
    }

    throw new Error(
      'OpenCoach offline shell unavailable.',
    )
  }
}


let servingOffline = false


async function notifyClients(
  message,
) {
  const clients =
    await self.clients.matchAll({
      includeUncontrolled: true,
    })

  for (const client of clients) {
    client.postMessage(message)
  }
}


async function networkFirstData(
  request,
  url,
) {
  const cache =
    await caches.open(
      DATA_CACHE,
    )

  try {
    const response =
      await fetch(
        request,
      )

    if (servingOffline) {
      servingOffline = false
      void notifyClients({
        type: 'opencoach:online',
      })
    }

    if (response.ok) {
      const headers =
        new Headers(response.headers)

      headers.set(
        'X-OpenCoach-Cached-At',
        new Date().toISOString(),
      )

      await cache.put(
        request,
        new Response(
          await response.clone().blob(),
          {
            status: response.status,
            statusText: response.statusText,
            headers,
          },
        ),
      )
    } else if (
      response.status === 401
      && url.pathname === '/api/auth/session'
    ) {
      await caches.delete(DATA_CACHE)
    }

    return response
  } catch {
    const cached =
      await cache.match(
        request,
      )

    servingOffline = true
    void notifyClients({
      type: 'opencoach:offline',
      cachedAt:
        cached?.headers.get('X-OpenCoach-Cached-At')
        ?? null,
    })

    if (cached) {
      return cached
    }

    return new Response(
      JSON.stringify({
        detail: 'Hors ligne : donnée non enregistrée sur cet appareil.',
      }),
      {
        status: 503,
        headers: {
          'Content-Type': 'application/json',
        },
      },
    )
  }
}


async function staleWhileRevalidate(
  request,
) {
  const cache =
    await caches.open(
      RUNTIME_CACHE,
    )

  const cached =
    await cache.match(
      request,
    )


  const networkPromise =
    fetch(
      request,
    )
      .then(
        async (
          response,
        ) => {
          // Fichier d'une ancienne version : le serveur répond
          // la page d'accueil, à ne pas garder à sa place.
          const isPage =
            response.headers
              .get('Content-Type')
              ?.includes('text/html')

          if (
            response.ok
            && !isPage
          ) {
            await cache.put(
              request,
              response.clone(),
            )
            await trimCache(
              cache,
              RUNTIME_CACHE_MAX_ENTRIES,
            )
          }

          return response
        },
      )
      .catch(
        () => null,
      )


  if (
    cached
  ) {
    void networkPromise

    return cached
  }


  const networkResponse =
    await networkPromise

  if (
    networkResponse
  ) {
    return networkResponse
  }


  return new Response(
    '',
    {
      status: 503,
      statusText:
        'Service unavailable',
    },
  )
}


async function trimCache(
  cache,
  maxEntries,
) {
  // Les clés sont rendues dans l'ordre d'ajout : les premières sont les plus anciennes.
  const keys =
    await cache.keys()
  for (
    const request
    of keys.slice(0, Math.max(0, keys.length - maxEntries))
  ) {
    await cache.delete(request)
  }
}


function isStaticAsset(
  request,
  url,
) {
  const destinations =
    new Set([
      'script',
      'style',
      'image',
      'font',
    ])


  if (
    destinations.has(
      request.destination,
    )
  ) {
    return true
  }


  return (
    url.pathname
      .startsWith(
        '/assets/',
      )
    || url.pathname
      .startsWith(
        '/icons/',
      )
  )
}


/* ==========================================================
   OpenCoach Web Push
   ========================================================== */

self.addEventListener(
  'push',
  (event) => {
    event.waitUntil(
      handleOpenCoachPush(
        event,
      ),
    )
  },
)


async function handleOpenCoachPush(
  event,
) {
  let payload = {
    title: 'OpenCoach',
    body: 'Nouvelle information disponible.',
    url: '/',
    badge: 1,
  }

  if (event.data) {
    try {
      payload = {
        ...payload,
        ...event.data.json(),
      }
    } catch {
      payload.body =
        event.data.text()
    }
  }

  const badgeCount =
    Math.max(
      1,
      Number(
        payload.badge,
      ) || 1,
    )

  /*
   * Le badge est appliqué directement
   * depuis le Service Worker.
   *
   * Cette méthode est validée sur
   * l'installation iOS OpenCoach.
   */
  if (
    'setAppBadge'
    in self.navigator
  ) {
    try {
      await self.navigator
        .setAppBadge(
          badgeCount,
        )
    } catch {
      /*
       * Une erreur de badge ne doit jamais
       * empêcher l'affichage du Push.
       */
    }
  }

  await self.registration
    .showNotification(
      payload.title,
      {
        body:
          payload.body,
        icon:
          '/icons/icon-192.png',
        // Petite icône de la barre d'état Android (silhouette blanche).
        badge:
          '/icons/badge-96.png',
        lang: 'fr',
        // Même type de message du jour : le nouveau remplace l'ancien.
        ...(payload.tag
          ? { tag: payload.tag, renotify: true }
          : {}),
        data: {
          url:
            payload.url
            || '/',
        },
      },
    )

  // La page ouverte relit tout de suite ses bulles (avatar, Administration).
  await notifyClients({
    type: 'opencoach:push',
  })
}


self.addEventListener(
  'notificationclick',
  (event) => {
    event.notification.close()

    const targetUrl =
      event.notification
        .data?.url
      || '/'

    event.waitUntil(
      self.clients
        .matchAll({
          type: 'window',
          includeUncontrolled: true,
        })
        .then(
          async (clients) => {
            for (
              const client
              of clients
            ) {
              if (
                'focus'
                in client
              ) {
                await client.focus()

                if (
                  'navigate'
                  in client
                ) {
                  await client.navigate(
                    targetUrl,
                  )
                }

                return
              }
            }

            if (
              self.clients.openWindow
            ) {
              await self.clients
                .openWindow(
                  targetUrl,
                )
            }
          },
        ),
    )
  },
)


/*
 * Le navigateur renouvelle parfois l'abonnement Web Push (clés expirées,
 * changement de service). Sans ce réabonnement, les notifications
 * s'arrêteraient sans prévenir jusqu'à la prochaine activation à la main.
 */
self.addEventListener(
  'pushsubscriptionchange',
  (event) => {
    event.waitUntil(
      renewPushSubscription(
        event.oldSubscription,
        event.newSubscription,
      ),
    )
  },
)


function base64UrlToBytes(value) {
  const padded =
    (value + '='.repeat((4 - (value.length % 4)) % 4))
      .replace(/-/g, '+')
      .replace(/_/g, '/')
  return Uint8Array.from(
    atob(padded),
    (char) => char.charCodeAt(0),
  )
}


async function renewPushSubscription(
  oldSubscription,
  newSubscription,
) {
  try {
    let subscription =
      newSubscription
    if (!subscription) {
      const keyResponse =
        await fetch('/api/push/public-key', { credentials: 'include' })
      if (!keyResponse.ok) {
        return
      }
      const { public_key: publicKey } =
        await keyResponse.json()
      if (!publicKey) {
        return
      }
      subscription =
        await self.registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: base64UrlToBytes(publicKey),
        })
    }
    const json =
      subscription.toJSON()
    await fetch('/api/push/subscriptions', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        endpoint: json.endpoint,
        keys: json.keys,
      }),
    })
    if (
      oldSubscription
      && oldSubscription.endpoint !== json.endpoint
    ) {
      await fetch('/api/push/subscriptions', {
        method: 'DELETE',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: oldSubscription.endpoint }),
      })
    }
  } catch {
    // Hors ligne ou session expirée : l'activation à la main reste possible.
  }
}
