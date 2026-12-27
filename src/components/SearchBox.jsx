import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Search, X } from 'lucide-react'
import { TEST_ALBUMS_PARAM, testAlbumsEnabled } from '../lib/testAlbums'

const SearchBox = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const onSearchPage = location.pathname === '/search'
  const urlQuery = onSearchPage ? searchParams.get('q') || '' : ''
  const [value, setValue] = useState(urlQuery)
  const showTestAlbums = testAlbumsEnabled(location.search)

  useEffect(() => {
    setValue(urlQuery)
  }, [urlQuery, onSearchPage])

  const buildTarget = (query) => {
    const params = new URLSearchParams()
    if (query.trim()) params.set('q', query)
    if (showTestAlbums) params.set(TEST_ALBUMS_PARAM, 'true')
    const search = params.toString()
    return { pathname: '/search', search: search ? `?${search}` : '' }
  }

  const handleChange = (event) => {
    const next = event.target.value
    setValue(next)
    // Live results while already on the search page
    if (onSearchPage) {
      navigate(buildTarget(next), { replace: true })
    }
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    navigate(buildTarget(value), { replace: onSearchPage })
  }

  const handleClear = () => {
    setValue('')
    if (onSearchPage) {
      navigate(buildTarget(''), { replace: true })
    }
  }

  return (
    <form
      role="search"
      onSubmit={handleSubmit}
      className="order-3 w-full sm:order-2 sm:ml-auto sm:w-64 md:w-80"
    >
      <div className="relative flex items-center">
        <Search
          size={16}
          className="pointer-events-none absolute left-3 text-gray-400"
          aria-hidden="true"
        />
        <input
          type="search"
          value={value}
          onChange={handleChange}
          placeholder="Search songs..."
          aria-label="Search songs by title"
          autoComplete="off"
          spellCheck="false"
          className="w-full rounded-full border border-soundcloud-gray-medium bg-soundcloud-gray-medium/60 py-1.5 pl-9 pr-8 text-sm text-white placeholder-gray-400 outline-none transition-colors focus:border-soundcloud-orange [&::-webkit-search-cancel-button]:hidden"
        />
        {value && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
            title="Clear search"
            className="absolute right-2 rounded-full p-1 text-gray-400 transition-colors hover:text-white"
          >
            <X size={14} />
          </button>
        )}
      </div>
    </form>
  )
}

export default SearchBox
