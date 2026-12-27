export const albumIdFromTitle = (title = '') =>
  String(title).toLowerCase().replace(/\s+/g, '-')

export const formatBytes = (bytes) => {
  const value = Number(bytes)
  if (!Number.isFinite(value) || value <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const exponent = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1)
  const rounded = value / 1024 ** exponent
  const precision = exponent === 0 ? 0 : rounded >= 10 ? 0 : 1
  return `${rounded.toFixed(precision)} ${units[exponent]}`
}

export const formatDuration = (seconds) => {
  if (!seconds || isNaN(seconds)) return '0:00'
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}
