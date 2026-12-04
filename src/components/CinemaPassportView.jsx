import { useState, useEffect } from 'react'
import ReturnToSpotlightButton from './ReturnToSpotlightButton'
import {
  fetchDynamicTerritoryBackdrops,
  fetchDynamicTVTerritoryBackdrops,
  fetchDynamicDecadeBackdrops,
  fetchDynamicMovementBackdrops,
  fetchDynamicTVGenreBackdrops,
  getCachedBackdrop,
} from '../utils/dynamicBackdrops'
import './CinemaPassportView.css'

const PASSPORT_TERRITORIES = [
  {
    id: 'france',
    name: 'French Cinema',
    tvName: 'French Television',
    nativeName: 'Cinéma Français',
    tvNativeName: 'Télévision Française',
    countryCode: 'FR',
    languageCode: 'fr',
    flag: '🇫🇷',
    tradition: 'Nouvelle Vague, Poetic Realism & Contemporary Art-House',
    tvTradition: 'Espionage Thrillers, Sophisticated Satire & Police Procedurals',
    description:
      'Home to cinema’s origins with the Lumière brothers, Godard’s revolution, and modern poetic naturalism.',
    tvDesc:
      'From tense bureau intelligence operations to wry cultural comedies, French television balances sharp wit with meticulous psychological tension.',
    notableAuteurs: 'Jean-Luc Godard, François Truffaut, Céline Sciamma, Jacques Audiard',
    tvAuteurs: 'The Bureau (Le Bureau des Légendes), Call My Agent!, Lupin, Spiral',
  },
  {
    id: 'japan',
    name: 'Japanese Cinema',
    tvName: 'Japanese Television',
    nativeName: '日本映画 (Nihon Eiga)',
    tvNativeName: '日本のテレビ (Nihon no Terebi)',
    countryCode: 'JP',
    languageCode: 'ja',
    flag: '🇯🇵',
    tradition: 'Jidaigeki, Studio Ghibli Vision & Introspective Masterpieces',
    tvTradition: 'Serialized J-Dramas, Anime Broadcasts & Speculative Sagas',
    description:
      'Renowned for compositional precision, spiritual depth, legendary samurai epics, and world-renowned animation.',
    tvDesc:
      'Celebrated for pioneering serialized storytelling, poignant slice-of-life domestic narratives, and visionary animated television masterworks.',
    notableAuteurs: 'Akira Kurosawa, Hayao Miyazaki, Yasujirō Ozu, Ryusuke Hamaguchi',
    tvAuteurs: 'Alice in Borderland, Shōgun, Midnight Diner, Attack on Titan',
  },
  {
    id: 'south-korea',
    name: 'South Korean Cinema',
    tvName: 'South Korean Television',
    nativeName: '한국 영화 (K-Cinema)',
    tvNativeName: '한국 드라마 (K-Drama)',
    countryCode: 'KR',
    languageCode: 'ko',
    flag: '🇰🇷',
    tradition: 'New Korean Wave, Psychological Tension & Kinetic Neo-Noir',
    tvTradition: 'High-Concept Survival Thrillers, Romantic Sagas & Kinetic Noir',
    description:
      'A global cinematic powerhouse blending audacious social satire, unflinching thriller craft, and emotional resonance.',
    tvDesc:
      'A global streaming powerhouse renowned for unpredictable cliffhangers, heart-wrenching emotional arcs, and genre-defying production scale.',
    notableAuteurs: 'Bong Joon-ho, Park Chan-wook, Lee Chang-dong, Hong Sang-soo',
    tvAuteurs: 'Squid Game, Crash Landing on You, Kingdom, The Glory',
  },
  {
    id: 'india',
    name: 'Indian World Cinema',
    tvName: 'Indian Television',
    nativeName: 'भारतीय सिनेमा (Indian Cinema)',
    tvNativeName: 'भारतीय टेलीविज़न (Indian Television)',
    countryCode: 'IN',
    languageCode: 'hi',
    flag: '🇮🇳',
    tradition: 'Parallel Cinema, Epochal Epics & Multilingual Storytelling',
    tvTradition: 'Underworld Crime Epics, Streaming Thrillers & Regional Narratives',
    description:
      'The world’s most prolific film industry, from Ray’s humanist realism to mythic spectacles and vibrant regional waves.',
    tvDesc:
      'A thriving serialized renaissance bringing gritty street reality, mythic intrigue, and rich sociocultural tapestries to streaming screens.',
    notableAuteurs: 'Satyajit Ray, Anurag Kashyap, S.S. Rajamouli, Mani Ratnam',
    tvAuteurs: 'Sacred Games, Mirzapur, Paatal Lok, Delhi Crime',
  },
  {
    id: 'italy',
    name: 'Italian Cinema',
    tvName: 'Italian Television',
    nativeName: 'Cinema Italiano',
    tvNativeName: 'Televisione Italiana',
    countryCode: 'IT',
    languageCode: 'it',
    flag: '🇮🇹',
    tradition: 'Neorealismo, Giallo Stylization & Baroque Masterworks',
    tvTradition: 'Gomorrah Crime Realism, Period Dynasties & Literary Adaptations',
    description:
      'Redefined postwar cinema with raw street vérité before pioneering dreamlike surrealism and opulent operatic drama.',
    tvDesc:
      'Unflinching urban crime chronicles, sun-bleached Southern Italian epics, and lush historical sagas directed with cinematic intensity.',
    notableAuteurs: 'Federico Fellini, Michelangelo Antonioni, Sergio Leone, Paolo Sorrentino',
    tvAuteurs: 'Gomorrah, My Brilliant Friend, Suburra, The Young Pope',
  },
  {
    id: 'spain-latam',
    name: 'Spanish & Latin American Cinema',
    tvName: 'Spanish & Latin American Television',
    nativeName: 'Cine Iberoamericano',
    tvNativeName: 'Televisión Iberoamericana',
    countryCode: 'ES',
    languageCode: 'es',
    flag: '🇪🇸',
    tradition: 'Magical Realism, Melodrama & Provocative Social Chronicles',
    tvTradition: 'High-Stakes Heists, Cartel Thrillers & Gripping Melodrama',
    description:
      'Vibrant storytelling spanning Spain, Mexico, and Argentina, rich in vibrant color, passion, and gothic fable.',
    tvDesc:
      'Heart-racing thrillers and emotionally charged ensemble narratives captivating worldwide audiences from Madrid to Buenos Aires.',
    notableAuteurs: 'Pedro Almodóvar, Guillermo del Toro, Alfonso Cuarón, Alejandro G. Iñárritu',
    tvAuteurs: 'Money Heist, Narcos, Elite, Los Simuladores',
  },
  {
    id: 'germany',
    name: 'German Cinema',
    tvName: 'German Television',
    nativeName: 'Deutscher Film',
    tvNativeName: 'Deutsches Fernsehen',
    countryCode: 'DE',
    languageCode: 'de',
    flag: '🇩🇪',
    tradition: 'Weimar Expressionism, New German Cinema & Berlin School',
    tvTradition: 'Intricate Time-Travel Puzzles, Historical Noir & Cold War Espionage',
    description:
      'From Caligari’s shadows and Metropolis to Herzog’s ecstatic truth and contemporary cerebral character studies.',
    tvDesc:
      'Celebrated internationally for mind-bending speculative narratives, moody historical reconstructions, and razor-sharp period tension.',
    notableAuteurs: 'Fritz Lang, Werner Herzog, Wim Wenders, Christian Petzold',
    tvAuteurs: 'Dark, Babylon Berlin, 1899, Deutschland 83',
  },
  {
    id: 'uk',
    name: 'British Cinema',
    tvName: 'British Television',
    nativeName: 'British Screen Heritage',
    tvNativeName: 'British Broadcasting',
    countryCode: 'GB',
    languageCode: 'en',
    flag: '🇬🇧',
    tradition: 'Kitchen Sink Realism, Period Dramas & Gothic Suspense',
    tvTradition: 'Prestige Literary Adaptations, Detective Mysteries & Royal Period Chronicles',
    description:
      'Rich theatrical pedigree, acerbic wit, and sharp social commentary from Hitchcock to contemporary indie cinema.',
    tvDesc:
      'A hallmark of television excellence, combining world-class stage actors, witty screenwriting, and atmospheric regional detective traditions.',
    notableAuteurs: 'Alfred Hitchcock, Stanley Kubrick, Mike Leigh, Jonathan Glazer',
    tvAuteurs: 'Sherlock, Peaky Blinders, The Crown, Fleabag',
  },
  {
    id: 'us-indie',
    name: 'American Independent Cinema',
    tvName: 'American Television',
    nativeName: 'American Auteurs & New Hollywood',
    tvNativeName: 'American Prestige Television',
    countryCode: 'US',
    languageCode: 'en',
    flag: '🇺🇸',
    tradition: '70s Film School Generation & Modern Independent Vision',
    tvTradition: 'Golden Age Prestige Dramas, Complex Antiheroes & Limited Series',
    description:
      'Personal auteur storytelling outside studio convention, characterized by risk-taking and singular stylistic voices.',
    tvDesc:
      'The birthplace of modern prestige television, pioneering showrunner visions, nuanced character studies, and cinematic episodic sagas.',
    notableAuteurs: 'Martin Scorsese, Quentin Tarantino, David Fincher, Greta Gerwig',
    tvAuteurs: 'Breaking Bad, The Sopranos, Succession, True Detective',
  },
  {
    id: 'hong-kong-china',
    name: 'Hong Kong & Chinese Cinema',
    tvName: 'Chinese & Hong Kong Television',
    nativeName: '華語電影 (Chinese Cinema)',
    tvNativeName: '華語劇集 (Chinese Dramas)',
    countryCode: 'HK',
    languageCode: 'zh',
    flag: '🇭🇰',
    tradition: 'Wuxia Poetry, Kinetic Martial Arts & Urban Melancholy',
    tvTradition: 'Epic Historical Dynasties, Xianxia Mythology & Modern Procedurals',
    description:
      'Legendary balletic action choreography, neon-soaked romance, and profound historical chronicles.',
    tvDesc:
      'Grand scale historical storytelling, mythic martial sagas, and taut suspense thrillers with exquisite period art direction.',
    notableAuteurs: 'Wong Kar-wai, Edward Yang, Zhang Yimou, John Woo',
    tvAuteurs: 'The Untamed, Nirvana in Fire, The Bad Kids, Word of Honor',
  },
]

