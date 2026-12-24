import type { Plugin } from 'vite'

// Politique de sécurité du contenu (CSP) de l'application.
// Injectée en <meta> uniquement au build : le serveur de développement
// Vite a besoin de scripts en ligne (React Refresh) qu'elle bloquerait.
// frame-ancestors n'est pas utilisable en <meta> : X-Frame-Options DENY
// (nginx) couvre l'intégration en iframe.
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  // Les attributs style posés par React passent par le CSSOM et ne sont
  // pas concernés ; 'unsafe-inline' couvre les bibliothèques qui
  // injectent des balises <style>.
  "style-src 'self' 'unsafe-inline'",
  // Avatars encodés en data: et aperçus d'images locales en blob: ;
  // fonds de carte des sorties, des courses et de la page Navigation.
  "img-src 'self' data: blob: https://tile.openstreetmap.org https://gps.tile.openstreetmap.org https://tile.opentopomap.org https://tile.openmaps.fr https://tile.waymarkedtrails.org https://data.geopf.fr",
  "font-src 'self' data:",
  // Prévisions météo et recherche de ville interrogées par le navigateur.
  "connect-src 'self' https://api.open-meteo.com https://geocoding-api.open-meteo.com",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')

export function contentSecurityPolicy(): Plugin {
  return {
    name: 'opencoach-csp',
    apply: 'build',
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          attrs: {
            'http-equiv': 'Content-Security-Policy',
            content: CONTENT_SECURITY_POLICY,
          },
          injectTo: 'head-prepend',
        },
      ]
    },
  }
}
