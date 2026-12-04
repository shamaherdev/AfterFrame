/**
 * AfterFrame — Cinematic Scene Stills Selection & Deduplication Pipeline
 * 
 * Strict filtering rules:
 * - Exact path duplicates: normalized TMDB file paths (strips slashes, query params, case-insensitive)
 * - Portrait poster assets: aspect_ratio < 1.2 or height > width
 * - Ultra-wide marketing banners: aspect_ratio > 2.8
 * - Matches against the movie/series main poster path
 * - Non-landscape images or invalid file paths
 * 
 * Deduplication applies across the ENTIRE collection before preview selection,
 * gallery rendering, counting, and pagination.
 * 
 * Note on near-duplicates:
 * Exact normalized path deduplication is applied deterministically across the whole
 * collection without introducing heavyweight dependencies or blocking main-thread canvas
 * operations (TMDB CDN also disallows cross-origin canvas pixel reading).
 */

/**
 * Normalizes TMDB image file_path for reliable deduplication.
 * Strips leading/trailing slashes, query strings, and whitespace, lowercases path for key comparison.
 * 
 * @param {string} filePath - Raw TMDB image path
 * @returns {string} Normalized path string
 */
export function normalizeImagePath(filePath) {
  if (!filePath || typeof filePath !== 'string') return ''
  const trimmed = filePath.trim()
  if (!trimmed || trimmed === 'null' || trimmed === 'undefined' || trimmed === 'N/A') return ''
  // Strip query params and hash fragments if present, then normalize slashes and lowercase
  const clean = trimmed.split('?')[0].split('#')[0]
  return clean.replace(/^\/+|\/+$/g, '').toLowerCase()
}

/**
 * Validates whether an image candidate is a suitable landscape cinematic scene still.
 * Rejects portrait posters, extreme banners, matching title posters, and invalid data.
 * 
 * @param {Object} img - TMDB image object
 * @param {string|null} posterPath - Title poster path to avoid duplicating title artwork
 * @returns {boolean} True if candidate is an eligible landscape scene still
 */
export function isEligibleSceneStill(img, posterPath = null) {
  if (!img || typeof img.file_path !== 'string') return false
  const cleanPath = img.file_path.trim()
  if (!cleanPath || cleanPath === 'null' || cleanPath === 'undefined') return false

  // 1. Exclude matching title poster
  if (posterPath) {
    const normImg = normalizeImagePath(cleanPath)
    const normPoster = normalizeImagePath(posterPath)
    if (normImg && normPoster && normImg === normPoster) {
      return false
    }
  }

  // 2. Aspect ratio inspection (when provided by TMDB)
  // Cinematic landscape ratios typically range from 1.33:1 (Academy) to 2.40:1 (Scope) and 2.76:1 (Ultra Panavision).
  // Posters are ~0.67 (2:3). Extreme horizontal banner ads are > 2.8.
  if (typeof img.aspect_ratio === 'number' && !isNaN(img.aspect_ratio) && img.aspect_ratio > 0) {
    if (img.aspect_ratio < 1.2 || img.aspect_ratio > 2.8) {
      return false
    }
  }

  // 3. Pixel dimensions inspection (when provided by TMDB)
  if (typeof img.width === 'number' && typeof img.height === 'number' && img.width > 0 && img.height > 0) {
    // Strictly reject portrait-oriented assets (height > width)
    if (img.height > img.width) {
      return false
    }
    const ratio = img.width / img.height
    if (ratio < 1.2 || ratio > 2.8) {
      return false
    }
  }

  return true
}

/**
 * Deduplicates and filters raw image collection into eligible, unique landscape scene stills.
 * Applies across the entire collection so preview, remaining counts, and full gallery stay 100% consistent.
 * Preserves the first valid instance of any duplicated image path.
 * Excludes active modal hero backdrop so the same image is not repeated in the stills gallery.
 * 
 * @param {Array} rawImages - Raw backdrop/image objects from TMDB
 * @param {string|null} posterPath - Main poster path to exclude
 * @param {string|null} backdropPath - Active hero/modal backdrop path to exclude from repeating
 * @returns {Array} Deduplicated, eligible landscape scene stills sorted by quality and language neutrality
 */
