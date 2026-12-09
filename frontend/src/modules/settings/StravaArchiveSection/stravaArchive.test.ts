import { describe, expect, it } from 'vitest'

import { activityMetadata, archiveActivities, parseCsv } from './stravaArchive'

describe('archive Strava', () => {
  it('lit un CSV avec guillemets et retours à la ligne', () => {
    expect(parseCsv('a,b\n"x, y","ligne\nsuite"\n')).toEqual([['a', 'b'], ['x, y', 'ligne\nsuite']])
  })

  it('reprend nom et type depuis activities.csv (français)', () => {
    const csv = "ID de l'activité,Nom de l'activité,Type d'activité,Nom du fichier\n1,Trail du lac,Trail,activities/1.gpx.gz\n"
    expect(activityMetadata(csv).get('1.gpx.gz')).toEqual({ name: 'Trail du lac', sport: 'Trail' })
  })

  it('ne garde que les fichiers de sortie', () => {
    const entry = (name: string) => ({ name, method: 0, compressedSize: 1, size: 1, localHeaderOffset: 0 })
    const csv = 'Activity ID,Activity Name,Activity Type,Filename\n2,Footing,Run,activities/2.fit.gz\n'
    const found = archiveActivities(
      new Blob([]),
      [entry('activities/2.fit.gz'), entry('activities/3.tcx'), entry('media/photo.jpg'), entry('profile.csv')],
      csv,
    )
    expect(found.map(activity => [activity.fileName, activity.name, activity.sport])).toEqual([
      ['2.fit.gz', 'Footing', 'Run'],
      ['3.tcx', undefined, undefined],
    ])
  })
})
