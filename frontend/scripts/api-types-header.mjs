// Ajoute l'en-tête « fichier généré » à src/core/api/schema.ts (et oxlint l'ignore).
import fs from 'node:fs'
const file = new URL('../src/core/api/schema.ts', import.meta.url)
const body = fs.readFileSync(file, 'utf8').replace(/^\/\*\*[\s\S]*?\*\/\n+/, '')
fs.writeFileSync(file, `/**
 * FICHIER GÉNÉRÉ, NE PAS MODIFIER À LA MAIN.
 * Types de l'API tirés de frontend/openapi.json (python -m opencoach.commands.export_openapi,
 * puis npm run api:types). Utiliser via ApiResponse / ApiBody de ./types.
 */
/* eslint-disable */
${body}`)