const PASSPORT_DECADES = [
  {
    id: '2020-2023',
    decadeLabel: '2020s Contemporary',
    eraTitle: 'The Post-Streaming Renaissance',
    tvEraTitle: 'Peak Global Television & Streaming Boom',
    years: '2020 – Present',
    description:
      'Hybrid formats, bold international voices, and genre-bending cinematic triumphs defining modern cinema.',
    tvDesc:
      'Unprecedented international co-productions, high-concept limited series, and globally viral serialized phenomenons.',
    yearFilter: '2020-2023',
  },
  {
    id: '2010s',
    decadeLabel: '2010s Decade',
    eraTitle: 'A24, Digital Aesthetics & Global Waves',
    tvEraTitle: 'The Golden Age of Prestige Drama',
    years: '2010 – 2019',
    description:
      'The rise of elevated genre, international breakthrough cinema, and pristine digital cinematography.',
    tvDesc:
      'The ascendancy of high-budget cable and streaming originals, complex antiheroes, and appointment television.',
    yearFilter: '2010s',
  },
  {
    id: '2000s',
    decadeLabel: '2000s Millennial',
    eraTitle: 'New Millennium Modern Classics',
    tvEraTitle: 'Modern Serialized Storytelling Emerges',
    years: '2000 – 2009',
    description:
      'A golden decade bridging analog film and digital craft, producing enduring modern masterpieces.',
    tvDesc:
      'Transformational shows breaking network constraints to establish morally complex serialized narratives.',
    yearFilter: '2000s',
  },
  {
    id: '1990s',
    decadeLabel: '1990s Revolution',
    eraTitle: 'The American & Global Indie Explosion',
    tvEraTitle: 'Cult Phenomenons & Network Transformation',
    years: '1990 – 1999',
    description:
      'Sundance, neo-noir, non-linear narratives, and the dawn of groundbreaking auteur freedom.',
    tvDesc:
      'Iconic primetime mysteries, breakout genre television, and pioneering procedural frameworks.',
    yearFilter: '1990s',
  },
  {
    id: '1980s',
    decadeLabel: '1980s Blockbuster',
    eraTitle: 'High-Concept Spectacle & Cult Cinema',
    tvEraTitle: 'The Miniseries & Ensemble Drama Era',
    years: '1980 – 1989',
    description:
      'Practical effects mastery, synthesizer scores, bold science fiction, and definitive creature features.',
    tvDesc:
      'Epic multi-night television events, influential ensemble casts, and defining primetime family sagas.',
    yearFilter: '1980s',
  },
  {
    id: 'pre-1980',
    decadeLabel: 'Classic Golden Age',
    eraTitle: 'Pioneers & Foundations of World Film',
    tvEraTitle: 'Foundations of Broadcast Television',
    years: 'Pre-1980 Era',
    description:
      'The foundational movements: Classic Hollywood, French New Wave, Italian Neorealism, and European modernism.',
    tvDesc:
      'Classic anthologies, early televised drama, and foundational episodic formats that shaped the medium.',
    yearFilter: 'pre-1980',
  },
]

