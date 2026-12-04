import { useState, useEffect, useRef, useCallback, useMemo, lazy, Suspense } from 'react'
import Navbar from './components/Navbar'
import HeroSpotlight from './components/HeroSpotlight'
import MovieCollection from './components/MovieCollection'
import Footer from './components/Footer'
import LoadingSkeleton from './components/LoadingSkeleton'
import ErrorState from './components/ErrorState'
import MovieCard from './MovieCard'
import PersonCard from './components/PersonCard'
import ReturnToSpotlightButton from './components/ReturnToSpotlightButton'
import ErrorBoundary from './components/ErrorBoundary'
import { tmdbService } from './services/tmdb'
import { TMDB_GENRES, TMDB_TV_GENRES } from './utils/genres'
import { getTodayIST } from './utils/date'
import './App.css'

// Route-level code splitting for secondary features & modals
const CatalogueSelectionScreen = lazy(() => import('./components/CatalogueSelectionScreen'))
const CategoryView = lazy(() => import('./components/CategoryView'))
const GenreDiscoveryView = lazy(() => import('./components/GenreDiscoveryView'))
const SurpriseMeView = lazy(() => import('./components/SurpriseMeView'))
const AdvancedSearchView = lazy(() => import('./components/AdvancedSearchView'))
const DoubleFeatureView = lazy(() => import('./components/DoubleFeatureView'))
const CinemaPassportView = lazy(() => import('./components/CinemaPassportView'))
const MovieFaceOffView = lazy(() => import('./components/MovieFaceOffView'))
const ReleaseRadarView = lazy(() => import('./components/ReleaseRadarView'))
const MovieConnectionsView = lazy(() => import('./components/MovieConnectionsView'))
const PeopleDiscoveryView = lazy(() => import('./components/PeopleDiscoveryView'))
const PersonProfileView = lazy(() => import('./components/PersonProfileView'))
const TrailerModal = lazy(() => import('./components/TrailerModal'))
const MovieDetailsModal = lazy(() => import('./components/MovieDetailsModal'))
const SeriesDetailsModal = lazy(() => import('./components/SeriesDetailsModal'))
function cleanDisplayQuery(query) {
  if (!query) return ''
  let decoded = query
  try {
    decoded = decodeURIComponent(query)
  } catch {
    // keep raw if decode fails
  }
  return decoded.replace(/^[:;\s"“”]+|[:;\s"“”]+$/g, '').trim()
}

