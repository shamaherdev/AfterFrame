/**
 * Shared Date Formatting Utility for AfterFrame
 * Enforces uniform presentation format across all pages: DD-MM-YYYY (e.g. "10-09-2026")
 *
 * Rules:
 * - Uses two-digit day and month values.
 * - Never displays ISO-formatted dates (YYYY-MM-DD) directly in the UI.
 * - Handles partial dates gracefully without inventing missing month or day (e.g. "2026" -> "2026", "2026-09" -> "09-2026").
 * - Returns '—' for missing, null, undefined, or invalid inputs.
 */
export function formatReleaseDate(dateInput) {
  if (!dateInput) return '—'

  const raw = String(dateInput).trim()
  if (!raw) return '—'

  // Standard TMDB ISO format: YYYY-MM-DD
  const fullMatch = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (fullMatch) {
    const [, year, month, day] = fullMatch
    const dd = day.padStart(2, '0')
    const mm = month.padStart(2, '0')
    return `${dd}-${mm}-${year}`
  }

  // Partial YYYY-MM (e.g. festivals/announced releases)
  const monthYearMatch = raw.match(/^(\d{4})-(\d{1,2})$/)
  if (monthYearMatch) {
    const [, year, month] = monthYearMatch
    const mm = month.padStart(2, '0')
    return `${mm}-${year}`
  }

  // 4-digit year only
  const yearMatch = raw.match(/^(\d{4})$/)
  if (yearMatch) {
    return yearMatch[1]
  }

  // If already in DD-MM-YYYY
  const dmyMatch = raw.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/)
  if (dmyMatch) {
    const [, day, month, year] = dmyMatch
    return `${day.padStart(2, '0')}-${month.padStart(2, '0')}-${year}`
  }

  // Fallback for valid Date strings without UTC shift
  const parsed = new Date(raw)
  if (!isNaN(parsed.getTime())) {
    const yyyy = parsed.getFullYear()
    const mm = String(parsed.getMonth() + 1).padStart(2, '0')
    const dd = String(parsed.getDate()).padStart(2, '0')
    return `${dd}-${mm}-${yyyy}`
  }

  return '—'
}

export function formatDateDDMMYYYY(dateInput) {
  return formatReleaseDate(dateInput)
}

/**
 * Returns today's calendar date as YYYY-MM-DD anchored to Indian Standard Time (UTC+5:30).
 * Prevents timezone offset shifts where UTC is up to 5.5 hours behind IST.
 */
export function getTodayIST() {
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000
  const nowIST = new Date(Date.now() + IST_OFFSET_MS)
  return nowIST.toISOString().slice(0, 10)
}