const PASSPORT_GENRES = [
  {
    id: 878,
    name: 'Science Fiction',
    kicker: 'Speculative Cosmos',
    description: 'Philosophical inquiries, futuristic tech & interplanetary odysseys.',
  },
  {
    id: 80,
    name: 'Crime & Noir',
    kicker: 'Underworld Intrigue',
    description: 'Moral ambiguity, labyrinthine heists & gritty urban investigations.',
  },
  {
    id: 18,
    name: 'Human Drama',
    kicker: 'Psychological Depth',
    description: 'Profound character studies exploring intimate human conditions.',
  },
  {
    id: 27,
    name: 'Atmospheric Horror',
    kicker: 'Visceral Dread',
    description: 'Psychological tension, gothic lore & chilling supernatural cinema.',
  },
  {
    id: 16,
    name: 'Visionary Animation',
    kicker: 'Boundless Craft',
    description: 'Hand-drawn artistry, stop-motion innovation & stylized masterworks.',
  },
  {
    id: 9648,
    name: 'Mystery & Enigma',
    kicker: 'Clandestine Clues',
    description: 'Unreliable narrators, puzzle box narratives & unexpected revelations.',
  },
]

// Verified real TMDB movie backdrop URLs for representative cinematic traditions
const PASSPORT_TERRITORY_BACKDROPS = {
  france: 'https://image.tmdb.org/t/p/w780/ivJ5UzT6IzucLVfbZwCCwiJJoBz.jpg', // Portrait of a Lady on Fire
  japan: 'https://image.tmdb.org/t/p/w780/6oaL4DP75yABrd5EbC4H2zq5ghc.jpg', // Spirited Away
  'south-korea': 'https://image.tmdb.org/t/p/w780/TU9NIjwzjoKPwQHoHshkFcQUCG.jpg', // Parasite
  india: 'https://image.tmdb.org/t/p/w780/i0Y0wP8H6SRgjr6QmuwbtQbS24D.jpg', // RRR
  italy: 'https://image.tmdb.org/t/p/w780/zoVeIgKzGJzpdG6Gwnr7iOYfIMU.jpg', // Cinema Paradiso
  'spain-latam': 'https://image.tmdb.org/t/p/w780/6G6nqSW9S7EHA9HrYl0Z8uo2H7f.jpg', // Pan's Labyrinth
  germany: 'https://image.tmdb.org/t/p/w780/g11nKgir3nIhlG2gIDWIvJeR4fz.jpg', // The Lives of Others
  uk: 'https://image.tmdb.org/t/p/w780/2lBOQK06tltt8SQaswgb8d657Mv.jpg', // 1917
  'us-indie': 'https://image.tmdb.org/t/p/w780/suaEOtk1N1sgg2MTM7oZd2cfVp3.jpg', // Pulp Fiction
  'hong-kong-china': 'https://image.tmdb.org/t/p/w780/ffQFnAUm2Uu4RU0nijpjPRf9TBT.jpg', // In the Mood for Love
}

const PASSPORT_DECADE_BACKDROPS = {
  '2020-2023': 'https://image.tmdb.org/t/p/w780/fIwiFha3WPu5nHkBeMQ4GzEk0Hv.jpg', // Everything Everywhere All at Once
  '2010s': 'https://image.tmdb.org/t/p/w780/8sNiAPPYU14PUepFNeSNGUTiHW.jpg', // Interstellar
  '2000s': 'https://image.tmdb.org/t/p/w780/gddUsvfyySrM5k8B8wwJy2VRlBx.jpg', // No Country for Old Men
  '1990s': 'https://image.tmdb.org/t/p/w780/tlm8UkiQsitc8rSuIAscQDCnP8d.jpg', // The Matrix
  '1980s': 'https://image.tmdb.org/t/p/w780/gNdLJU9TxrpGx4dkZidjys3fyy0.jpg', // Blade Runner
  'pre-1980': 'https://image.tmdb.org/t/p/w780/49fzLedFVKgGgFChLMuulDJBY1c.jpg', // Apocalypse Now
}