export default function App() {
  // Catalogue Mode: 'movies' | 'series' | null (null shows cinematic selection screen)
  const [catalogue, setCatalogue] = useState(() => {
    try {
      const saved = sessionStorage.getItem('afterframe_catalogue')
      if (saved) return saved
      const hash = window.location.hash || ''
      const path = window.location.pathname || ''
      if (hash.startsWith('#/series') || hash.startsWith('#series') || path.startsWith('/series')) {
        return 'series'
      }
      // Any other non-home deep link (category, genres, passport, etc.) bypasses selection screen
      if (hash && hash !== '#/' && hash !== '' && hash !== '#home') {
        return 'movies'
      }
      return null
    } catch {
      return null
    }
  })

  // Movie Collection Data States for Movies Homepage (Frame-0 Hydrated if Cached)
  const [collections, setCollections] = useState(() => {
    const trending = tmdbService.getCachedData?.('/trending/movie/week', { page: 1 })
    const latest = tmdbService.getCachedLatestReleases?.(1)
    const nowPlaying = tmdbService.getCachedData?.('/movie/now_playing', { page: 1 })
    const upcoming = tmdbService.getCachedUpcoming?.(1) || tmdbService.getCachedData?.('/movie/upcoming', { page: 1 })
    const popular = tmdbService.getCachedData?.('/movie/popular', { page: 1 })
    const topRated = tmdbService.getCachedData?.('/movie/top_rated', { page: 1 })

    const today = getTodayIST()
    return {
      trending: { data: trending?.results || [], loading: !trending, error: null },
      latest: { data: latest?.results || [], loading: !latest, error: null },
      nowPlaying: { data: nowPlaying?.results || [], loading: !nowPlaying, error: null },
      upcoming: {
        data: (upcoming?.results || []).filter((m) => m && m.release_date && m.release_date >= today),
        loading: !upcoming,
        error: null,
      },
      popular: { data: popular?.results || [], loading: !popular, error: null },
      topRated: { data: topRated?.results || [], loading: !topRated, error: null },
    }
  })

  // TV Collection Data States for Series Homepage (Frame-0 Hydrated if Cached)
  const [tvCollections, setTvCollections] = useState(() => {
    const trending = tmdbService.getCachedData?.('/trending/tv/week', { page: 1 })
    const popular = tmdbService.getCachedData?.('/tv/popular', { page: 1 })
    const airingToday = tmdbService.getCachedAiringTodayTV?.(1)
    const onTheAir = tmdbService.getCachedOnTheAirTV?.(1)
    const topRated = tmdbService.getCachedData?.('/tv/top_rated', { page: 1 })

    const pastObj = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
    pastObj.setUTCFullYear(pastObj.getUTCFullYear() - 2)
    const minDate = pastObj.toISOString().slice(0, 10)

    return {
      trending: { data: trending?.results || [], loading: !trending, error: null },
      popular: { data: popular?.results || [], loading: !popular, error: null },
      airingToday: {
        data: (airingToday?.results || []).filter((s) => s && s.first_air_date && s.first_air_date >= minDate),
        loading: !airingToday || !airingToday.results?.length,
        error: null,
      },
      onTheAir: {
        data: (onTheAir?.results || []).filter((s) => s && s.first_air_date && s.first_air_date >= minDate),
        loading: !onTheAir || !onTheAir.results?.length,
        error: null,
      },
      topRated: { data: topRated?.results || [], loading: !topRated, error: null },
    }
  })

  // View Routing State: { type: 'home' } | { type: 'category', categoryId, page } | { type: 'genres', genreId, sort, page } | { type: 'explore' } | { type: 'watchlist' }
  const [currentView, setCurrentView] = useState({ type: 'home' })
  const currentViewRef = useRef(currentView)
  const moviesFetchedRef = useRef(
    !collections.trending.loading &&
      !collections.latest.loading &&
      !collections.nowPlaying.loading &&
      !collections.upcoming.loading &&
      !collections.popular.loading &&
      !collections.topRated.loading
  )
  const tvFetchedRef = useRef(
    !tvCollections.trending.loading &&
      !tvCollections.popular.loading &&
      !tvCollections.airingToday.loading &&
      !tvCollections.onTheAir.loading &&
      !tvCollections.topRated.loading
  )
  useEffect(() => {
    currentViewRef.current = currentView
  }, [currentView])

  // Contextual Navigation Stack for preserving multi-step exploration journeys across the app
  const [navContextStack, setNavContextStack] = useState(() => {
    try {
      const saved = sessionStorage.getItem('afterframe_nav_stack')
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })
  const navContextStackRef = useRef(navContextStack)
  useEffect(() => {
    navContextStackRef.current = navContextStack
    try {
      sessionStorage.setItem('afterframe_nav_stack', JSON.stringify(navContextStack))
    } catch {}
  }, [navContextStack])

  // People Discovery Preserved Filter, Search & Pagination State
  const [activePersonName, setActivePersonName] = useState('')
  const [peopleDiscoveryState, setPeopleDiscoveryState] = useState(() => {
    try {
      const saved = sessionStorage.getItem('afterframe_people_state')
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })
  const handlePeopleStateChange = useCallback((newState) => {
    setPeopleDiscoveryState(newState)
    try {
      sessionStorage.setItem('afterframe_people_state', JSON.stringify(newState))
    } catch {}
  }, [])

  // Search States
  const [searchQuery, setSearchQuery] = useState('')
  const [submittedQuery, setSubmittedQuery] = useState('')
  const [searchResults, setSearchResults] = useState(null) // null when not actively searching, or { movies: [], tv: [], people: [] }
  const [searchScope, setSearchScope] = useState('all') // 'all' | 'people' | 'movies' | 'series'
  const [searchStatus, setSearchStatus] = useState('idle') // 'idle' | 'loading' | 'success' | 'empty' | 'error'
  const [searchError, setSearchError] = useState(null)

  // Modals & Watchlist States
  const [detailsMovie, setDetailsMovie] = useState(null)
  const [detailsSeries, setDetailsSeries] = useState(null)
  const [trailerMovie, setTrailerMovie] = useState(null)
  const [watchlistTab, setWatchlistTab] = useState('all') // 'all' | 'movies' | 'series'
  const [watchlist, setWatchlist] = useState(() => {
    try {
      const saved = localStorage.getItem('afterframe_watchlist')
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })

  const searchInputRef = useRef(null)
  const searchRequestIdRef = useRef(0)
  const searchAbortControllerRef = useRef(null)
  const searchDebounceTimerRef = useRef(null)

  // Persist Catalogue Selection to sessionStorage
  const handleSelectCatalogue = useCallback((cat) => {
    try {
      sessionStorage.setItem('afterframe_catalogue', cat)
    } catch (e) {
      console.warn('Could not persist catalogue to sessionStorage', e)
    }
    setCatalogue(cat)
  }, [])

  // Change Experience handler: clears session catalogue and returns to selection screen
  const handleChangeExperience = useCallback(() => {
    try {
      sessionStorage.removeItem('afterframe_catalogue')
    } catch (e) {
      console.warn('Could not clear catalogue from sessionStorage', e)
    }
    setCatalogue(null)
    setCurrentView({ type: 'home' })
    window.location.hash = '#/'
  }, [])

  // Persist Watchlist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('afterframe_watchlist', JSON.stringify(watchlist))
    } catch (e) {
      console.warn('Could not persist watchlist to localStorage', e)
    }
  }, [watchlist])

  // Content-Type Aware Watchlist Toggle Handler (Supports both Movies & TV Series)
  const handleToggleWatchlist = useCallback((item) => {
    if (!item) return
    const itemId = item.id || item.imdbID
    const itemType = item.media_type || (item.name && !item.title ? 'tv' : (catalogue === 'series' ? 'tv' : 'movie'))
    setWatchlist((prev) => {
      const exists = prev.some((m) => {
        const id = m.id || m.imdbID
        const type = m.media_type || (m.name && !m.title ? 'tv' : 'movie')
        return id === itemId && type === itemType
      })
      if (exists) {
        return prev.filter((m) => {
          const id = m.id || m.imdbID
          const type = m.media_type || (m.name && !m.title ? 'tv' : 'movie')
          return !(id === itemId && type === itemType)
        })
      } else {
        return [{ ...item, media_type: itemType }, ...prev]
      }
    })
  }, [catalogue])

  const isItemWatchlisted = useCallback((item) => {
    if (!item) return false
    const itemId = item.id || item.imdbID
    const itemType = item.media_type || (item.name && !item.title ? 'tv' : (catalogue === 'series' ? 'tv' : 'movie'))
    return watchlist.some((m) => {
      const id = m.id || m.imdbID
      const type = m.media_type || (m.name && !m.title ? 'tv' : 'movie')
      return id === itemId && type === itemType
    })
  }, [watchlist, catalogue])

  // Unified Details Modal Opener (Routes TV series vs Movie accurately)
  const handleOpenDetails = useCallback((item) => {
    if (!item) return
    const isTv =
      item.media_type === 'tv' ||
      (!item.title && !!item.name) ||
      (catalogue === 'series' && item.media_type !== 'movie')
    if (isTv) {
      setDetailsSeries(item)
    } else {
      setDetailsMovie(item)
    }
  }, [catalogue])

  // Dynamic route-aware browser document title with AfterFrame branding
  useEffect(() => {
    // 1. If no catalogue is selected, we are on the Landing / Chooser Screen
    if (!catalogue) {
      document.title = 'AfterFrame | Home'
      return
    }

    // 2. Movie or TV Details Modal open (takes precedence while open)
    if (detailsMovie && detailsMovie.title) {
      document.title = `AfterFrame | ${detailsMovie.title}`
      return
    }
    if (detailsSeries && (detailsSeries.name || detailsSeries.title)) {
      document.title = `AfterFrame | ${detailsSeries.name || detailsSeries.title}`
      return
    }

    // 3. Category Views
    if (currentView.type === 'category') {
      const catId = currentView.categoryId || 'trending'
      if (catalogue === 'series') {
        const tvCategoryTitles = {
          trending: 'Trending Series',
          popular: 'Popular Series',
          'airing-today': 'Airing Today',
          airing_today: 'Airing Today',
          'on-the-air': 'Currently Airing',
          on_the_air: 'Currently Airing',
          'top-rated': 'Top Rated Series',
          top_rated: 'Top Rated Series',
        }
        document.title = `AfterFrame | ${tvCategoryTitles[catId] || 'Series'}`
      } else {
        const movieCategoryTitles = {
          trending: 'Trending Movies',
          latest: 'Latest Releases',
          'latest-releases': 'Latest Releases',
          'now-playing': 'Now Playing',
          now_playing: 'Now Playing',
          upcoming: 'Upcoming Movies',
          popular: 'Popular Movies',
          'top-rated': 'Top Rated Movies',
          top_rated: 'Top Rated Movies',
        }
        document.title = `AfterFrame | ${movieCategoryTitles[catId] || 'Movies'}`
      }
      return
    }

    // 4. Genre Views
    if (currentView.type === 'genres') {
      if (currentView.genreId) {
        const genreMap =
          catalogue === 'series'
            ? { ...TMDB_GENRES, ...TMDB_TV_GENRES }
            : { ...TMDB_TV_GENRES, ...TMDB_GENRES }
        const genreName = genreMap[currentView.genreId]
        if (genreName) {
          document.title = `AfterFrame | ${genreName}`
          return
        }
      }
      document.title = catalogue === 'series' ? 'AfterFrame | TV Genres' : 'AfterFrame | Genres'
      return
    }

    // 5. People Discovery & Person Profile
    if (currentView.type === 'person-profile') {
      document.title = activePersonName ? `AfterFrame | ${activePersonName}` : 'AfterFrame | People Discovery'
      return
    }
    if (currentView.type === 'people-discovery' || currentView.type === 'people') {
      document.title = 'AfterFrame | People Discovery'
      return
    }

    // 6. View Mapping for Series Experience
    if (catalogue === 'series') {
      const seriesTitleMap = {
        home: 'AfterFrame | Series',
        'surprise-me': 'AfterFrame | TV Discovery',
        explore: 'AfterFrame | TV Discovery',
        watchlist: 'AfterFrame | Watchlist',
        'double-take': 'AfterFrame | Series Double Take',
        'double-bill': 'AfterFrame | Series Double Take',
        'double-feature': 'AfterFrame | Series Double Take',
        passport: 'AfterFrame | Television Passport',
        'cinema-passport': 'AfterFrame | Television Passport',
        'face-off': 'AfterFrame | Series Face-Off',
        'movie-face-off': 'AfterFrame | Series Face-Off',
        'release-radar': 'AfterFrame | TV Premieres & Airing',
        radar: 'AfterFrame | TV Premieres & Airing',
        connections: 'AfterFrame | Movie Connections',
        'movie-connections': 'AfterFrame | Movie Connections',
        'advanced-search': 'AfterFrame | Series Search',
      }
      document.title = seriesTitleMap[currentView.type] || 'AfterFrame | Series'
      return
    }

    // 7. View Mapping for Movies Experience
    const movieTitleMap = {
      home: 'AfterFrame | Movies',
      'surprise-me': 'AfterFrame | Surprise Me',
      explore: 'AfterFrame | Surprise Me',
      watchlist: 'AfterFrame | Watchlist',
      'double-take': 'AfterFrame | Double Take',
      'double-bill': 'AfterFrame | Double Take',
      'double-feature': 'AfterFrame | Double Take',
      passport: 'AfterFrame | Cinema Passport',
      'cinema-passport': 'AfterFrame | Cinema Passport',
      'face-off': 'AfterFrame | Movie Face-Off',
      'movie-face-off': 'AfterFrame | Movie Face-Off',
      'release-radar': 'AfterFrame | Release Radar',
      radar: 'AfterFrame | Release Radar',
      connections: 'AfterFrame | Movie Connections',
      'movie-connections': 'AfterFrame | Movie Connections',
      'advanced-search': 'AfterFrame | Advanced Search',
    }

    document.title = movieTitleMap[currentView.type] || 'AfterFrame | Movies'
  }, [
    catalogue,
    currentView.type,
    currentView.categoryId,
    currentView.genreId,
    detailsMovie,
    detailsSeries,
    activePersonName,
  ])

  // Sync state with URL hash for back/forward navigation and bookmarkability
  useEffect(() => {
    const handleHash = () => {
      const hash = window.location.hash || ''

      if (hash && hash !== '#/' && hash !== '' && hash !== '#home') {
        setCatalogue((prev) => {
          if (!prev) {
            const initial = hash.startsWith('#/series') || hash.startsWith('#series') ? 'series' : 'movies'
            try {
              sessionStorage.setItem('afterframe_catalogue', initial)
            } catch {}
            return initial
          }
          return prev
        })
      }

      // Contextual restoration on browser back from person profile
      if (
        !hash.startsWith('#/person/') &&
        currentViewRef.current?.type === 'person-profile' &&
        navContextStackRef.current.length > 0
      ) {
        const newStack = [...navContextStackRef.current]
        const lastEntry = newStack.pop()
        navContextStackRef.current = newStack
        setNavContextStack(newStack)
        if (lastEntry) {
          if (lastEntry.peopleState) setPeopleDiscoveryState(lastEntry.peopleState)
          if (lastEntry.search) {
            setSearchQuery(lastEntry.search.searchQuery)
            setSubmittedQuery(lastEntry.search.submittedQuery)
            setSearchResults(lastEntry.search.searchResults)
            setSearchStatus(lastEntry.search.searchStatus)
            setSearchError(lastEntry.search.searchError)
            setSearchScope(lastEntry.search.searchScope)
          }
          if (lastEntry.modal) {
            if (lastEntry.modal.mediaType === 'tv') setDetailsSeries(lastEntry.modal.item)
            else setDetailsMovie(lastEntry.modal.item)
          }
          if (typeof lastEntry.scrollY === 'number') {
            setTimeout(() => {
              window.scrollTo({ top: lastEntry.scrollY, behavior: 'auto' })
            }, 50)
          }
        }
      }

      // Deep links for dedicated Series title details
      if (hash.startsWith('#/series/title/') || hash.startsWith('#/series/')) {
        const parts = hash.split('/')
        const rawId = parts[parts.length - 1]
        const tvId = parseInt(rawId, 10)
        if (tvId && !isNaN(tvId)) {
          setCatalogue('series')
          try {
            sessionStorage.setItem('afterframe_catalogue', 'series')
          } catch {}
          tmdbService.getTVDetails(tvId).then((tv) => {
            if (tv) setDetailsSeries(tv)
          }).catch(() => {})
        }
      } else if (hash.startsWith('#/movie/title/') || hash.startsWith('#/movie/')) {
        const parts = hash.split('/')
        const rawId = parts[parts.length - 1]
        const movieId = parseInt(rawId, 10)
        if (movieId && !isNaN(movieId)) {
          setCatalogue('movies')
          try {
            sessionStorage.setItem('afterframe_catalogue', 'movies')
          } catch {}
          tmdbService.getMovieDetails(movieId).then((m) => {
            if (m) setDetailsMovie(m)
          }).catch(() => {})
        }
      }

      if (hash.startsWith('#/category/')) {
        const parts = hash.replace('#/category/', '').split('?')
        const categoryId = parts[0]
        const params = new URLSearchParams(parts[1] || '')
        const page = parseInt(params.get('page') || '1', 10)
        const validPage = isNaN(page) ? 1 : page
        setCurrentView((prev) => {
          if (prev.type === 'category' && prev.categoryId === categoryId && prev.page === validPage) {
            return prev
          }
          return { type: 'category', categoryId, page: validPage }
        })
      } else if (hash.startsWith('#/genres')) {
        const parts = hash.split('?')
        const params = new URLSearchParams(parts[1] || '')
        const rawGenreId = params.get('id')
        const genreId = rawGenreId ? parseInt(rawGenreId, 10) : null
        const sort = params.get('sort') || 'popularity.desc'
        const page = parseInt(params.get('page') || '1', 10)
        const validGenreId = genreId && !isNaN(genreId) ? genreId : null
        const validPage = isNaN(page) ? 1 : page
        setCurrentView((prev) => {
          if (
            prev.type === 'genres' &&
            prev.genreId === validGenreId &&
            prev.sort === sort &&
            prev.page === validPage
          ) {
            return prev
          }
          return { type: 'genres', genreId: validGenreId, sort, page: validPage }
        })
      } else if (hash.startsWith('#/surprise-me')) {
        const parts = hash.split('?')
        const params = new URLSearchParams(parts[1] || '')
        const rawGenreId = params.get('id')
        const genreId = rawGenreId ? parseInt(rawGenreId, 10) : null
        const validGenreId = genreId && !isNaN(genreId) ? genreId : null
        setCurrentView((prev) => {
          if (prev.type === 'surprise-me' && prev.genreId === validGenreId) {
            return prev
          }
          return { type: 'surprise-me', genreId: validGenreId }
        })
      } else if (hash.startsWith('#/search/advanced') || hash.startsWith('#/advanced-search')) {
        const parts = hash.split('?')
        const params = new URLSearchParams(parts[1] || '')
        const scope = params.get('scope') || ''
        const q = params.get('q') || ''
        const genre = params.get('genre') || ''
        const year = params.get('year') || ''
        const language = params.get('language') || ''
        const country = params.get('country') || ''
        const minRating = params.get('minRating') || ''
        const sort = params.get('sort') || 'popularity.desc'
        const page = parseInt(params.get('page') || '1', 10)
        const validPage = isNaN(page) ? 1 : page

        const passport = params.get('passport') || ''
        const passportSub = params.get('passportSub') || ''
        const passportFlag = params.get('passportFlag') || ''
        const passportTab = params.get('passportTab') || ''
        const passportScope = params.get('passportScope') || ''
        const passportId = params.get('passportId') || ''
        const passportContext = passport
          ? {
              category: passport,
              subtitle: passportSub,
              flag: passportFlag,
              originTab: passportTab || undefined,
              originScope: passportScope || undefined,
              originId: passportId || undefined,
            }
          : null

        setCurrentView((prev) => {
          if (
            prev.type === 'advanced-search' &&
            prev.filters?.scope === scope &&
            prev.filters?.q === q &&
            prev.filters?.genre === genre &&
            prev.filters?.year === year &&
            prev.filters?.language === language &&
            prev.filters?.country === country &&
            prev.filters?.minRating === minRating &&
            prev.filters?.sort === sort &&
            prev.filters?.page === validPage &&
            prev.passportContext?.category === passport &&
            prev.passportContext?.originTab === (passportTab || undefined)
          ) {
            return prev
          }
          return {
            type: 'advanced-search',
            filters: { scope, q, genre, year, language, country, minRating, sort, page: validPage },
            passportContext,
          }
        })
      } else if (hash.startsWith('#/release-radar') || hash.startsWith('#/radar')) {
        setCurrentView((prev) => (prev.type === 'release-radar' ? prev : { type: 'release-radar' }))
      } else if (hash.startsWith('#/face-off') || hash.startsWith('#/movie-face-off')) {
        setCurrentView((prev) => (prev.type === 'face-off' ? prev : { type: 'face-off' }))
      } else if (hash.startsWith('#/double-take') || hash.startsWith('#/double-bill') || hash.startsWith('#/double-feature')) {
        setCurrentView((prev) => (prev.type === 'double-take' ? prev : { type: 'double-take' }))
      } else if (hash.startsWith('#/passport') || hash.startsWith('#/cinema-passport')) {
        const parts = hash.split('?')
        const params = new URLSearchParams(parts[1] || '')
        const initialTab = params.get('tab') || undefined
        const initialScope = params.get('scope') || undefined
        const initialOriginId = params.get('id') || undefined
        setCurrentView((prev) =>
          prev.type === 'passport' &&
          prev.initialTab === initialTab &&
          prev.initialScope === initialScope &&
          prev.initialOriginId === initialOriginId
            ? prev
            : { type: 'passport', initialTab, initialScope, initialOriginId }
        )
      } else if (hash.startsWith('#/connections') || hash.startsWith('#/movie-connections')) {
        const parts = hash.split('?')
        const params = new URLSearchParams(parts[1] || '')
        const rawMovieId = params.get('id')
        const initialMovieId = rawMovieId ? parseInt(rawMovieId, 10) : null
        setCurrentView((prev) =>
          prev.type === 'connections' && prev.initialMovieId === initialMovieId
            ? prev
            : { type: 'connections', initialMovieId }
        )
      } else if (hash.startsWith('#/person/') || hash.startsWith('#/people/')) {
        const parts = hash.split('/')
        const rawId = parts[parts.length - 1]?.split('?')[0]
        const personId = parseInt(rawId, 10)
        const queryParams = new URLSearchParams(hash.includes('?') ? hash.split('?')[1] : '')
        const mediaFilter = queryParams.get('media') || 'all'
        if (personId && !isNaN(personId)) {
          setCurrentView((prev) =>
            prev.type === 'person-profile' && prev.personId === personId && prev.initialMediaFilter === mediaFilter
              ? prev
              : { type: 'person-profile', personId, initialMediaFilter: mediaFilter }
          )
        } else {
          setCurrentView((prev) => (prev.type === 'people-discovery' ? prev : { type: 'people-discovery' }))
        }
      } else if (hash.startsWith('#/people') || hash.startsWith('#/talent')) {
        setCurrentView((prev) => (prev.type === 'people-discovery' ? prev : { type: 'people-discovery' }))
      } else if (hash === '#/explore') {
        setCurrentView((prev) => (prev.type === 'surprise-me' ? prev : { type: 'surprise-me' }))
      } else if (hash === '#/watchlist') {
        setCurrentView((prev) => (prev.type === 'watchlist' ? prev : { type: 'watchlist' }))
      } else if (hash === '#/' || hash === '' || hash === '#home' || hash === '#/series' || hash === '#series') {
        if (hash === '#/series' || hash === '#series') {
          setCatalogue('series')
          try {
            sessionStorage.setItem('afterframe_catalogue', 'series')
          } catch {}
        }
        setCurrentView((prev) => (prev.type === 'home' ? prev : { type: 'home' }))
      }
    }

    handleHash()
    window.addEventListener('hashchange', handleHash)
    return () => window.removeEventListener('hashchange', handleHash)
  }, [])

  // Independent TMDB Movie Collection Fetchers (Progressive Resolution)
  const loadCollections = useCallback(() => {
    const requests = [
      { key: 'trending', promise: tmdbService.getTrending('week') },
      { key: 'nowPlaying', promise: tmdbService.getNowPlaying() },
      { key: 'popular', promise: tmdbService.getPopular() },
      { key: 'topRated', promise: tmdbService.getTopRated() },
      { key: 'upcoming', promise: tmdbService.getUpcoming() },
      { key: 'latest', promise: tmdbService.getLatestReleases() },
    ]

    requests.forEach(({ key, promise }) => {
      promise
        .then((res) => {
          let list = res?.results || res?.data?.results || []
          if (key === 'upcoming') {
            const today = getTodayIST()
            list = list.filter((m) => m && m.release_date && m.release_date >= today)
          }
          setCollections((prev) => ({
            ...prev,
            [key]: { data: list, loading: false, error: null },
          }))
        })
        .catch((err) => {
          console.error(`[AfterFrame] Error loading ${key} collection:`, err)
          const msg =
            err?.userMessage ||
            err?.message ||
            'Unable to load this collection. Please check network connection.'
          setCollections((prev) => ({
            ...prev,
            [key]: { ...prev[key], loading: false, error: msg },
          }))
        })
    })
  }, [])

  const handleRetryAll = useCallback(() => {
    moviesFetchedRef.current = true
    setCollections({
      trending: { data: [], loading: true, error: null },
      latest: { data: [], loading: true, error: null },
      nowPlaying: { data: [], loading: true, error: null },
      upcoming: { data: [], loading: true, error: null },
      popular: { data: [], loading: true, error: null },
      topRated: { data: [], loading: true, error: null },
    })
    loadCollections()
  }, [loadCollections])

  const retrySingleCollection = useCallback(async (key) => {
    setCollections((prev) => ({
      ...prev,
      [key]: { ...prev[key], loading: true, error: null },
    }))

    try {
      let res
      if (key === 'trending') res = await tmdbService.getTrending('week')
      else if (key === 'latest') res = await tmdbService.getLatestReleases()
      else if (key === 'popular') res = await tmdbService.getPopular()
      else if (key === 'nowPlaying') res = await tmdbService.getNowPlaying()
      else if (key === 'upcoming') res = await tmdbService.getUpcoming()
      else if (key === 'topRated') res = await tmdbService.getTopRated()

      let list = res?.results || res?.data?.results || []
      if (key === 'upcoming') {
        const today = getTodayIST()
        list = list.filter((m) => m && m.release_date && m.release_date >= today)
      }
      setCollections((prev) => ({
        ...prev,
        [key]: { data: list, loading: false, error: null },
      }))
    } catch (err) {
      console.error(`[AfterFrame] Error retrying ${key} collection:`, err)
      const msg =
        err?.userMessage ||
        err?.message ||
        'Unable to load collection. Please verify connection.'
      setCollections((prev) => ({
        ...prev,
        [key]: { ...prev[key], loading: false, error: msg },
      }))
    }
  }, [])

  // Independent TMDB TV Collection Fetchers (Progressive Resolution)
  const loadTVCollections = useCallback(() => {
    const requests = [
      { key: 'trending', promise: tmdbService.getTrendingTV('week') },
      { key: 'popular', promise: tmdbService.getPopularTV() },
      { key: 'airingToday', promise: tmdbService.getAiringTodayTV() },
      { key: 'topRated', promise: tmdbService.getTopRatedTV() },
      { key: 'onTheAir', promise: tmdbService.getOnTheAirTV() },
    ]

    requests.forEach(({ key, promise }) => {
      promise
        .then((res) => {
          let list = res?.results || res?.data?.results || []
          if (key === 'airingToday' || key === 'onTheAir') {
            const pastObj = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
            pastObj.setUTCFullYear(pastObj.getUTCFullYear() - 2)
            const minDate = pastObj.toISOString().slice(0, 10)
            list = list.filter((s) => s && s.first_air_date && s.first_air_date >= minDate)
          }
          setTvCollections((prev) => ({
            ...prev,
            [key]: { data: list, loading: false, error: null },
          }))
        })
        .catch((err) => {
          console.error(`[AfterFrame] Error loading TV ${key} collection:`, err)
          const msg =
            err?.userMessage ||
            err?.message ||
            'Unable to load this series collection. Please check network connection.'
          setTvCollections((prev) => ({
            ...prev,
            [key]: { ...prev[key], loading: false, error: msg },
          }))
        })
    })
  }, [])

  const handleRetryAllTV = useCallback(() => {
    tvFetchedRef.current = true
    setTvCollections({
      trending: { data: [], loading: true, error: null },
      popular: { data: [], loading: true, error: null },
      airingToday: { data: [], loading: true, error: null },
      onTheAir: { data: [], loading: true, error: null },
      topRated: { data: [], loading: true, error: null },
    })
    loadTVCollections()
  }, [loadTVCollections])

  const retrySingleTVCollection = useCallback(async (key) => {
    setTvCollections((prev) => ({
      ...prev,
      [key]: { ...prev[key], loading: true, error: null },
    }))

    try {
      let res
      if (key === 'trending') res = await tmdbService.getTrendingTV('week')
      else if (key === 'popular') res = await tmdbService.getPopularTV()
      else if (key === 'airingToday') res = await tmdbService.getAiringTodayTV()
      else if (key === 'onTheAir') res = await tmdbService.getOnTheAirTV()
      else if (key === 'topRated') res = await tmdbService.getTopRatedTV()

      let list = res?.results || res?.data?.results || []
      if (key === 'airingToday' || key === 'onTheAir') {
        const pastObj = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
        pastObj.setUTCFullYear(pastObj.getUTCFullYear() - 2)
        const minDate = pastObj.toISOString().slice(0, 10)
        list = list.filter((s) => s && s.first_air_date && s.first_air_date >= minDate)
      }
      setTvCollections((prev) => ({
        ...prev,
        [key]: { data: list, loading: false, error: null },
      }))
    } catch (err) {
      console.error(`[AfterFrame] Error retrying TV ${key} collection:`, err)
      const msg =
        err?.userMessage ||
        err?.message ||
        'Unable to load series collection. Please verify connection.'
      setTvCollections((prev) => ({
        ...prev,
        [key]: { ...prev[key], loading: false, error: msg },
      }))
    }
  }, [])

  // Lazy-load Movie collections only when in Movies catalogue
  useEffect(() => {
    if (catalogue === 'series') return
    if (moviesFetchedRef.current) return
    moviesFetchedRef.current = true
    loadCollections()
  }, [catalogue, loadCollections])

  // Lazy-load Series collections only when entering Series catalogue
  useEffect(() => {
    if (catalogue !== 'series') return
    if (tvFetchedRef.current) return
    tvFetchedRef.current = true
    loadTVCollections()
  }, [catalogue, loadTVCollections])

  // Global Keyboard Shortcut (⌘K or Ctrl+K to focus search)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        searchInputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  // Perform TMDB Search across Movies, Series, and People concurrently
  const executeSearch = useCallback(async (queryText) => {
    const trimmed = queryText.trim()

    // Cancel any previous in-flight request
    if (searchAbortControllerRef.current) {
      searchAbortControllerRef.current.abort()
    }

    if (!trimmed) {
      setSearchResults(null)
      setSearchStatus('idle')
      setSearchError(null)
      setSubmittedQuery('')
      return
    }

    const currentRequestId = ++searchRequestIdRef.current
    const controller = new AbortController()
    searchAbortControllerRef.current = controller

    setSearchStatus('loading')
    setSearchError(null)
    setSubmittedQuery(trimmed)

    try {
      const [moviesRes, tvRes, peopleRes] = await Promise.allSettled([
        tmdbService.searchMovies(trimmed, 1, controller.signal),
        tmdbService.searchTV(trimmed, 1, controller.signal),
        tmdbService.searchPerson(trimmed, 1, controller.signal),
      ])

      // Ensure this request is still the newest one
      if (currentRequestId !== searchRequestIdRef.current) {
        return
      }

      const moviesOk = moviesRes.status === 'fulfilled'
      const tvOk = tvRes.status === 'fulfilled'
      const peopleOk = peopleRes.status === 'fulfilled'

      // Check if all requests failed (network drop or API outage)
      if (!moviesOk && !tvOk && !peopleOk) {
        const firstErr = moviesRes.reason || tvRes.reason || peopleRes.reason
        if (firstErr?.name === 'AbortError' || firstErr?.code === 'ERR_CANCELED') {
          return
        }
        console.error('[AfterFrame] All search requests failed:', firstErr)
        setSearchError(
          firstErr?.userMessage || 'Search request failed. Please check your network connection and retry.'
        )
        setSearchStatus('error')
        return
      }

      const movies = moviesOk ? (moviesRes.value?.results || moviesRes.value?.data?.results || []) : []
      const tv = tvOk ? (tvRes.value?.results || tvRes.value?.data?.results || []) : []
      const people = peopleOk ? (peopleRes.value?.results || peopleRes.value?.data?.results || []) : []

      const totalCount = movies.length + tv.length + people.length
      setSearchResults({ movies, tv, people })
      setSearchStatus(totalCount > 0 ? 'success' : 'empty')
    } catch (err) {
      if (err.name === 'AbortError' || err.code === 'ERR_CANCELED') {
        return // Ignore intentional abort
      }
      if (currentRequestId !== searchRequestIdRef.current) {
        return
      }

      console.error('[AfterFrame] Search error:', err)
      setSearchError(
        err.userMessage || 'Search request failed. Please check your connection and retry.'
      )
      setSearchStatus('error')
    }
  }, [])

  // Controlled Search Input Handler with Debounce
  const handleSearchChange = (value) => {
    setSearchQuery(value)

    if (searchDebounceTimerRef.current) {
      clearTimeout(searchDebounceTimerRef.current)
    }

    if (!value.trim()) {
      if (searchAbortControllerRef.current) {
        searchAbortControllerRef.current.abort()
      }
      searchRequestIdRef.current++
      setSearchResults(null)
      setSearchStatus('idle')
      setSearchError(null)
      setSubmittedQuery('')
      setSearchScope('all')
      return
    }

    searchDebounceTimerRef.current = setTimeout(() => {
      executeSearch(value)
    }, 350)
  }

  // Explicit Search Form Submit (Enter key or search button)
  const handleSearchSubmit = (e) => {
    e?.preventDefault()
    if (searchDebounceTimerRef.current) {
      clearTimeout(searchDebounceTimerRef.current)
    }
    executeSearch(searchQuery)
  }

  // Clear Search
  const handleClearSearch = () => {
    setSearchQuery('')
    if (searchDebounceTimerRef.current) {
      clearTimeout(searchDebounceTimerRef.current)
    }
    if (searchAbortControllerRef.current) {
      searchAbortControllerRef.current.abort()
    }
    searchRequestIdRef.current++
    setSearchResults(null)
    setSearchStatus('idle')
    setSearchError(null)
    setSubmittedQuery('')
    setSearchScope('all')
  }

  // View Navigation Helpers
  const navigateTo = (viewObj, clearStack = true) => {
    if (clearStack) {
      navContextStackRef.current = []
      setNavContextStack([])
      try {
        sessionStorage.removeItem('afterframe_nav_stack')
      } catch {}
    }
    handleClearSearch()
    if (viewObj.type !== 'person-profile') {
      setActivePersonName('')
    }
    setCurrentView(viewObj)
    if (viewObj.type === 'home') {
      window.location.hash = catalogue === 'series' ? '#/series' : '#/'
    } else if (viewObj.type === 'category') {
      window.location.hash = `#/category/${viewObj.categoryId}?page=${viewObj.page || 1}`
    } else if (viewObj.type === 'genres') {
      if (viewObj.genreId) {
        window.location.hash = `#/genres?id=${viewObj.genreId}&sort=${viewObj.sort || 'popularity.desc'}&page=${viewObj.page || 1}`
      } else {
        window.location.hash = '#/genres'
      }
    } else if (viewObj.type === 'surprise-me') {
      if (viewObj.genreId) {
        window.location.hash = `#/surprise-me?id=${viewObj.genreId}`
      } else {
        window.location.hash = '#/surprise-me'
      }
    } else if (viewObj.type === 'advanced-search') {
      const f = viewObj.filters || {}
      const params = new URLSearchParams()
      if (f.scope) params.set('scope', f.scope)
      if (f.q) params.set('q', f.q)
      if (f.genre) params.set('genre', f.genre)
      if (f.year) params.set('year', f.year)
      if (f.country) params.set('country', f.country)
      if (f.language) params.set('language', f.language)
      if (f.minRating) params.set('minRating', f.minRating)
      if (f.sort && f.sort !== 'popularity.desc') params.set('sort', f.sort)
      if (f.page && f.page > 1) params.set('page', String(f.page))
      if (viewObj.passportContext) {
        if (viewObj.passportContext.category) params.set('passport', viewObj.passportContext.category)
        if (viewObj.passportContext.subtitle) params.set('passportSub', viewObj.passportContext.subtitle)
        if (viewObj.passportContext.flag) params.set('passportFlag', viewObj.passportContext.flag)
        if (viewObj.passportContext.originTab) params.set('passportTab', viewObj.passportContext.originTab)
        if (viewObj.passportContext.originScope) params.set('passportScope', viewObj.passportContext.originScope)
        if (viewObj.passportContext.originId) params.set('passportId', viewObj.passportContext.originId)
      }
      const paramStr = params.toString()
      window.location.hash = paramStr ? `#/search/advanced?${paramStr}` : '#/search/advanced'
    } else if (viewObj.type === 'release-radar' || viewObj.type === 'radar') {
      window.location.hash = '#/release-radar'
    } else if (viewObj.type === 'double-take' || viewObj.type === 'double-bill' || viewObj.type === 'double-feature') {
      window.location.hash = '#/double-take'
    } else if (viewObj.type === 'face-off' || viewObj.type === 'movie-face-off') {
      window.location.hash = '#/face-off'
    } else if (viewObj.type === 'passport' || viewObj.type === 'cinema-passport') {
      const p = new URLSearchParams()
      if (viewObj.initialTab) p.set('tab', viewObj.initialTab)
      if (viewObj.initialScope) p.set('scope', viewObj.initialScope)
      if (viewObj.initialOriginId) p.set('id', viewObj.initialOriginId)
      const pStr = p.toString()
      window.location.hash = pStr ? `#/passport?${pStr}` : '#/passport'
    } else if (viewObj.type === 'connections' || viewObj.type === 'movie-connections') {
      if (viewObj.initialMovieId) {
        window.location.hash = `#/connections?id=${viewObj.initialMovieId}`
      } else {
        window.location.hash = '#/connections'
      }
    } else if (viewObj.type === 'people-discovery' || viewObj.type === 'people') {
      window.location.hash = '#/people'
    } else if (viewObj.type === 'person-profile' || viewObj.type === 'person') {
      window.location.hash = `#/person/${viewObj.personId}`
    } else if (viewObj.type === 'explore') {
      window.location.hash = '#/surprise-me'
    } else if (viewObj.type === 'watchlist') {
      window.location.hash = '#/watchlist'
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Top Nav Link Handler
  const handleNavClick = (sectionId) => {
    if (sectionId === 'home') {
      navigateTo({ type: 'home' }, true)
    } else if (sectionId === 'genres') {
      navigateTo({ type: 'genres', genreId: null, sort: 'popularity.desc', page: 1 }, true)
    } else if (sectionId === 'release-radar' || sectionId === 'radar') {
      navigateTo({ type: 'release-radar' }, true)
    } else if (sectionId === 'double-take' || sectionId === 'double-bill' || sectionId === 'double-feature') {
      navigateTo({ type: 'double-take' }, true)
    } else if (sectionId === 'face-off' || sectionId === 'movie-face-off') {
      navigateTo({ type: 'face-off' }, true)
    } else if (sectionId === 'passport' || sectionId === 'cinema-passport') {
      navigateTo({ type: 'passport' }, true)
    } else if (sectionId === 'connections' || sectionId === 'movie-connections') {
      navigateTo({ type: 'connections' }, true)
    } else if (sectionId === 'surprise-me' || sectionId === 'explore') {
      navigateTo({ type: 'surprise-me' }, true)
    } else if (sectionId === 'people' || sectionId === 'people-discovery') {
      navigateTo({ type: 'people-discovery' }, true)
    } else if (sectionId === 'watchlist') {
      navigateTo({ type: 'watchlist' }, true)
    } else if (sectionId === 'advanced-search') {
      navigateTo({ type: 'advanced-search', filters: {} }, true)
    } else if (['trending', 'latest', 'popular', 'now-playing', 'upcoming', 'top-rated', 'airing-today', 'on-the-air'].includes(sectionId)) {
      navigateTo({ type: 'category', categoryId: sectionId, page: 1 }, true)
    }
  }

  // Open Dedicated Celebrity Profile with Contextual Preservation
  const handleOpenPerson = useCallback(
    (personId, mediaFilter = 'all', personName = '') => {
      if (!personId) return
      if (personName) {
        setActivePersonName(personName)
      }

      // Capture active modal context if a movie or series details modal is currently open
      const activeModal = detailsMovie
        ? { item: detailsMovie, mediaType: 'movie' }
        : detailsSeries
        ? { item: detailsSeries, mediaType: 'tv' }
        : null

      // Capture active search context if search results are currently active
      const activeSearch = searchResults
        ? {
            searchQuery,
            submittedQuery,
            searchResults,
            searchStatus,
            searchError,
            searchScope,
          }
        : null

      // Determine an intuitive return label based on parent context
      let returnLabel
      if (activeModal) {
        const title =
          activeModal.item.title ||
          activeModal.item.name ||
          (activeModal.mediaType === 'tv' ? 'Series' : 'Movie')
        returnLabel = `Return to ${title}`
      } else if (activeSearch) {
        returnLabel = 'Return to Search Results'
      } else if (currentView.type === 'people-discovery') {
        returnLabel = 'Return to People Discovery'
      } else if (currentView.type === 'watchlist') {
        returnLabel = 'Return to Watchlist'
      } else if (currentView.type === 'genres') {
        returnLabel = 'Return to Genres'
      } else if (
        currentView.type === 'double-take' ||
        currentView.type === 'double-bill' ||
        currentView.type === 'double-feature'
      ) {
        returnLabel = 'Return to Double Take'
      } else if (currentView.type === 'passport' || currentView.type === 'cinema-passport') {
        returnLabel = 'Return to Cinema Passport'
      } else if (currentView.type === 'face-off' || currentView.type === 'movie-face-off') {
        returnLabel = 'Return to Face-Off'
      } else if (currentView.type === 'release-radar' || currentView.type === 'radar') {
        returnLabel = 'Return to Release Radar'
      } else if (currentView.type === 'advanced-search') {
        returnLabel = 'Return to Advanced Search'
      } else if (currentView.type === 'category') {
        returnLabel = 'Return to Catalogue'
      } else {
        returnLabel = 'Return to Home'
      }

      const contextEntry = {
        modal: activeModal,
        search: activeSearch,
        view: currentView,
        peopleState: currentView.type === 'people-discovery' ? peopleDiscoveryState : null,
        returnLabel,
        scrollY: window.scrollY || 0,
      }

      const nextStack = [...navContextStackRef.current, contextEntry]
      navContextStackRef.current = nextStack
      setNavContextStack(nextStack)

      // Temporarily close modal and suspend search while viewing person profile
      setDetailsMovie(null)
      setDetailsSeries(null)
      setTrailerMovie(null)
      if (activeSearch) {
        setSearchResults(null)
      }

      navigateTo({ type: 'person-profile', personId, initialMediaFilter: mediaFilter }, false)
    },
    [
      detailsMovie,
      detailsSeries,
      searchResults,
      searchQuery,
      submittedQuery,
      searchStatus,
      searchError,
      searchScope,
      currentView,
      peopleDiscoveryState,
    ]
  )

  // Contextual Return from Person Profile
  const handleBackFromPerson = useCallback(() => {
    if (navContextStackRef.current.length > 0) {
      const newStack = [...navContextStackRef.current]
      const lastEntry = newStack.pop()
      navContextStackRef.current = newStack
      setNavContextStack(newStack)

      if (lastEntry) {
        setActivePersonName('')
        // 1. Restore underlying view
        if (lastEntry.view) {
          setCurrentView(lastEntry.view)
          if (lastEntry.view.type === 'home') {
            window.location.hash = catalogue === 'series' ? '#/series' : '#/'
          } else if (lastEntry.view.type === 'people-discovery') {
            window.location.hash = '#/people'
          } else if (lastEntry.view.type === 'category') {
            window.location.hash = `#/category/${lastEntry.view.categoryId}?page=${lastEntry.view.page || 1}`
          } else if (lastEntry.view.type === 'genres') {
            window.location.hash = lastEntry.view.genreId
              ? `#/genres?id=${lastEntry.view.genreId}&sort=${lastEntry.view.sort || 'popularity.desc'}&page=${lastEntry.view.page || 1}`
              : '#/genres'
          } else if (lastEntry.view.type === 'watchlist') {
            window.location.hash = '#/watchlist'
          } else if (lastEntry.view.type === 'surprise-me') {
            window.location.hash = lastEntry.view.genreId
              ? `#/surprise-me?id=${lastEntry.view.genreId}`
              : '#/surprise-me'
          } else if (lastEntry.view.type === 'double-take') {
            window.location.hash = '#/double-take'
          } else if (lastEntry.view.type === 'face-off') {
            window.location.hash = '#/face-off'
          } else if (lastEntry.view.type === 'passport') {
            const p = new URLSearchParams()
            if (lastEntry.view.initialTab) p.set('tab', lastEntry.view.initialTab)
            if (lastEntry.view.initialScope) p.set('scope', lastEntry.view.initialScope)
            if (lastEntry.view.initialOriginId) p.set('id', lastEntry.view.initialOriginId)
            const pStr = p.toString()
            window.location.hash = pStr ? `#/passport?${pStr}` : '#/passport'
          } else if (lastEntry.view.type === 'release-radar') {
            window.location.hash = '#/release-radar'
          } else if (lastEntry.view.type === 'connections') {
            window.location.hash = lastEntry.view.initialMovieId
              ? `#/connections?id=${lastEntry.view.initialMovieId}`
              : '#/connections'
          } else if (lastEntry.view.type === 'advanced-search') {
            const f = lastEntry.view.filters || {}
            const params = new URLSearchParams()
            if (f.scope) params.set('scope', f.scope)
            if (f.q) params.set('q', f.q)
            if (f.genre) params.set('genre', f.genre)
            if (f.year) params.set('year', f.year)
            if (f.country) params.set('country', f.country)
            if (f.language) params.set('language', f.language)
            if (f.minRating) params.set('minRating', f.minRating)
            if (f.sort && f.sort !== 'popularity.desc') params.set('sort', f.sort)
            if (f.page && f.page > 1) params.set('page', String(f.page))
            if (lastEntry.view.passportContext) {
              if (lastEntry.view.passportContext.category) params.set('passport', lastEntry.view.passportContext.category)
              if (lastEntry.view.passportContext.subtitle) params.set('passportSub', lastEntry.view.passportContext.subtitle)
              if (lastEntry.view.passportContext.flag) params.set('passportFlag', lastEntry.view.passportContext.flag)
              if (lastEntry.view.passportContext.originTab) params.set('passportTab', lastEntry.view.passportContext.originTab)
              if (lastEntry.view.passportContext.originScope) params.set('passportScope', lastEntry.view.passportContext.originScope)
              if (lastEntry.view.passportContext.originId) params.set('passportId', lastEntry.view.passportContext.originId)
            }
            const paramStr = params.toString()
            window.location.hash = paramStr ? `#/search/advanced?${paramStr}` : '#/search/advanced'
          } else if (lastEntry.view.type === 'person-profile') {
            window.location.hash = `#/person/${lastEntry.view.personId}`
          }
        }

        // 2. Restore People Discovery state if applicable
        if (lastEntry.peopleState) {
          setPeopleDiscoveryState(lastEntry.peopleState)
        }

        // 3. Restore Search state if applicable
        if (lastEntry.search) {
          setSearchQuery(lastEntry.search.searchQuery)
          setSubmittedQuery(lastEntry.search.submittedQuery)
          setSearchResults(lastEntry.search.searchResults)
          setSearchStatus(lastEntry.search.searchStatus)
          setSearchError(lastEntry.search.searchError)
          setSearchScope(lastEntry.search.searchScope)
        }

        // 4. Restore Modal if one was open
        if (lastEntry.modal) {
          if (lastEntry.modal.mediaType === 'tv') {
            setDetailsSeries(lastEntry.modal.item)
          } else {
            setDetailsMovie(lastEntry.modal.item)
          }
        }

        // 5. Restore scroll position
        if (typeof lastEntry.scrollY === 'number') {
          setTimeout(() => {
            window.scrollTo({ top: lastEntry.scrollY, behavior: 'auto' })
          }, 50)
        }
      }
    } else {
      navigateTo({ type: 'people-discovery' })
    }
  }, [catalogue])

  // Context-aware dynamic return button label
  const currentReturnLabel = useMemo(() => {
    if (navContextStack.length > 0) {
      return navContextStack[navContextStack.length - 1].returnLabel
    }
    return 'Return to People Discovery'
  }, [navContextStack])

  // Close Movie Details Modal and clean URL hash if direct route
  const handleCloseMovieDetails = useCallback(() => {
    setDetailsMovie(null)
    if (window.location.hash.startsWith('#/movie/title/') || /#\/movie\/\d+/.test(window.location.hash)) {
      window.location.hash = catalogue === 'series' ? '#/series' : '#/'
    }
  }, [catalogue])

  // Close Series Details Modal and clean URL hash if direct route
  const handleCloseSeriesDetails = useCallback(() => {
    setDetailsSeries(null)
    if (window.location.hash.startsWith('#/series/title/') || /#\/series\/\d+/.test(window.location.hash)) {
      window.location.hash = '#/series'
    }
  }, [])

  // Select featured movie from valid Trending results, or sensible alternative if Trending fails
  const featuredMovie =
    collections.trending.data[0] ||
    collections.latest.data[0] ||
    collections.popular.data[0] ||
    collections.nowPlaying.data[0] ||
    collections.upcoming.data[0] ||
    collections.topRated.data[0] ||
    null

  const isInitialCatalogLoading =
    !featuredMovie && Object.values(collections).some((c) => c.loading && c.data.length === 0)

  const isAllCollectionsFailed =
    !featuredMovie && Object.values(collections).every((c) => !c.loading && c.error && c.data.length === 0)

  // Select featured series from valid Trending TV results
  const featuredSeries =
    tvCollections.trending.data[0] ||
    tvCollections.popular.data[0] ||
    tvCollections.onTheAir.data[0] ||
    tvCollections.airingToday.data[0] ||
    tvCollections.topRated.data[0] ||
    null

  const isInitialTVCatalogLoading =
    !featuredSeries && Object.values(tvCollections).some((c) => c.loading && c.data.length === 0)

  const isAllTVCollectionsFailed =
    !featuredSeries && Object.values(tvCollections).every((c) => !c.loading && c.error && c.data.length === 0)

  // Watchlist Counts for Filter Tabs
  const movieWatchlistCount = watchlist.filter(
    (m) => (m.media_type || (m.name && !m.title ? 'tv' : 'movie')) === 'movie'
  ).length
  const seriesWatchlistCount = watchlist.filter(
    (m) => (m.media_type || (m.name && !m.title ? 'tv' : 'movie')) === 'tv'
  ).length

  const displayedWatchlist = watchlist.filter((m) => {
    const type = m.media_type || (m.name && !m.title ? 'tv' : 'movie')
    if (watchlistTab === 'movies') return type === 'movie'
    if (watchlistTab === 'series') return type === 'tv'
    return true
  })

  const activeNavId =
    currentView.type === 'home'
      ? 'home'
      : currentView.type === 'genres'
      ? 'genres'
      : currentView.type === 'release-radar' || currentView.type === 'radar'
      ? 'release-radar'
      : currentView.type === 'double-take' || currentView.type === 'double-bill' || currentView.type === 'double-feature'
      ? 'double-take'
      : currentView.type === 'face-off' || currentView.type === 'movie-face-off'
      ? 'face-off'
      : currentView.type === 'passport'
      ? 'passport'
      : currentView.type === 'connections' || currentView.type === 'movie-connections'
      ? 'connections'
      : currentView.type === 'surprise-me'
      ? 'surprise-me'
      : currentView.type === 'watchlist'
      ? 'watchlist'
      : currentView.type === 'advanced-search'
      ? 'advanced-search'
      : currentView.type === 'people-discovery' || currentView.type === 'person-profile'
      ? 'people'
      : 'home'

  // If no catalogue has been selected yet and no search is in flight, render full-screen cinematic selection screen
  if (!catalogue) {
    return (
      <div className="app-shell">
        <Suspense fallback={<div className="container-max" style={{ padding: '6rem 1.5rem' }}><LoadingSkeleton /></div>}>
          <CatalogueSelectionScreen
            onSelectCatalogue={(cat) => {
              handleSelectCatalogue(cat)
              navigateTo({ type: 'home' })
            }}
          />
        </Suspense>
      </div>
    )
  }

  return (
    <div className="app-shell">
      {/* 1. Global Navigation Bar */}
      <Navbar
        searchQuery={searchQuery}
        onSearchChange={handleSearchChange}
        onSearchSubmit={handleSearchSubmit}
        onClearSearch={handleClearSearch}
        watchlistCount={watchlist.length}
        onNavigate={handleNavClick}
        activeSection={activeNavId}
        searchInputRef={searchInputRef}
        catalogue={catalogue}
        onChangeExperience={handleChangeExperience}
      />

      <main className="app-main">
        {/* Priority 1: Search Active -> Render Multi-Scope Search Results */}
        {searchResults !== null || searchStatus === 'loading' || searchStatus === 'error' ? (
          <section className="search-results-section container-max">
            <div className="search-results-header">
              <div className="search-header-meta">
                <span className="section-label">
                  Global Search Discovery
                </span>
                <div className="search-header-btns" style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="search-header-action-btn"
                    onClick={() => {
                      const q = submittedQuery || searchQuery
                      handleClearSearch()
                      navigateTo({ type: 'advanced-search', filters: { q } })
                    }}
                  >
                    Refine in Advanced Search →
                  </button>
                  <button
                    type="button"
                    className="search-header-action-btn"
                    onClick={handleClearSearch}
                  >
                    ← Close Search
                  </button>
                </div>
              </div>

              {searchStatus === 'loading' ? (
                <div className="search-loading-status-row" role="status" aria-live="polite">
                  <svg
                    className="search-loader-spin"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="2.25"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                  </svg>
                  <span className="search-loading-status-text">Searching movies, series & people</span>
                </div>
              ) : (
                <h2 className="section-title search-results-heading">
                  {`Results for "${cleanDisplayQuery(submittedQuery)}"`}
                </h2>
              )}

              {searchStatus === 'success' && searchResults && (
                <div className="search-results-meta-row">
                  <p className="section-desc">
                    {searchScope === 'all'
                      ? `Found ${(searchResults.people?.length || 0) + (searchResults.movies?.length || 0) + (searchResults.tv?.length || 0)} total results across people, movies, and TV series.`
                      : searchScope === 'people'
                      ? `Showing ${searchResults.people?.length || 0} person result${searchResults.people?.length === 1 ? '' : 's'}.`
                      : searchScope === 'movies'
                      ? `Showing ${searchResults.movies?.length || 0} movie result${searchResults.movies?.length === 1 ? '' : 's'}.`
                      : `Showing ${searchResults.tv?.length || 0} TV series result${searchResults.tv?.length === 1 ? '' : 's'}.`
                    }
                  </p>

                  {/* Scope Selector Tabs */}
                  <div className="search-scope-tabs" role="tablist" aria-label="Filter search results by type">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={searchScope === 'all'}
                      className={`search-scope-btn ${searchScope === 'all' ? 'active' : ''}`}
                      onClick={() => setSearchScope('all')}
                    >
                      All Results <span className="search-scope-count">({(searchResults.people?.length || 0) + (searchResults.movies?.length || 0) + (searchResults.tv?.length || 0)})</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={searchScope === 'people'}
                      className={`search-scope-btn ${searchScope === 'people' ? 'active' : ''}`}
                      onClick={() => setSearchScope('people')}
                    >
                      People <span className="search-scope-count">({searchResults.people?.length || 0})</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={searchScope === 'movies'}
                      className={`search-scope-btn ${searchScope === 'movies' ? 'active' : ''}`}
                      onClick={() => setSearchScope('movies')}
                    >
                      Movies <span className="search-scope-count">({searchResults.movies?.length || 0})</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={searchScope === 'series'}
                      className={`search-scope-btn ${searchScope === 'series' ? 'active' : ''}`}
                      onClick={() => setSearchScope('series')}
                    >
                      TV Series <span className="search-scope-count">({searchResults.tv?.length || 0})</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {searchStatus === 'loading' && (
              <div className="search-loading-grid" aria-label="Loading search results" role="status">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((idx) => (
                  <div key={idx} className="search-skeleton-card">
                    <div className="search-skeleton-poster skeleton"></div>
                    <div className="search-skeleton-info">
                      <div className="search-skeleton-line search-skeleton-title skeleton"></div>
                      <div className="search-skeleton-line search-skeleton-meta skeleton"></div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {searchStatus === 'empty' && (
              <div className="empty-search-state">
                <div className="empty-icon-circle">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                    <line x1="8" y1="11" x2="14" y2="11" />
                  </svg>
                </div>
                <h3>No Results Found</h3>
                <p>
                  No titles or people matched "{cleanDisplayQuery(submittedQuery)}". Try checking the spelling or searching for an actor, director, movie, or series.
                </p>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleClearSearch}
                >
                  Clear Search
                </button>
              </div>
            )}

            {searchStatus === 'error' && (
              <div className="empty-search-state">
                <div className="empty-icon-circle error-circle">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                </div>
                <h3>Search Failed</h3>
                <p>{searchError}</p>
                <div className="search-error-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => executeSearch(submittedQuery || searchQuery)}
                  >
                    Retry Search
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleClearSearch}
                  >
                    Return to Previous View
                  </button>
                </div>
              </div>
            )}

            {searchStatus === 'success' && searchResults && (
              <div className="search-results-content">
                {/* 1. People Section */}
                {(searchScope === 'all' || searchScope === 'people') && (
                  searchResults.people?.length > 0 ? (
                    <div className="search-subsection">
                      <div className="search-subsection-header">
                        <div className="search-subsection-title-wrap">
                          <span className="search-badge search-badge-person">PERSON</span>
                          <h3 className="search-subsection-title">People &amp; Filmmakers ({searchResults.people.length})</h3>
                        </div>
                      </div>
                      <div className="search-people-grid">
                        {searchResults.people.map((person) => (
                          <PersonCard
                            key={`person-${person.id}`}
                            person={person}
                            onOpenProfile={handleOpenPerson}
                            showDepartmentBadge={true}
                          />
                        ))}
                      </div>
                    </div>
                  ) : searchScope === 'people' ? (
                    <div className="search-scope-empty">
                      No people found matching "{cleanDisplayQuery(submittedQuery)}". Try selecting All Results or switching to Movies / TV Series.
                    </div>
                  ) : null
                )}

                {/* 2. Movies Section */}
                {(searchScope === 'all' || searchScope === 'movies') && (
                  searchResults.movies?.length > 0 ? (
                    <div className="search-subsection">
                      <div className="search-subsection-header">
                        <div className="search-subsection-title-wrap">
                          <span className="search-badge search-badge-movie">MOVIE</span>
                          <h3 className="search-subsection-title">Movies ({searchResults.movies.length})</h3>
                        </div>
                      </div>
                      <div className="search-grid">
                        {searchResults.movies.map((item) => (
                          <MovieCard
                            key={`movie-${item.id}`}
                            movie={{ ...item, media_type: 'movie' }}
                            onOpenDetails={handleOpenDetails}
                            isWatchlisted={isItemWatchlisted(item)}
                            onToggleWatchlist={handleToggleWatchlist}
                            showMediaTypeBadge={true}
                          />
                        ))}
                      </div>
                    </div>
                  ) : searchScope === 'movies' ? (
                    <div className="search-scope-empty">
                      No movies found matching "{cleanDisplayQuery(submittedQuery)}". Try selecting All Results or switching to People / TV Series.
                    </div>
                  ) : null
                )}

                {/* 3. TV Series Section */}
                {(searchScope === 'all' || searchScope === 'series') && (
                  searchResults.tv?.length > 0 ? (
                    <div className="search-subsection">
                      <div className="search-subsection-header">
                        <div className="search-subsection-title-wrap">
                          <span className="search-badge search-badge-tv">TV SERIES</span>
                          <h3 className="search-subsection-title">TV Series ({searchResults.tv.length})</h3>
                        </div>
                      </div>
                      <div className="search-grid">
                        {searchResults.tv.map((item) => (
                          <MovieCard
                            key={`tv-${item.id}`}
                            movie={{ ...item, media_type: 'tv' }}
                            onOpenDetails={handleOpenDetails}
                            isWatchlisted={isItemWatchlisted(item)}
                            onToggleWatchlist={handleToggleWatchlist}
                            showMediaTypeBadge={true}
                          />
                        ))}
                      </div>
                    </div>
                  ) : searchScope === 'series' ? (
                    <div className="search-scope-empty">
                      No TV series found matching "{cleanDisplayQuery(submittedQuery)}". Try selecting All Results or switching to People / Movies.
                    </div>
                  ) : null
                )}
              </div>
            )}
          </section>
        ) : (
          <ErrorBoundary onReset={() => navigateTo({ type: 'home' })}>
            <Suspense
              fallback={
                <div className="container-max" style={{ padding: '6rem 1.5rem' }}>
                  <LoadingSkeleton />
                </div>
              }
            >
            {currentView.type === 'advanced-search' ? (
              /* Priority 1.5: Dedicated Advanced Search & Filter View */
              <AdvancedSearchView
                key="advanced-search"
                initialFilters={currentView.filters || {}}
                passportContext={currentView.passportContext || null}
                catalogue={catalogue}
                onBackToPassport={(ctx) => {
                  const targetTab = ctx?.originTab || currentView.passportContext?.originTab || 'territories'
                  const targetScope = ctx?.originScope || currentView.passportContext?.originScope
                  const targetId = ctx?.originId || currentView.passportContext?.originId
                  navigateTo({ type: 'passport', initialTab: targetTab, initialScope: targetScope, initialOriginId: targetId })
                }}
                onFilterChange={(newFilters) => {
                  const params = new URLSearchParams()
                  if (newFilters.scope) params.set('scope', newFilters.scope)
                  if (newFilters.q) params.set('q', newFilters.q)
                  if (newFilters.genre) params.set('genre', newFilters.genre)
                  if (newFilters.year) params.set('year', newFilters.year)
                  if (newFilters.language) params.set('language', newFilters.language)
                  if (newFilters.country) params.set('country', newFilters.country)
                  if (newFilters.minRating) params.set('minRating', newFilters.minRating)
                  if (newFilters.sort && newFilters.sort !== 'popularity.desc') params.set('sort', newFilters.sort)
                  if (newFilters.page && newFilters.page > 1) params.set('page', String(newFilters.page))
                  if (currentView.passportContext) {
                    if (currentView.passportContext.category) params.set('passport', currentView.passportContext.category)
                    if (currentView.passportContext.subtitle) params.set('passportSub', currentView.passportContext.subtitle)
                    if (currentView.passportContext.flag) params.set('passportFlag', currentView.passportContext.flag)
                    if (currentView.passportContext.originTab) params.set('passportTab', currentView.passportContext.originTab)
                    if (currentView.passportContext.originScope) params.set('passportScope', currentView.passportContext.originScope)
                    if (currentView.passportContext.originId) params.set('passportId', currentView.passportContext.originId)
                  }
                  const paramStr = params.toString()
                  window.location.hash = paramStr ? `#/search/advanced?${paramStr}` : '#/search/advanced'
                }}
                onOpenDetails={handleOpenDetails}
                watchlist={watchlist}
                onToggleWatchlist={handleToggleWatchlist}
                onBackToHome={() => navigateTo({ type: 'home' })}
              />
            ) : currentView.type === 'category' ? (
              /* Priority 2: Dedicated Full Category Grid View with Pagination */
              <CategoryView
                categoryId={currentView.categoryId}
                currentPage={currentView.page || 1}
                catalogue={catalogue}
                onPageChange={(newPage) =>
                  navigateTo({
                    type: 'category',
                    categoryId: currentView.categoryId,
                    page: newPage,
                  })
                }
                onBackToHome={() => navigateTo({ type: 'home' })}
                onOpenDetails={handleOpenDetails}
                watchlist={watchlist}
                onToggleWatchlist={handleToggleWatchlist}
              />
            ) : currentView.type === 'genres' ? (
              /* Priority 3: Real TMDB Genre Discovery View with Sorting & Pagination */
              <GenreDiscoveryView
                selectedGenreId={currentView.genreId || null}
                selectedSort={currentView.sort || 'popularity.desc'}
                currentPage={currentView.page || 1}
                catalogue={catalogue}
                onSelectGenre={(genreId) =>
                  navigateTo({
                    type: 'genres',
                    genreId: genreId || null,
                    sort: currentView.sort || 'popularity.desc',
                    page: 1,
                  })
                }
                onSelectSort={(sort) =>
                  navigateTo({
                    type: 'genres',
                    genreId: currentView.genreId,
                    sort,
                    page: 1,
                  })
                }
                onPageChange={(newPage) =>
                  navigateTo({
                    type: 'genres',
                    genreId: currentView.genreId,
                    sort: currentView.sort || 'popularity.desc',
                    page: newPage,
                  })
                }
                onBackToHome={() => navigateTo({ type: 'home' })}
                onOpenDetails={handleOpenDetails}
                watchlist={watchlist}
                onToggleWatchlist={handleToggleWatchlist}
              />
            ) : currentView.type === 'double-take' || currentView.type === 'double-bill' || currentView.type === 'double-feature' ? (
              /* Double Take Cinema Pairing Generator */
              <DoubleFeatureView
                catalogue={catalogue}
                onOpenDetails={handleOpenDetails}
                onOpenTrailer={(m) => setTrailerMovie(m)}
                watchlist={watchlist}
                onToggleWatchlist={handleToggleWatchlist}
                onBackToHome={() => navigateTo({ type: 'home' })}
                onSwitchCatalogue={handleSelectCatalogue}
              />
            ) : currentView.type === 'face-off' || currentView.type === 'movie-face-off' ? (
              /* Movie & Series Face-Off Comparison */
              <MovieFaceOffView
                catalogue={catalogue}
                onOpenDetails={handleOpenDetails}
                onBackToHome={() => navigateTo({ type: 'home' })}
                watchlist={watchlist}
                onToggleWatchlist={handleToggleWatchlist}
                onSwitchCatalogue={handleSelectCatalogue}
              />
            ) : currentView.type === 'passport' || currentView.type === 'cinema-passport' ? (
              /* Cinema & Television Passport Global Discovery */
              <CinemaPassportView
                catalogue={catalogue}
                watchlist={watchlist}
                initialTab={currentView.initialTab || 'territories'}
                initialScope={currentView.initialScope}
                initialOriginId={currentView.initialOriginId}
                onBackToHome={() => navigateTo({ type: 'home' })}
                onNavigateDiscovery={(target) => {
                  if (target.type === 'advanced-search') {
                    navigateTo({
                      type: 'advanced-search',
                      filters: target.filters || {},
                      passportContext: target.passportContext || null,
                    })
                  } else if (target.type === 'genres') {
                    navigateTo({ type: 'genres', genreId: target.genreId, sort: 'popularity.desc', page: 1 })
                  } else {
                    navigateTo({ type: 'home' })
                  }
                }}
              />
            ) : currentView.type === 'release-radar' || currentView.type === 'radar' ? (
              /* Dedicated Release Radar (Movies & TV Premieres) */
              <ReleaseRadarView
                catalogue={catalogue}
                onOpenDetails={handleOpenDetails}
                watchlist={watchlist}
                onToggleWatchlist={handleToggleWatchlist}
                onBackToHome={() => navigateTo({ type: 'home' })}
              />
            ) : currentView.type === 'connections' || currentView.type === 'movie-connections' ? (
              /* Movie Connections Exploration Engine */
              <MovieConnectionsView
                initialMovieId={currentView.initialMovieId}
                catalogue={catalogue}
                onOpenDetails={handleOpenDetails}
                watchlist={watchlist}
                onToggleWatchlist={handleToggleWatchlist}
                onBackToHome={() => navigateTo({ type: 'home' })}
                onSwitchCatalogue={handleSelectCatalogue}
              />
            ) : currentView.type === 'surprise-me' ? (
              /* Surprise Me Discovery Engine (Movies & TV Series) */
              <SurpriseMeView
                catalogue={catalogue}
                onOpenDetails={handleOpenDetails}
                watchlist={watchlist}
                onToggleWatchlist={handleToggleWatchlist}
                onBackToHome={() => navigateTo({ type: 'home' })}
                initialGenreId={currentView.genreId || null}
              />
            ) : currentView.type === 'people-discovery' ? (
              /* People Discovery Landing View */
              <PeopleDiscoveryView
                onBackToHome={() => navigateTo({ type: 'home' })}
                onOpenPerson={handleOpenPerson}
                initialState={peopleDiscoveryState}
                onStateChange={handlePeopleStateChange}
              />
            ) : currentView.type === 'person-profile' ? (
              /* Dedicated Person / Celebrity Filmography Profile */
              <PersonProfileView
                personId={currentView.personId}
                initialMediaFilter={currentView.initialMediaFilter || 'all'}
                onOpenDetails={handleOpenDetails}
                watchlist={watchlist}
                onToggleWatchlist={handleToggleWatchlist}
                onBack={handleBackFromPerson}
                returnLabel={currentReturnLabel}
                onPersonLoaded={(name) => setActivePersonName(name)}
              />
            ) : currentView.type === 'watchlist' ? (
              /* Priority 5: Watchlist Dedicated Screen (Combined Movies + Series) */
              <section className="watchlist-screen container-max">
                <div className="watchlist-header">
                  <div className="watchlist-nav-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
                    <ReturnToSpotlightButton onClick={() => navigateTo({ type: 'home' })} />
                    <div className="section-eyebrow">
                      <span className="section-eyebrow-dot" />
                      <span className="section-eyebrow-text">CURATED WATCHLIST</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
                    <div>
                      <h1 className="section-title">My Watchlist ({watchlist.length})</h1>
                      <p className="section-desc">
                        Titles bookmarked for future viewing. Synchronized locally to your browser.
                      </p>
                    </div>

                    {/* Filter Tabs: All, Movies, Series */}
                    <div className="watchlist-tabs" role="tablist" aria-label="Filter watchlist by content type">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={watchlistTab === 'all'}
                        className={`watchlist-tab-btn ${watchlistTab === 'all' ? 'is-active' : ''}`}
                        onClick={() => setWatchlistTab('all')}
                      >
                        All ({watchlist.length})
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={watchlistTab === 'movies'}
                        className={`watchlist-tab-btn ${watchlistTab === 'movies' ? 'is-active' : ''}`}
                        onClick={() => setWatchlistTab('movies')}
                      >
                        Movies ({movieWatchlistCount})
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={watchlistTab === 'series'}
                        className={`watchlist-tab-btn ${watchlistTab === 'series' ? 'is-active' : ''}`}
                        onClick={() => setWatchlistTab('series')}
                      >
                        Series ({seriesWatchlistCount})
                      </button>
                    </div>
                  </div>
                </div>

                {displayedWatchlist.length === 0 ? (
                  <div className="empty-watchlist-box">
                    <div className="empty-bookmark-icon">
                      <svg
                        width="28"
                        height="28"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="var(--accent-cyan)"
                        strokeWidth="1.8"
                      >
                        <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                      </svg>
                    </div>
                    <h3>
                      {watchlist.length === 0
                        ? 'Your Watchlist is Empty'
                        : `No ${watchlistTab === 'movies' ? 'Movies' : 'Series'} Bookmarked`}
                    </h3>
                    <p>
                      {watchlist.length === 0
                        ? 'Browse trending movies or series and click the bookmark icon on any poster to save them here.'
                        : `You have no ${watchlistTab === 'movies' ? 'films' : 'television series'} saved in this filter.`}
                    </p>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => navigateTo({ type: 'home' })}
                    >
                      {catalogue === 'series' ? 'Explore Trending Series' : 'Explore Trending Movies'}
                    </button>
                  </div>
                ) : (
                  <div className="search-grid">
                    {displayedWatchlist.map((item) => {
                      const itemId = item.id || item.imdbID
                      const itemType = item.media_type || (item.name && !item.title ? 'tv' : 'movie')
                      return (
                        <MovieCard
                          key={`${itemType}:${itemId}`}
                          movie={item}
                          onOpenDetails={handleOpenDetails}
                          isWatchlisted={true}
                          onToggleWatchlist={handleToggleWatchlist}
                          showMediaTypeBadge={true}
                        />
                      )
                    })}
                  </div>
                )}
              </section>
            ) : (
              /* Priority 6: Default Homepage Flow (Series vs Movies) */
              <>
                {catalogue === 'series' ? (
                  /* ============================================================== */
                  /* Dedicated TV Series Homepage: 6 Curated Sections + Hero Banner */
                  /* ============================================================== */
                  <>
                    {/* A. Series Spotlight Hero */}
                    {isInitialTVCatalogLoading ? (
                      <LoadingSkeleton />
                    ) : isAllTVCollectionsFailed ? (
                      <ErrorState
                        title="Series Catalog Connection Interrupted"
                        message="Unable to reach television collections. Please verify your internet connection or API settings."
                        onRetry={handleRetryAllTV}
                      />
                    ) : featuredSeries ? (
                      <HeroSpotlight
                        movie={featuredSeries}
                        onOpenDetails={handleOpenDetails}
                        onOpenTrailer={(m) => setTrailerMovie(m)}
                        isWatchlisted={isItemWatchlisted(featuredSeries)}
                        onToggleWatchlist={handleToggleWatchlist}
                      />
                    ) : null}

                    {/* B. Collection 01: Trending Series */}
                    <div id="trending">
                      <MovieCollection
                        title="Trending Series"
                        description="The most watched and critically acclaimed television shows capturing global attention this week."
                        movies={tvCollections.trending.data}
                        isLoading={tvCollections.trending.loading}
                        error={tvCollections.trending.error}
                        onRetry={() => retrySingleTVCollection('trending')}
                        onOpenDetails={handleOpenDetails}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                        onViewAll={() => navigateTo({ type: 'category', categoryId: 'trending', page: 1 })}
                        isPriorityRow={true}
                      />
                    </div>

                    {/* C. Collection 02: Popular Series */}
                    <div id="popular">
                      <MovieCollection
                        title="Popular Series"
                        description="Fan-favorite ongoing dramas, comedies, and premium streaming productions."
                        movies={tvCollections.popular.data}
                        isLoading={tvCollections.popular.loading}
                        error={tvCollections.popular.error}
                        onRetry={() => retrySingleTVCollection('popular')}
                        onOpenDetails={handleOpenDetails}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                        onViewAll={() => navigateTo({ type: 'category', categoryId: 'popular', page: 1 })}
                      />
                    </div>

                    {/* D. Collection 03: Airing Today */}
                    <div id="airing-today">
                      <MovieCollection
                        title="Airing Today"
                        description="Fresh episodes and network broadcasts scheduled to hit the screen within the next 24 hours."
                        movies={tvCollections.airingToday.data}
                        isLoading={tvCollections.airingToday.loading}
                        error={tvCollections.airingToday.error}
                        onRetry={() => retrySingleTVCollection('airingToday')}
                        onOpenDetails={handleOpenDetails}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                        dateFormat="DD-MM-YYYY"
                        onViewAll={() => navigateTo({ type: 'category', categoryId: 'airing-today', page: 1 })}
                      />
                    </div>

                    {/* E. Collection 04: Currently Airing */}
                    <div id="on-the-air">
                      <MovieCollection
                        title="Currently Airing"
                        description="Active seasons currently broadcasting weekly episodes on cable, satellite, and digital networks."
                        movies={tvCollections.onTheAir.data}
                        isLoading={tvCollections.onTheAir.loading}
                        error={tvCollections.onTheAir.error}
                        onRetry={() => retrySingleTVCollection('onTheAir')}
                        onOpenDetails={handleOpenDetails}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                        onViewAll={() => navigateTo({ type: 'category', categoryId: 'on-the-air', page: 1 })}
                      />
                    </div>

                    {/* F. Collection 05: Top Rated Series */}
                    <div id="top-rated">
                      <MovieCollection
                        title="Top Rated Series"
                        description="Pinnacle achievements in television history with the highest critical and audience consensus."
                        movies={tvCollections.topRated.data}
                        isLoading={tvCollections.topRated.loading}
                        error={tvCollections.topRated.error}
                        onRetry={() => retrySingleTVCollection('topRated')}
                        onOpenDetails={handleOpenDetails}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                        onViewAll={() => navigateTo({ type: 'category', categoryId: 'top-rated', page: 1 })}
                      />
                    </div>

                    {/* Series Thematic Explore Callout Banner */}
                    <section className="explore-banner-section container-max">
                      <div className="explore-banner-box">
                        <div className="explore-banner-text">
                          <h3 className="explore-title">Looking for a specific television genre or show?</h3>
                          <p className="explore-desc">
                            Explore world television by genre, broadcast status, and curated discovery.
                          </p>
                        </div>
                        <div className="explore-banner-buttons">
                          <button
                            type="button"
                            className="explore-banner-btn explore-btn-primary"
                            onClick={() =>
                              navigateTo({ type: 'genres', genreId: null, sort: 'popularity.desc', page: 1 })
                            }
                          >
                            <svg className="explore-btn-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <rect x="3" y="3" width="7" height="7" rx="1.5" />
                              <rect x="14" y="3" width="7" height="7" rx="1.5" />
                              <rect x="14" y="14" width="7" height="7" rx="1.5" />
                              <rect x="3" y="14" width="7" height="7" rx="1.5" />
                            </svg>
                            <span>Browse TV Genres</span>
                          </button>
                          <button
                            type="button"
                            className="explore-banner-btn explore-btn-secondary"
                            onClick={() =>
                              navigateTo({ type: 'advanced-search', filters: {} })
                            }
                          >
                            <svg className="explore-btn-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <line x1="4" y1="21" x2="4" y2="14" />
                              <line x1="4" y1="10" x2="4" y2="3" />
                              <line x1="12" y1="21" x2="12" y2="12" />
                              <line x1="12" y1="8" x2="12" y2="3" />
                              <line x1="20" y1="21" x2="20" y2="16" />
                              <line x1="20" y1="12" x2="20" y2="3" />
                              <line x1="1" y1="14" x2="7" y2="14" />
                              <line x1="9" y1="8" x2="15" y2="8" />
                              <line x1="17" y1="16" x2="23" y2="16" />
                            </svg>
                            <span>Advanced Filters</span>
                          </button>
                          <button
                            type="button"
                            className="explore-banner-btn explore-btn-secondary"
                            onClick={() => navigateTo({ type: 'surprise-me' })}
                          >
                            <svg className="explore-btn-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z" />
                            </svg>
                            <span>Surprise Me</span>
                          </button>
                        </div>
                      </div>
                    </section>
                  </>
                ) : (
                  /* ============================================================== */
                  /* Existing Movies Homepage Flow                                  */
                  /* ============================================================== */
                  <>
                    {/* 2. Featured Movie Hero Spotlight */}
                    {isInitialCatalogLoading ? (
                      <LoadingSkeleton />
                    ) : isAllCollectionsFailed ? (
                      <ErrorState
                        title="Catalog Connection Interrupted"
                        message="Unable to reach catalog collections. Please verify your internet connection or API settings."
                        onRetry={handleRetryAll}
                      />
                    ) : featuredMovie ? (
                      <HeroSpotlight
                        movie={featuredMovie}
                        onOpenDetails={handleOpenDetails}
                        onOpenTrailer={(m) => setTrailerMovie(m)}
                        isWatchlisted={isItemWatchlisted(featuredMovie)}
                        onToggleWatchlist={handleToggleWatchlist}
                      />
                    ) : null}

                    {/* 3. Collection 01: Trending Movies */}
                    <div id="trending">
                      <MovieCollection
                        title="Trending Movies"
                        description="The most watched and critically discussed films across world cinema right now."
                        movies={collections.trending.data}
                        isLoading={collections.trending.loading}
                        error={collections.trending.error}
                        onRetry={() => retrySingleCollection('trending')}
                        onOpenDetails={handleOpenDetails}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                        onViewAll={() => navigateTo({ type: 'category', categoryId: 'trending', page: 1 })}
                        isPriorityRow={true}
                      />
                    </div>

                    {/* 4. Collection 02: Latest Releases */}
                    <div id="latest">
                      <MovieCollection
                        title="Latest Releases"
                        description="Recently released theatrical and digital films available to stream or watch right now."
                        movies={collections.latest.data}
                        isLoading={collections.latest.loading}
                        error={collections.latest.error}
                        onRetry={() => retrySingleCollection('latest')}
                        onOpenDetails={handleOpenDetails}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                        onViewAll={() => navigateTo({ type: 'category', categoryId: 'latest', page: 1 })}
                      />
                    </div>

                    {/* 5. Collection 03: Now Playing */}
                    <div id="now-playing">
                      <MovieCollection
                        title="Now Playing"
                        description="Currently screening across independent cinemas and global IMAX roadshows."
                        movies={collections.nowPlaying.data}
                        isLoading={collections.nowPlaying.loading}
                        error={collections.nowPlaying.error}
                        onRetry={() => retrySingleCollection('nowPlaying')}
                        onOpenDetails={handleOpenDetails}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                        onViewAll={() => navigateTo({ type: 'category', categoryId: 'now-playing', page: 1 })}
                      />
                    </div>

                    {/* 6. Collection 04: Upcoming Movies */}
                    <div id="upcoming">
                      <MovieCollection
                        title="Upcoming Movies"
                        description="Anticipated festival premieres and world cinema projects preparing for distribution."
                        movies={collections.upcoming.data}
                        isLoading={collections.upcoming.loading}
                        error={collections.upcoming.error}
                        onRetry={() => retrySingleCollection('upcoming')}
                        onOpenDetails={handleOpenDetails}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                        dateFormat="DD-MM-YYYY"
                        onViewAll={() => navigateTo({ type: 'category', categoryId: 'upcoming', page: 1 })}
                      />
                    </div>

                    {/* 7. Collection 05: Popular Movies */}
                    <div id="popular">
                      <MovieCollection
                        title="Popular Movies"
                        description="Consistently popular audience favorites and mainstream cinematic discoveries."
                        movies={collections.popular.data}
                        isLoading={collections.popular.loading}
                        error={collections.popular.error}
                        onRetry={() => retrySingleCollection('popular')}
                        onOpenDetails={handleOpenDetails}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                        onViewAll={() => navigateTo({ type: 'category', categoryId: 'popular', page: 1 })}
                      />
                    </div>

                    {/* 8. Collection 06: Top Rated Movies */}
                    <div id="top-rated">
                      <MovieCollection
                        title="Top Rated Movies"
                        description="Highest consensus scores and critically revered achievements in world cinema history."
                        movies={collections.topRated.data}
                        isLoading={collections.topRated.loading}
                        error={collections.topRated.error}
                        onRetry={() => retrySingleCollection('topRated')}
                        onOpenDetails={handleOpenDetails}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                        onViewAll={() => navigateTo({ type: 'category', categoryId: 'top-rated', page: 1 })}
                      />
                    </div>

                    {/* 9. Thematic Explore Callout Banner */}
                    <section className="explore-banner-section container-max">
                      <div className="explore-banner-box">
                        <div className="explore-banner-text">
                          <h3 className="explore-title">Looking for a specific genre or film?</h3>
                          <p className="explore-desc">
                            Explore world film history by genre, release era, and tailored discovery.
                          </p>
                        </div>
                        <div className="explore-banner-buttons">
                          <button
                            type="button"
                            className="explore-banner-btn explore-btn-primary"
                            onClick={() =>
                              navigateTo({ type: 'genres', genreId: null, sort: 'popularity.desc', page: 1 })
                            }
                          >
                            <svg className="explore-btn-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <rect x="3" y="3" width="7" height="7" rx="1.5" />
                              <rect x="14" y="3" width="7" height="7" rx="1.5" />
                              <rect x="14" y="14" width="7" height="7" rx="1.5" />
                              <rect x="3" y="14" width="7" height="7" rx="1.5" />
                            </svg>
                            <span>Browse by Genre</span>
                          </button>
                          <button
                            type="button"
                            className="explore-banner-btn explore-btn-secondary"
                            onClick={() =>
                              navigateTo({ type: 'advanced-search', filters: {} })
                            }
                          >
                            <svg className="explore-btn-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <line x1="4" y1="21" x2="4" y2="14" />
                              <line x1="4" y1="10" x2="4" y2="3" />
                              <line x1="12" y1="21" x2="12" y2="12" />
                              <line x1="12" y1="8" x2="12" y2="3" />
                              <line x1="20" y1="21" x2="20" y2="16" />
                              <line x1="20" y1="12" x2="20" y2="3" />
                              <line x1="1" y1="14" x2="7" y2="14" />
                              <line x1="9" y1="8" x2="15" y2="8" />
                              <line x1="17" y1="16" x2="23" y2="16" />
                            </svg>
                            <span>Advanced Filters</span>
                          </button>
                          <button
                            type="button"
                            className="explore-banner-btn explore-btn-secondary"
                            onClick={() => navigateTo({ type: 'surprise-me' })}
                          >
                            <svg className="explore-btn-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z" />
                            </svg>
                            <span>Surprise Me</span>
                          </button>
                        </div>
                      </div>
                    </section>
                  </>
                )}
              </>
            )}
          </Suspense>
        </ErrorBoundary>
      )}
      </main>

      {/* 9. Site Footer with Required TMDB Attribution */}
      <Footer onNavigate={handleNavClick} catalogue={catalogue} />

      {/* Interactive Modals */}
      <Suspense fallback={null}>
        {trailerMovie && (
          <TrailerModal
            movie={trailerMovie}
            onClose={() => setTrailerMovie(null)}
          />
        )}

        {detailsMovie && (
          <MovieDetailsModal
            movie={detailsMovie}
            onClose={handleCloseMovieDetails}
            isWatchlisted={isItemWatchlisted(detailsMovie)}
            onToggleWatchlist={handleToggleWatchlist}
            onWatchTrailer={(m) => setTrailerMovie(m)}
            onSelectMovie={(m) => handleOpenDetails(m)}
            onOpenPerson={handleOpenPerson}
          />
        )}

        {detailsSeries && (
          <SeriesDetailsModal
            series={detailsSeries}
            onClose={handleCloseSeriesDetails}
            isWatchlisted={isItemWatchlisted(detailsSeries)}
            onToggleWatchlist={handleToggleWatchlist}
            onWatchTrailer={(m) => setTrailerMovie(m)}
            onSelectSeries={(s) => handleOpenDetails(s)}
            onOpenPerson={handleOpenPerson}
          />
        )}
      </Suspense>
    </div>
  )
}
