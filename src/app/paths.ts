export const paths = {
  library: '/',
  search: '/recherche',
  calendar: '/calendrier',
  show: '/series/:showId',
  profile: '/profil',
} as const

export function showPath(showId: number): string {
  return `/series/${showId}`
}
