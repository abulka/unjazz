/**
 * Text-only cover for derived collections (no real album artwork). The
 * superscript "virtual" mark and dashed border keep them visually distinct
 * from real albums.
 */
const VirtualCover = ({ collection, className = '', large = false }) => {
  const isSoundcloud = collection.accent === 'soundcloud'

  return (
    <div
      className={`relative flex select-none flex-col justify-between overflow-hidden rounded-lg border-2 border-dashed p-3 sm:p-4 ${
        isSoundcloud
          ? 'border-soundcloud-orange/60 bg-gradient-to-br from-[#351b0c] via-[#1d1411] to-[#0d0d0d]'
          : 'border-gray-500/60 bg-gradient-to-br from-[#2b2b2b] via-[#1b1b1b] to-[#0d0d0d]'
      } ${className}`}
    >
      <div
        className={`pointer-events-none absolute -right-8 -top-10 h-36 w-36 rounded-full opacity-25 blur-2xl ${
          isSoundcloud ? 'bg-soundcloud-orange' : 'bg-gray-400'
        }`}
      />
      <div className="relative flex items-start justify-between gap-2">
        <span
          className={`text-[8px] font-semibold uppercase tracking-[0.2em] sm:text-[10px] ${
            isSoundcloud ? 'text-soundcloud-orange' : 'text-gray-400'
          }`}
        >
          Virtual album
        </span>
        <sup
          className={`rounded px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider sm:text-[10px] ${
            isSoundcloud ? 'bg-soundcloud-orange text-black' : 'bg-gray-300 text-black'
          }`}
        >
          virtual
        </sup>
      </div>
      <div className="relative min-w-0">
        <div
          className={`font-black leading-[1.05] tracking-tight ${
            large ? 'text-2xl sm:text-4xl' : 'text-lg sm:text-xl lg:text-2xl'
          } ${isSoundcloud ? 'text-white' : 'text-gray-100'}`}
        >
          {collection.title}
        </div>
        <div className="mt-2 text-[9px] uppercase tracking-wider text-gray-400 sm:text-[11px]">
          {collection.kicker}
        </div>
      </div>
    </div>
  )
}

export default VirtualCover
