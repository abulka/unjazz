// Loose, client-side song title search.
// Matching is case-insensitive, ignores accents and punctuation, and lets every
// query word match anywhere inside the title (in any order).

export const normalizeSearchText = (value = '') =>
  String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const tokenize = (value) => normalizeSearchText(value).split(' ').filter(Boolean)

const matchScore = (title, queryTokens, normalizedQuery) => {
  const normalizedTitle = normalizeSearchText(title)
  if (!normalizedTitle || queryTokens.length === 0) return -1

  const titleTokens = normalizedTitle.split(' ')

  // Every query token must appear somewhere in the title
  for (const token of queryTokens) {
    if (!normalizedTitle.includes(token)) return -1
  }

  if (normalizedTitle === normalizedQuery) return 0

  // Phrase matches at the start of the title score next
  if (normalizedTitle.startsWith(normalizedQuery)) return 1

  // Matching the start of every word (e.g. "v 60" -> "Ventricular 60s")
  const everyWordStart = queryTokens.every((token) =>
    titleTokens.some((titleToken) => titleToken.startsWith(token)),
  )
  if (everyWordStart) return 2

  // Partial phrase match anywhere in the title
  if (normalizedTitle.includes(normalizedQuery)) return 3

  // Same words, different order
  const allWholeWords = queryTokens.every((token) => titleTokens.includes(token))
  if (allWholeWords) return 4

  return 5
}

export const searchTracks = (tracks = [], query = '') => {
  const normalizedQuery = normalizeSearchText(query)
  if (!normalizedQuery) return []

  const queryTokens = normalizedQuery.split(' ').filter(Boolean)

  return tracks
    .map((track) => ({
      track,
      score: matchScore(track.title || '', queryTokens, normalizedQuery),
    }))
    .filter((result) => result.score >= 0)
    .sort(
      (a, b) =>
        a.score - b.score ||
        (a.track.title || '').localeCompare(b.track.title || ''),
    )
    .map((result) => result.track)
}