const PASSPORT_GENRE_BACKDROPS = {
  878: 'https://image.tmdb.org/t/p/w780/xOMo8BRK7PfcJv9JCnx7s5hj0PX.jpg', // Science Fiction (Dune: Part Two)
  80: 'https://image.tmdb.org/t/p/w780/8ZTVqvKDQ8emSGUEMjsS4yHAwrp.jpg', // Crime & Noir (Inception)
  18: 'https://image.tmdb.org/t/p/w780/kXfqcdQKsToO0OUXHcrrNCHDBzO.jpg', // Human Drama (The Shawshank Redemption)
  27: 'https://image.tmdb.org/t/p/w780/qVGpxnjrGlHaSTCqTQI6viBDSfp.jpg', // Atmospheric Horror (It)
  16: 'https://image.tmdb.org/t/p/w780/jJKZaTBNenlFclQyjrnvzkRmvWE.jpg', // Visionary Animation (Inside Out)
  9648: 'https://image.tmdb.org/t/p/w780/rbZvGN1A1QyZuoKzhCw8QPmf2q0.jpg', // Mystery & Enigma (Shutter Island)
}

const PASSPORT_TV_GENRES = [
  {
    id: 10765,
    name: 'Sci-Fi & Fantasy',
    kicker: 'Speculative Universes',
    description: 'World-building epics, dystopian realities & mythic television sagas.',
  },
  {
    id: 80,
    name: 'Crime & Noir',
    kicker: 'Prestige Investigations',
    description: 'Complex antiheroes, organized syndicates & dark procedural intrigue.',
  },
  {
    id: 18,
    name: 'Prestige Drama',
    kicker: 'Character-Driven Tension',
    description: 'Ensemble dynasties, corporate warfare & profound human dynamics.',
  },
  {
    id: 10759,
    name: 'Action & Adventure',
    kicker: 'High Stakes & Escapes',
    description: 'Relentless pacing, survival thrillers & globetrotting tactical ops.',
  },
  {
    id: 16,
    name: 'Visionary Animation',
    kicker: 'Animated Masterworks',
    description: 'Sophisticated anime, adult animation & visionary graphic craft.',
  },
  {
    id: 9648,
    name: 'Mystery & Thriller',
    kicker: 'Labyrinthine Puzzles',
    description: 'Cliffhanger reveals, hidden identities & psychological suspense.',
  },
]

const PASSPORT_TV_GENRE_BACKDROPS = {
  10765: 'https://image.tmdb.org/t/p/w780/etj5CuMuamfdI5ZJ8ejW77qvgh0.jpg', // House of the Dragon
  80: PASSPORT_GENRE_BACKDROPS[80],
  18: PASSPORT_GENRE_BACKDROPS[18],
  10759: 'https://image.tmdb.org/t/p/w780/2OMB0ynKlyIenMJWI2Dy9IWT4c.jpg', // The Mandalorian
  16: PASSPORT_GENRE_BACKDROPS[16],
  9648: PASSPORT_GENRE_BACKDROPS[9648],
}

const FALLBACK_PASSPORT_BACKDROP = 'https://image.tmdb.org/t/p/w780/xOMo8BRK7PfcJv9JCnx7s5hj0PX.jpg'