export function filterEligibleStills(rawImages = [], posterPath = null, backdropPath = null) {
  if (!Array.isArray(rawImages)) return []

  // In TMDB, backdrops with iso_639_1 (e.g. 'en', 'ko', 'zh', 'ar') are localized promotional title cards / posters
  // with text logos stamped on top of scene frames.
  // Genuine photographic scene stills are textless (iso_639_1 is null or empty).
  // When textless stills exist, exclude the language-tagged title artwork so that redundant title cards
  // and duplicate frames with text overlaid do not pollute the gallery or preview.
  const hasTextless = rawImages.some(
    (img) => img && !img.iso_639_1 && isEligibleSceneStill(img, posterPath)
  )

  const normBackdrop = normalizeImagePath(backdropPath)
  const seenPaths = new Set()
  const seenSignatures = new Set()
  const eligible = []
  let backdropMatch = null

  for (const img of rawImages) {
    if (!isEligibleSceneStill(img, posterPath)) continue

    // If authentic textless scene stills exist, exclude promotional title artwork
    if (hasTextless && img.iso_639_1) {
      continue
    }

    const norm = normalizeImagePath(img.file_path)
    if (!norm || seenPaths.has(norm)) continue
    seenPaths.add(norm)

    // Exclude the active hero/modal backdrop if other scene stills exist
    if (normBackdrop && norm === normBackdrop) {
      backdropMatch = img
      continue
    }

    // Deduplicate identical re-uploads: same width, height, aspect ratio, and vote score
    if (img.width && img.height && img.vote_count !== undefined) {
      const sig = `${img.width}x${img.height}_${(img.aspect_ratio || 0).toFixed(3)}_${img.vote_count}_${(img.vote_average || 0).toFixed(2)}`
      if (seenSignatures.has(sig)) {
        continue
      }
      seenSignatures.add(sig)
    }

    eligible.push(img)
  }

  // Fallback: If excluding the backdrop left the gallery empty, restore it so we never present a blank gallery
  if (eligible.length === 0 && backdropMatch) {
    eligible.push(backdropMatch)
  }

  // Prioritize language-neutral scene frames (iso_639_1 is null or empty)
  // and sort by quality score (vote_count * vote_average)
  return eligible.sort((a, b) => {
    const aNeutral = !a.iso_639_1
    const bNeutral = !b.iso_639_1
    if (aNeutral && !bNeutral) return -1
    if (!aNeutral && bNeutral) return 1

    const aScore = (a.vote_count || 0) * (a.vote_average || 0)
    const bScore = (b.vote_count || 0) * (b.vote_average || 0)
    return bScore - aScore
  })
}

/**
 * Curates a diverse, visually varied preview selection from eligible scene stills.
 * Takes up to targetCount distinct stills from the eligible collection.
 * 
 * @param {Array} eligibleStills - Deduplicated, eligible landscape scene stills
 * @param {number} targetCount - Target number of preview frames (typically 5 or 6)
 * @returns {Array} Curated preview stills
 */
export function curatePreviewStills(eligibleStills = [], targetCount = 6) {
  if (!Array.isArray(eligibleStills) || eligibleStills.length === 0 || targetCount <= 0) {
    return []
  }

  if (eligibleStills.length <= targetCount) {
    return [...eligibleStills]
  }

  const selected = []
  const usedIndices = new Set()

  // 1. Take highest rated hero frame
  selected.push(eligibleStills[0])
  usedIndices.add(0)

  // 2. Select diverse frames across the collection to avoid grouping identical consecutive shots
  const remainingNeeded = targetCount - 1
  const step = Math.max(1, Math.floor(eligibleStills.length / (remainingNeeded + 1)))

  for (let i = 1; i <= remainingNeeded; i++) {
    const candidateIdx = Math.min(i * step, eligibleStills.length - 1)
    if (!usedIndices.has(candidateIdx)) {
      selected.push(eligibleStills[candidateIdx])
      usedIndices.add(candidateIdx)
    }
  }

  // 3. Backfill any open slots from remaining eligible stills in order
  for (let i = 0; i < eligibleStills.length && selected.length < targetCount; i++) {
    if (!usedIndices.has(i)) {
      selected.push(eligibleStills[i])
      usedIndices.add(i)
    }
  }

  return selected
}
