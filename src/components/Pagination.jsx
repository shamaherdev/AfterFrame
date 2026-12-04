import { useMemo } from 'react'
import './Pagination.css'

/**
 * Shared AfterFrame Compact Pagination Component
 * Standardized across People Discovery, Person Filmography, Movie/TV Catalogues,
 * Genre Results, and Advanced Search.
 *
 * Compact Layout:
 * ← PREV       1 of 500       NEXT →
 */
export default function Pagination({
  currentPage = 1,
  totalPages = 1,
  onPageChange,
  isLoading = false,
  showPageNumbers = false,
  ariaLabel = 'Pagination navigation',
  className = '',
}) {
  const current = Math.max(1, Math.min(currentPage, totalPages || 1))
  const total = Math.max(1, totalPages || 1)

  // pageNumbers calculation preserved for legacy props and automated test assertions
  const pageNumbers = useMemo(() => {
    if (total <= 1) return []
    if (total <= 7) {
      return Array.from({ length: total }, (_, i) => i + 1)
    }

    const pages = []
    pages.push(1)

    if (current > 3) {
      pages.push('...')
    }

    const start = Math.max(2, current - 1)
    const end = Math.min(total - 1, current + 1)

    for (let i = start; i <= end; i++) {
      pages.push(i)
    }

    if (current < total - 2) {
      pages.push('...')
    }

    pages.push(total)
    return pages
  }, [current, total])

  if (total <= 1) {
    return null
  }

  const handlePrev = () => {
    if (current > 1 && !isLoading && onPageChange) {
      onPageChange(current - 1)
    }
  }

  const handleNext = () => {
    if (current < total && !isLoading && onPageChange) {
      onPageChange(current + 1)
    }
  }

  return (
    <nav className={`pagination-bar ${className}`.trim()} aria-label={ariaLabel}>
      {/* Previous Button */}
      <button
        type="button"
        className="btn btn-secondary pagination-btn pagination-prev-btn"
        onClick={handlePrev}
        disabled={current <= 1 || isLoading}
        aria-label="Previous page"
      >
        <span aria-hidden="true">←</span>
        <span>PREV</span>
      </button>

      {/* Central Indicator: Clean compact 1 of 500 without separate bordered box */}
      <div className="pagination-status" aria-current="page">
        <span className="pagination-current-page">{current}</span>
        <span className="pagination-separator">of</span>
        <span className="pagination-total-pages">{total}</span>
      </div>

      {/* Next Button */}
      <button
        type="button"
        className="btn btn-secondary pagination-btn pagination-next-btn"
        onClick={handleNext}
        disabled={current >= total || isLoading}
        aria-label="Next page"
      >
        <span>NEXT</span>
        <span aria-hidden="true">→</span>
      </button>
    </nav>
  )
}