export default function CinemaPassportView({
  watchlist = [],
  onNavigate,
  onNavigateDiscovery,
  onBackToHome,
  catalogue = 'movies',
  initialTab = 'territories',
  initialScope = null,
  initialOriginId = null,
}) {
  const initialResolvedScope = initialScope || (catalogue === 'series' ? 'series' : 'movies')
  const [scope, setScope] = useState(initialResolvedScope)
  const [activeTab, setActiveTab] = useState(initialTab || 'territories')
  const [dynamicTerritoryBackdropsByScope, setDynamicTerritoryBackdropsByScope] = useState(() => {
    const initScope = (prefix) => {
      const map = {}
      PASSPORT_TERRITORIES.forEach((t) => {
        const url = getCachedBackdrop(`${prefix}${t.id}`)
        if (url) map[t.id] = url
      })
      return map
    }
    return {
      movies: initScope('territory_'),
      series: initScope('tv_territory_'),
    }
  })
  const [dynamicDecadeBackdrops, setDynamicDecadeBackdrops] = useState(() => {
    const cached = {}
    PASSPORT_DECADES.forEach((d) => {
      const url = getCachedBackdrop(`decade_${d.id}`)
      if (url) cached[d.id] = url
    })
    return cached
  })
  const [dynamicGenreBackdropsByScope, setDynamicGenreBackdropsByScope] = useState(() => {
    const moviesMap = {}
    PASSPORT_GENRES.forEach((g) => {
      const url = getCachedBackdrop(`movement_${g.id}`) || getCachedBackdrop(`genre_${g.id}`)
      if (url) moviesMap[g.id] = url
    })
    const seriesMap = {}
    PASSPORT_TV_GENRES.forEach((g) => {
      const url = getCachedBackdrop(`tv_genre_${g.id}`)
      if (url) seriesMap[g.id] = url
    })
    return { movies: moviesMap, series: seriesMap }
  })
  const [resolvedSections, setResolvedSections] = useState({})
  const triggerNavigate = onNavigateDiscovery || onNavigate

  // Keep scope and tab synced when initial props update
  useEffect(() => {
    if (initialTab && ['territories', 'decades', 'genres'].includes(initialTab)) {
      setActiveTab(initialTab)
    }
  }, [initialTab])

  // Scroll to originating item if returning from discovery
  useEffect(() => {
    if (initialOriginId) {
      const timer = setTimeout(() => {
        const el = document.getElementById(`passport-item-${initialOriginId}`)
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
          el.classList.add('is-restored-focus')
          setTimeout(() => el.classList.remove('is-restored-focus'), 1800)
        }
      }, 150)
      return () => clearTimeout(timer)
    }
  }, [initialOriginId, activeTab])

  const handleTabChange = (newTab) => {
    setActiveTab(newTab)
    const p = new URLSearchParams()
    if (newTab && newTab !== 'territories') p.set('tab', newTab)
    if (scope && scope === 'series') p.set('scope', 'series')
    const pStr = p.toString()
    const targetHash = pStr ? `#/passport?${pStr}` : '#/passport'
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', targetHash)
    }
  }

  useEffect(() => {
    if (initialScope) {
      setScope(initialScope)
    } else {
      setScope(catalogue === 'series' ? 'series' : 'movies')
    }
  }, [initialScope, catalogue])

  // Dynamically load contextually relevant TMDB backdrops for the active section
  useEffect(() => {
    let isCurrent = true
    const currentScope = scope
    const sectionKey = `${currentScope}:${activeTab}`

    if (activeTab === 'territories') {
      const fetcher = currentScope === 'series' ? fetchDynamicTVTerritoryBackdrops : fetchDynamicTerritoryBackdrops
      fetcher(PASSPORT_TERRITORIES, PASSPORT_TERRITORY_BACKDROPS)
        .then((backdrops) => {
          if (!isCurrent) return
          if (backdrops && Object.keys(backdrops).length > 0) {
            setDynamicTerritoryBackdropsByScope((prev) => ({
              ...prev,
              [currentScope]: { ...(prev[currentScope] || {}), ...backdrops },
            }))
          }
          setResolvedSections((prev) => ({ ...prev, [sectionKey]: true }))
        })
        .catch((err) => {
          console.warn('[CinemaPassportView] Territory backdrops load error:', err.message)
          if (isCurrent) setResolvedSections((prev) => ({ ...prev, [sectionKey]: true }))
        })
    } else if (activeTab === 'decades') {
      fetchDynamicDecadeBackdrops(PASSPORT_DECADES, PASSPORT_DECADE_BACKDROPS)
        .then((backdrops) => {
          if (!isCurrent) return
          if (backdrops && Object.keys(backdrops).length > 0) {
            setDynamicDecadeBackdrops((prev) => ({ ...prev, ...backdrops }))
          }
          setResolvedSections((prev) => ({ ...prev, [sectionKey]: true }))
        })
        .catch((err) => {
          console.warn('[CinemaPassportView] Decade backdrops load error:', err.message)
          if (isCurrent) setResolvedSections((prev) => ({ ...prev, [sectionKey]: true }))
        })
    } else if (activeTab === 'genres') {
      const genresToFetch = currentScope === 'series' ? PASSPORT_TV_GENRES : PASSPORT_GENRES
      const fallbackBackdrops = currentScope === 'series' ? PASSPORT_TV_GENRE_BACKDROPS : PASSPORT_GENRE_BACKDROPS
      const fetcher = currentScope === 'series' ? fetchDynamicTVGenreBackdrops : fetchDynamicMovementBackdrops
      fetcher(genresToFetch, fallbackBackdrops)
        .then((backdrops) => {
          if (!isCurrent) return
          if (backdrops && Object.keys(backdrops).length > 0) {
            setDynamicGenreBackdropsByScope((prev) => ({
              ...prev,
              [currentScope]: { ...(prev[currentScope] || {}), ...backdrops },
            }))
          }
          setResolvedSections((prev) => ({ ...prev, [sectionKey]: true }))
        })
        .catch((err) => {
          console.warn('[CinemaPassportView] Genre movements backdrops load error:', err.message)
          if (isCurrent) setResolvedSections((prev) => ({ ...prev, [sectionKey]: true }))
        })
    }

    return () => {
      isCurrent = false
    }
  }, [activeTab, scope])

  // Calculate reliable progress counts based on user's Watchlist (filtered by scope)
  const getWatchlistCountForLanguage = (langCode) => {
    return watchlist.filter((m) => {
      if (scope === 'series' && m?.media_type === 'movie') return false
      if (scope !== 'series' && m?.media_type === 'tv') return false
      return m?.original_language === langCode
    }).length
  }

  const getWatchlistCountForYearFilter = (filterKey) => {
    return watchlist.filter((m) => {
      if (scope === 'series' && m?.media_type === 'movie') return false
      if (scope !== 'series' && m?.media_type === 'tv') return false
      const yearStr = m?.release_date || m?.first_air_date ? (m.release_date || m.first_air_date).slice(0, 4) : ''
      const y = parseInt(yearStr, 10)
      if (isNaN(y)) return false
      if (filterKey === '2020-2023') return y >= 2020
      if (filterKey === '2010s') return y >= 2010 && y <= 2019
      if (filterKey === '2000s') return y >= 2000 && y <= 2009
      if (filterKey === '1990s') return y >= 1990 && y <= 1999
      if (filterKey === '1980s') return y >= 1980 && y <= 1989
      if (filterKey === 'pre-1980') return y < 1980
      return false
    }).length
  }

  const getWatchlistCountForGenre = (genreId) => {
    return watchlist.filter((m) => {
      if (scope === 'series' && m?.media_type === 'movie') return false
      if (scope !== 'series' && m?.media_type === 'tv') return false
      if (Array.isArray(m?.genre_ids)) return m.genre_ids.includes(genreId)
      if (Array.isArray(m?.genres)) return m.genres.some((g) => g.id === genreId || g === genreId)
      return false
    }).length
  }

  const uniqueLanguagesCount = new Set(
    watchlist
      .filter((m) => (scope === 'series' ? m?.media_type === 'tv' : m?.media_type !== 'tv'))
      .map((m) => m?.original_language)
      .filter(Boolean)
  ).size

  const handleExploreTerritory = (territory) => {
    const isSeries = scope === 'series'
    triggerNavigate?.({
      type: 'advanced-search',
      filters: {
        country: territory.countryCode,
        language: territory.languageCode,
        scope: scope,
      },
      passportContext: {
        category: isSeries && territory.tvName ? territory.tvName : territory.name,
        subtitle: isSeries ? (territory.tvTradition || territory.tvDesc || territory.tradition) : (territory.tradition || territory.description),
        flag: territory.flag,
        originTab: 'territories',
        originScope: scope,
        originId: territory.id,
      },
    })
  }

  const handleExploreDecade = (decade) => {
    const isSeries = scope === 'series'
    triggerNavigate?.({
      type: 'advanced-search',
      filters: {
        year: decade.yearFilter,
        scope: scope,
      },
      passportContext: {
        category: isSeries && decade.tvEraTitle ? `${decade.decadeLabel} (${decade.tvEraTitle})` : (decade.eraTitle || decade.decadeLabel),
        subtitle: isSeries ? (decade.tvDesc || decade.description) : (decade.subtitle || decade.description),
        flag: '⏳',
        originTab: 'decades',
        originScope: scope,
        originId: decade.id,
      },
    })
  }

  const handleExploreGenre = (genre) => {
    triggerNavigate?.({
      type: 'advanced-search',
      filters: {
        genre: String(genre.id),
        scope: scope,
      },
      passportContext: {
        category: genre.name,
        subtitle: genre.description,
        flag: scope === 'series' ? '📺' : '🎬',
        originTab: 'genres',
        originScope: scope,
        originId: String(genre.id),
      },
    })
  }

  return (
    <main className="sonara-passport-page" role="main">
      <div className="container-max">
        {/* Breadcrumb Back Link & Right-aligned Eyebrow */}
        <div className="passport-nav-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', marginBottom: '2rem' }}>
          <ReturnToSpotlightButton onClick={onBackToHome} />
          <div className="passport-status-pill section-eyebrow">
            <span className="section-eyebrow-dot" />
            <span className="section-eyebrow-text">
              {scope === 'series' ? 'GLOBAL TELEVISION ARCHIVE' : 'GLOBAL CINEMA ARCHIVE'}
            </span>
          </div>
        </div>

        {/* Hero Header */}
        <header className="passport-hero">
          <div className="passport-hero-lockup">
            <h1 className="passport-title">
              {scope === 'series' ? 'TELEVISION ' : 'CINEMA '}
              <span className="text-gradient-silver">PASSPORT</span>
            </h1>
            <p className="passport-subtitle">
              {scope === 'series'
                ? 'Your editorial compass to global television traditions. Explore series across sovereign nations, broadcast languages, historical decades, and seminal genres — with seamless entry points into verified television discovery archives.'
                : 'Your editorial compass to global film traditions. Explore cinema across sovereign nations, spoken languages, historical decades, and pioneering movements — with seamless entry points into verified cinema discovery archives.'
              }
            </p>
          </div>

          {/* Real Telemetry Overview */}
          <div className="passport-telemetry-banner">
            <div className="telemetry-card">
              <span className="telemetry-number">{watchlist.length}</span>
              <span className="telemetry-label">Bookmarked in Watchlist</span>
            </div>
            <div className="telemetry-divider" />
            <div className="telemetry-card">
              <span className="telemetry-number">{uniqueLanguagesCount}</span>
              <span className="telemetry-label">Languages Represented</span>
            </div>
            <div className="telemetry-divider" />
            <div className="telemetry-card">
              <span className="telemetry-number">{PASSPORT_TERRITORIES.length}</span>
              <span className="telemetry-label">Global Film Traditions</span>
            </div>
            <div className="telemetry-divider" />
            <div className="telemetry-card">
              <span className="telemetry-number">{PASSPORT_DECADES.length}</span>
              <span className="telemetry-label">Historical Film Eras</span>
            </div>
          </div>
        </header>

        {/* Category Navigation Tabs */}
        <div className="passport-tabs-bar" role="tablist" aria-label="Passport Sections">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'territories'}
            className={`passport-tab ${activeTab === 'territories' ? 'is-active' : ''}`}
            onClick={() => handleTabChange('territories')}
          >
            <span>Countries &amp; Regional Waves</span>
            <span className="passport-tab-count">{PASSPORT_TERRITORIES.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'decades'}
            className={`passport-tab ${activeTab === 'decades' ? 'is-active' : ''}`}
            onClick={() => handleTabChange('decades')}
          >
            <span>Decades &amp; Eras</span>
            <span className="passport-tab-count">{PASSPORT_DECADES.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'genres'}
            className={`passport-tab ${activeTab === 'genres' ? 'is-active' : ''}`}
            onClick={() => handleTabChange('genres')}
          >
            <span>{scope === 'series' ? 'Formats & Core Genres' : 'Movements & Core Genres'}</span>
            <span className="passport-tab-count">{(scope === 'series' ? PASSPORT_TV_GENRES : PASSPORT_GENRES).length}</span>
          </button>
        </div>

        {/* Section 1: Countries & Regional Waves */}
        {activeTab === 'territories' && (
          <section className="passport-section" aria-label="Countries & Regional Waves">
            <div className="passport-section-meta">
              <h2 className="passport-section-title">
                {scope === 'series' ? 'World Television Traditions' : 'World Cinema Traditions'}
              </h2>
              <p className="passport-section-desc">
                {scope === 'series'
                  ? 'Select a nation or regional television tradition to instantly explore its verified series catalog in Advanced Search with regional language filters pre-applied.'
                  : 'Select a nation or regional filmmaking tradition to instantly explore its verified catalog in Advanced Search with regional language filters pre-applied.'}
              </p>
            </div>

            <div className="territories-grid">
              {PASSPORT_TERRITORIES.map((territory) => {
                const count = getWatchlistCountForLanguage(territory.languageCode)
                return (
                  <article
                    key={territory.id}
                    id={`passport-item-${territory.id}`}
                    className="territory-card is-interactive"
                    role="button"
                    tabIndex={0}
                    onClick={() => handleExploreTerritory(territory)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        handleExploreTerritory(territory)
                      }
                    }}
                    aria-label={`Explore ${territory.name} cinema tradition`}
                  >
                    {/* Full-card artwork backdrop with balanced gradient scrim */}
                    <div className="territory-card-bg" aria-hidden="true">
                      {(() => {
                        const fallbackUrl = PASSPORT_TERRITORY_BACKDROPS[territory.id] || FALLBACK_PASSPORT_BACKDROP
                        const isResolved = resolvedSections[`${scope}:territories`]
                        const prefix = scope === 'series' ? 'tv_territory_' : 'territory_'
                        const scopeBackdrops = dynamicTerritoryBackdropsByScope[scope] || {}
                        const backdropUrl =
                          scopeBackdrops[territory.id] ||
                          getCachedBackdrop(`${prefix}${territory.id}`) ||
                          (isResolved ? fallbackUrl : null)
                        return backdropUrl ? (
                          <img
                            src={backdropUrl}
                            alt=""
                            loading="lazy"
                            className="territory-card-bg-img"
                            onError={(e) => {
                              if (e.currentTarget.src !== fallbackUrl) {
                                e.currentTarget.src = fallbackUrl
                              } else if (e.currentTarget.src !== FALLBACK_PASSPORT_BACKDROP) {
                                e.currentTarget.src = FALLBACK_PASSPORT_BACKDROP
                              }
                            }}
                          />
                        ) : null
                      })()}
                      <div className="territory-card-scrim" />
                    </div>

                    <div className="territory-card-header">
                      <div className="territory-flag-lockup">
                        <span className="territory-flag">{territory.flag}</span>
                        <div className="territory-name-block">
                          <h3 className="territory-name">
                            {scope === 'series' && territory.tvName ? territory.tvName : territory.name}
                          </h3>
                          <span className="territory-native">
                            {scope === 'series' && territory.tvNativeName ? territory.tvNativeName : territory.nativeName}
                          </span>
                        </div>
                      </div>
                      <span className="territory-code">{territory.countryCode}</span>
                    </div>

                    <div className="territory-tradition-tag">
                      {scope === 'series' && territory.tvTradition ? territory.tvTradition : territory.tradition}
                    </div>

                    <p className="territory-desc">
                      {scope === 'series' && territory.tvDesc ? territory.tvDesc : territory.description}
                    </p>

                    <div className="territory-auteurs">
                      <span className="auteurs-label">
                        {scope === 'series' ? 'Essential Series:' : 'Essential Auteurs:'}
                      </span>
                      <span className="auteurs-names">
                        {scope === 'series' && territory.tvAuteurs ? territory.tvAuteurs : territory.notableAuteurs}
                      </span>
                    </div>

                    <div className="territory-card-footer">
                      <div className="territory-progress-tag">
                        {count > 0 ? (
                          <span className="progress-stamped">
                            ✓ {count} {count === 1 ? 'title' : 'titles'} in watchlist
                          </span>
                        ) : (
                          <span className="progress-neutral">0 in watchlist • Ready to explore</span>
                        )}
                      </div>

                      <button
                        type="button"
                        className="btn btn-outline btn-sm territory-explore-btn"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleExploreTerritory(territory)
                        }}
                        aria-label={`Explore ${territory.name} catalog`}
                      >
                        <span>Explore Catalog</span>
                        <span aria-hidden="true">→</span>
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        )}

        {/* Section 2: Decades & Eras */}
        {activeTab === 'decades' && (
          <section className="passport-section" aria-label="Decades & Eras">
            <div className="passport-section-meta">
              <h2 className="passport-section-title">
                {scope === 'series' ? 'Television Eras & Golden Ages' : 'Cinema Through The Decades'}
              </h2>
              <p className="passport-section-desc">
                {scope === 'series'
                  ? 'Journey through the golden ages of broadcast, cable, and prestige streaming television.'
                  : 'Journey through the evolution of cinema history. Clicking any era opens Advanced Search with verified date boundaries applied.'}
              </p>
            </div>

            <div className="decades-grid">
              {PASSPORT_DECADES.map((decade) => {
                const count = getWatchlistCountForYearFilter(decade.yearFilter)
                return (
                  <article
                    key={decade.id}
                    id={`passport-item-${decade.id}`}
                    className="decade-card is-interactive"
                    role="button"
                    tabIndex={0}
                    onClick={() => handleExploreDecade(decade)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        handleExploreDecade(decade)
                      }
                    }}
                    aria-label={`Explore ${decade.decadeLabel} era`}
                  >
                    {/* Full-card artwork backdrop with balanced gradient scrim */}
                    <div className="decade-card-bg" aria-hidden="true">
                      {(() => {
                        const fallbackUrl = PASSPORT_DECADE_BACKDROPS[decade.id] || FALLBACK_PASSPORT_BACKDROP
                        const isResolved = resolvedSections[`${scope}:decades`]
                        const backdropUrl = dynamicDecadeBackdrops[decade.id] || (isResolved ? fallbackUrl : null)
                        return backdropUrl ? (
                          <img
                            src={backdropUrl}
                            alt=""
                            loading="lazy"
                            className="decade-card-bg-img"
                            onError={(e) => {
                              if (e.currentTarget.src !== fallbackUrl) {
                                e.currentTarget.src = fallbackUrl
                              } else if (e.currentTarget.src !== FALLBACK_PASSPORT_BACKDROP) {
                                e.currentTarget.src = FALLBACK_PASSPORT_BACKDROP
                              }
                            }}
                          />
                        ) : null
                      })()}
                      <div className="decade-card-scrim" />
                    </div>

                    <div className="decade-card-top">
                      <span className="decade-pill">{decade.decadeLabel}</span>
                      <span className="decade-years">{decade.years}</span>
                    </div>

                    <h3 className="decade-title">
                      {scope === 'series' && decade.tvEraTitle ? decade.tvEraTitle : decade.eraTitle}
                    </h3>
                    <p className="decade-desc">
                      {scope === 'series' && decade.tvDesc ? decade.tvDesc : decade.description}
                    </p>

                    <div className="decade-card-bottom">
                      <div className="decade-progress">
                        {count > 0 ? (
                          <span className="progress-stamped">
                            ✓ {count} {count === 1 ? 'title' : 'titles'} in watchlist
                          </span>
                        ) : (
                          <span className="progress-neutral">0 in watchlist • Ready to explore</span>
                        )}
                      </div>

                      <button
                        type="button"
                        className="btn btn-primary btn-sm decade-explore-btn"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleExploreDecade(decade)
                        }}
                        aria-label={`Explore ${decade.decadeLabel} in Advanced Search`}
                      >
                        <span>Explore Era</span>
                        <span aria-hidden="true">→</span>
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        )}

        {/* Section 3: Movements & Core Genres */}
        {activeTab === 'genres' && (
          <section className="passport-section" aria-label="Movements & Core Genres">
            <div className="passport-section-meta">
              <h2 className="passport-section-title">
                {scope === 'series' ? 'Television Formats & Core Genres' : 'Cinematic Movements & Genre Traditions'}
              </h2>
              <p className="passport-section-desc">
                {scope === 'series'
                  ? 'Dive deep into specific television formats and genres. Each card navigates directly to AfterFrame’s dedicated Television Genre Discovery archive.'
                  : 'Dive deep into specific cinematic languages. Each card navigates directly to AfterFrame’s dedicated Genre Discovery view.'}
              </p>
            </div>

            <div className="genres-grid">
              {(scope === 'series' ? PASSPORT_TV_GENRES : PASSPORT_GENRES).map((genre) => {
                const count = getWatchlistCountForGenre(genre.id)
                return (
                  <article
                    key={genre.id}
                    id={`passport-item-${genre.id}`}
                    className="genre-passport-card is-interactive"
                    role="button"
                    tabIndex={0}
                    onClick={() => handleExploreGenre(genre)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        handleExploreGenre(genre)
                      }
                    }}
                    aria-label={`Explore ${genre.name} in Genre Discovery`}
                  >
                    {/* Full-card artwork backdrop with balanced gradient scrim */}
                    <div className="genre-passport-card-bg" aria-hidden="true">
                      {(() => {
                        const fallbackUrl = scope === 'series'
                          ? (PASSPORT_TV_GENRE_BACKDROPS[genre.id] || FALLBACK_PASSPORT_BACKDROP)
                          : (PASSPORT_GENRE_BACKDROPS[genre.id] || FALLBACK_PASSPORT_BACKDROP)
                        const isResolved = resolvedSections[`${scope}:genres`]
                        const scopeBackdrops = dynamicGenreBackdropsByScope[scope] || {}
                        const cachedUrl =
                          scope === 'series'
                            ? getCachedBackdrop(`tv_genre_${genre.id}`)
                            : getCachedBackdrop(`movement_${genre.id}`) || getCachedBackdrop(`genre_${genre.id}`)
                        const backdropUrl =
                          scopeBackdrops[genre.id] ||
                          cachedUrl ||
                          (isResolved ? fallbackUrl : null)
                        return backdropUrl ? (
                          <img
                            src={backdropUrl}
                            alt=""
                            loading="lazy"
                            className="genre-passport-card-bg-img"
                            onError={(e) => {
                              if (e.currentTarget.src !== fallbackUrl) {
                                e.currentTarget.src = fallbackUrl
                              } else if (e.currentTarget.src !== FALLBACK_PASSPORT_BACKDROP) {
                                e.currentTarget.src = FALLBACK_PASSPORT_BACKDROP
                              }
                            }}
                          />
                        ) : null
                      })()}
                      <div className="genre-passport-card-scrim" />
                    </div>

                    <div className="genre-card-badge">{genre.kicker}</div>
                    <h3 className="genre-card-name">{genre.name}</h3>
                    <p className="genre-card-desc">{genre.description}</p>

                    <div className="genre-card-bottom">
                      <div className="genre-progress">
                        {count > 0 ? (
                          <span className="progress-stamped">
                            ✓ {count} {count === 1 ? 'title' : 'titles'} in watchlist
                          </span>
                        ) : (
                          <span className="progress-neutral">0 in watchlist • Ready to explore</span>
                        )}
                      </div>

                      <button
                        type="button"
                        className="btn btn-outline btn-sm genre-explore-btn"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleExploreGenre(genre)
                        }}
                        aria-label={`Explore ${genre.name} in Genre Discovery`}
                      >
                        <span>Open Genre</span>
                        <span aria-hidden="true">→</span>
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        )}
      </div>
    </main>
  )
}
