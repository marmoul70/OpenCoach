/** Ouvre une page de l'application depuis un widget (même mécanisme que les pages d'une course). */
export function openPath(path: string): void {
  window.history.pushState(null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}
