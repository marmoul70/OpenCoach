/** Texte comparable : sans accents, sans majuscules, sans apostrophes. */
export function normalize(text: string): string {
  return text
    .toLocaleLowerCase('fr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, '')
}
