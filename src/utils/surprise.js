// Utility helpers & Mood configurations for Surprise Me discovery feature

export const MOODS = [
  { id: 'all', label: 'All Moods', desc: 'Any mood or style' },
  { id: 'feel-good', label: 'Feel-good', desc: 'Uplifting comedy, animation & heartwarming journeys', genreId: 35, tvGenreId: 35, minRating: 6.5 },
  { id: 'mind-bending', label: 'Mind-bending', desc: 'Puzzles, mysteries & cerebral sci-fi', genreId: 9648, tvGenreId: 9648, minRating: 6.8 },
  { id: 'high-energy', label: 'High-energy', desc: 'Kinetic pacing, choreography & epic spectacle', genreId: 28, tvGenreId: 10759, minRating: 6.0 },
  { id: 'dark-intense', label: 'Dark and intense', desc: 'Atmospheric crime, noir & visceral thrillers', genreId: 53, tvGenreId: 80, minRating: 6.5 },
  { id: 'romantic', label: 'Romantic', desc: 'Passionate romance & poignant drama', genreId: 10749, tvGenreId: 18, minRating: 6.5 },
  { id: 'emotional', label: 'Emotional', desc: 'Heartfelt human drama & poignant, moving narratives', genreId: 18, tvGenreId: 18, minRating: 6.8 },
  { id: 'family-night', label: 'Family night', desc: 'Engaging cinema for every generation', genreId: 10751, tvGenreId: 10751, minRating: 6.5 },
  { id: 'adventure', label: 'Adventure', desc: 'Expansive quests, epic journeys & intrepid exploration', genreId: 12, tvGenreId: 10759, minRating: 6.2 },
  { id: 'thought-provoking', label: 'Thought-provoking', desc: 'Existential depth, ethical dilemmas & auteur vision', genreId: 18, tvGenreId: 18, minRating: 7.0 },
]

/**
 * Transparent keyword and preference parser for user natural-language mood descriptions.
 * Detects common themes, sentiments, and cinematic styles without external AI APIs.
 * Returns mapped TMDB-supported discovery hints or null if unrecognized.
 */
export function parseMoodDescription(description = '', mediaType = 'movie') {
  if (!description || typeof description !== 'string') return null
  const text = description.toLowerCase().trim()
  if (text.length < 3) return null

  const isTV = mediaType === 'tv'
  const matches = []
  let mappedGenreId = null
  let minRating = null

  // Romance / Love Story
  if (/love|romanc|dating|relationship|innocent love|couple|sweetheart|romantic/i.test(text)) {
    matches.push('Romance')
    mappedGenreId = mappedGenreId || (isTV ? 18 : 10749)
    minRating = Math.max(minRating || 0, 6.4)
  }

  // Emotional / Heartfelt / Tears
  if (/emotion|tear|cry|sad|heartfelt|touching|grief|moving|poignant|tearjerker/i.test(text)) {
    matches.push('Emotional Drama')
    mappedGenreId = mappedGenreId || 18
    minRating = Math.max(minRating || 0, 6.8)
  }

  // Mind-bending / Twist / Mystery
  if (/mind.?bend|twist|puzzle|mystery|cerebral|inception|surreal|reality/i.test(text)) {
    matches.push('Mystery / Mind-bending')
    mappedGenreId = mappedGenreId || (isTV ? 9648 : 9648)
    minRating = Math.max(minRating || 0, 6.8)
  }

  // High-Energy / Action / Spectacle
  if (/high.?energy|action|explos|adrenaline|chase|fight|kung fu|kinetic|fast.?paced/i.test(text)) {
    matches.push('High-energy Action')
    mappedGenreId = mappedGenreId || (isTV ? 10759 : 28)
    minRating = Math.max(minRating || 0, 6.0)
  }

  // Dark & Intense / Noir / Thriller / Horror
  if (/dark|intense|scary|horror|creepy|spooky|dread|crime|noir|gritty|murder|blood/i.test(text)) {
    matches.push('Dark & Intense')
    const darkGenre = isTV ? 80 : (/horror|scary|creepy|spooky|ghost/i.test(text) ? 27 : 53)
    mappedGenreId = mappedGenreId || darkGenre
    minRating = Math.max(minRating || 0, 6.2)
  }

  // Feel-good / Comforting / Wholesome / Comedy
  if (/feel.?good|comfort|uplift|wholesome|funny|comedy|laugh|cheer|warm/i.test(text)) {
    matches.push('Feel-good / Comfort')
    mappedGenreId = mappedGenreId || 35
    minRating = Math.max(minRating || 0, 6.3)
  }

  // Adventure / Quest
  if (/adventure|quest|journey|explore|expedition|treasure|travel/i.test(text)) {
    matches.push('Adventure')
    mappedGenreId = mappedGenreId || (isTV ? 10759 : 12)
    minRating = Math.max(minRating || 0, 6.2)
  }

  // Sci-Fi / Cosmos / Future
  if (/sci.?fi|science fiction|space|cosmos|alien|future|cyberpunk|dystop/i.test(text)) {
    matches.push('Sci-Fi')
    mappedGenreId = mappedGenreId || (isTV ? 10765 : 878)
    minRating = Math.max(minRating || 0, 6.5)
  }

  // Thought-provoking / Philosophical
  if (/thought.?provoking|philosoph|existential|deep|intellectual|meaning of life/i.test(text)) {
    matches.push('Thought-provoking')
    mappedGenreId = mappedGenreId || 18
    minRating = Math.max(minRating || 0, 7.0)
  }

  if (matches.length === 0) return null

  return {
    matchedThemes: matches,
    suggestedGenreId: mappedGenreId,
    minRating: minRating || undefined,
  }
}

/**
 * Selects an eligible movie from a pool, excluding current movie and recently seen titles.
 * Resets history if all movies in pool have been seen.
 */
export function pickRandomDiscoveryMovie(pool = [], excludeId = null, seenSet = new Set()) {
  if (!Array.isArray(pool) || pool.length === 0) return null

  // Eligible pool excluding current and previously seen
  let available = pool.filter((m) => {
    if (!m) return false
    const id = m.id || m.imdbID
    return id !== excludeId && !seenSet.has(id)
  })

  // If all eligible movies were seen, reset history except the currently displayed movie
  if (available.length === 0) {
    seenSet.clear()
    available = pool.filter((m) => {
      if (!m) return false
      const id = m.id || m.imdbID
      return id !== excludeId
    })
  }

  // Fallback if still empty (e.g. pool has only 1 movie)
  if (available.length === 0) {
    available = pool.filter(Boolean)
  }

  if (available.length === 0) return null

  const randomIndex = Math.floor(Math.random() * available.length)
  const picked = available[randomIndex]
  if (picked) {
    const pickedId = picked.id || picked.imdbID
    if (pickedId) {
      seenSet.add(pickedId)
    }
  }

  return picked
}
