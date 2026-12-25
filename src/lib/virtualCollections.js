import { isTestAlbum } from './testAlbums'

const hasSoundcloudLink = (track) =>
  typeof track.soundcloudUrl === 'string' && track.soundcloudUrl.startsWith('https://soundcloud.com/')

/**
 * Derived collections built from the current tracks.json. They are not stored
 * in the Unjazz manifest and never appear as real albums.
 */
export const VIRTUAL_COLLECTIONS = [
  {
    id: 'also-on-soundcloud',
    title: 'Also on SoundCloud',
    kicker: 'Unjazz + SoundCloud',
    description:
      'Tracks in the Unjazz library that are also live on SoundCloud. The badge by each track opens its SoundCloud page.',
    accent: 'soundcloud',
    match: hasSoundcloudLink,
  },
  {
    id: 'unjazz-only',
    title: 'Unjazz Only',
    kicker: 'No SoundCloud link',
    description:
      'Tracks in the Unjazz library with no live SoundCloud link recorded in the latest scan.',
    accent: 'neutral',
    match: (track) => !hasSoundcloudLink(track),
  },
]

export const getVirtualCollection = (id) => VIRTUAL_COLLECTIONS.find((collection) => collection.id === id)

export const tracksForCollection = (tracks, collection, { includeTestAlbums = false } = {}) => {
  if (!collection) return []
  return tracks.filter(
    (track) => (includeTestAlbums || !isTestAlbum(track.album)) && collection.match(track),
  )
}
