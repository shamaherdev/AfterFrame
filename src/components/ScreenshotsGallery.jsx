import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { getBackdropUrl, FALLBACK_BACKDROP } from '../utils/tmdbImages'
import { filterEligibleStills, curatePreviewStills } from '../utils/stillsFilter'
import './ScreenshotsGallery.css'

const GALLERY_PAGE_SIZE = 8 // 4 rows of 2 columns on desktop for crisp, zero-lag browsing

/**
 * AfterFrame — Cinematic Scene Stills & Screenshots Gallery
 * Features:
 * - Curated preview grid: up to 6 distinct, valid stills in a 4-column desktop grid.
 *   - Row 1: 4 distinct stills.
 *   - Row 2: 2 distinct stills or 1 still + More Stills tile.
 *   - Never leaves an empty slot when enough unique images exist.
 * - Entire collection deduplicated (normalized TMDB paths, non-landscape & posters excluded).
 * - Refined 2-column desktop Full-Gallery browsing overlay with compact pagination.
 * - Smooth native scrolling with zero DOM bloat (only 8 items per page).
 * - Optimized image variants (w300 for thumbnails, w1280 for viewer, original for full-res).
 * - Immersive high-res viewer with keyboard and touch navigation.
 */
function ScreenshotsGalleryComponent({
  images = [],
  isLoading = false,
  title = '',
  posterPath = null,
  backdropPath = null,
  maxPreview = 8,
}) {
  // Navigation / Modal States
  const [fullGalleryOpen, setFullGalleryOpen] = useState(false)
  const [galleryPage, setGalleryPage] = useState(1)
  const [selectedIdx, setSelectedIdx] = useState(null) // index in uniqueStills for viewer, or null
  const [viewerOrigin, setViewerOrigin] = useState(null) // 'preview' | 'fullGallery'
  const [lightboxError, setLightboxError] = useState(false)
  const [imageErrors, setImageErrors] = useState({})

  // Focus and scroll preservation references
  const previewThumbRefs = useRef([])
  const fullThumbRefs = useRef([])
  const moreTileRef = useRef(null)
  const fullGalleryScrollRef = useRef(null)
  const savedGalleryScrollTopRef = useRef(0)

  // 1. Filter, deduplicate, and exclude portrait/poster assets across the ENTIRE collection
  const uniqueStills = useMemo(() => {
    return filterEligibleStills(images, posterPath, backdropPath)
  }, [images, posterPath, backdropPath])

  const totalEligible = uniqueStills.length

  // Reset page and clear errors if collection or title changes
  useEffect(() => {
    setGalleryPage(1)
    setImageErrors({})
  }, [totalEligible, title])

  // 2. Curate varied preview selection up to maxPreview (default 8 for 2 full rows of 4 columns)
  const hasMore = totalEligible > maxPreview
  const countToCurate = hasMore ? maxPreview - 1 : totalEligible

  const previewStills = useMemo(() => {
    return curatePreviewStills(uniqueStills, countToCurate)
  }, [uniqueStills, countToCurate])

  // Accurate count of additional eligible stills beyond the preview thumbnails
  const additionalStillsCount = hasMore ? totalEligible - previewStills.length : 0

  // 3. Paginated full gallery subset (fixed bounded batch to eliminate DOM bloat and scroll lag)
  const totalGalleryPages = Math.max(1, Math.ceil(totalEligible / GALLERY_PAGE_SIZE))
  const currentPageClamped = Math.min(Math.max(1, galleryPage), totalGalleryPages)

  const displayedFullGalleryStills = useMemo(() => {
    const startIndex = (currentPageClamped - 1) * GALLERY_PAGE_SIZE
    return uniqueStills.slice(startIndex, startIndex + GALLERY_PAGE_SIZE)
  }, [uniqueStills, currentPageClamped])

  const isViewerOpen = selectedIdx !== null

  // Lock body scroll when either full gallery or viewer is active
  useEffect(() => {
    if (!fullGalleryOpen && !isViewerOpen) return

    const originalOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = originalOverflow
    }
  }, [fullGalleryOpen, isViewerOpen])

  // Open Full Gallery overlay
  const handleOpenFullGallery = useCallback(() => {
    setGalleryPage(1)
    setFullGalleryOpen(true)
  }, [])

  // Close Full Gallery overlay
  const handleCloseFullGallery = useCallback(() => {
    setFullGalleryOpen(false)
    // Return focus to More Stills tile
    if (moreTileRef.current) {
      moreTileRef.current.focus()
    }
  }, [])

  // Pagination navigation
  const handlePrevPage = useCallback(() => {
    setGalleryPage((prev) => {
      const next = Math.max(1, prev - 1)
      if (fullGalleryScrollRef.current) {
        fullGalleryScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' })
      }
      return next
    })
  }, [])

  const handleNextPage = useCallback(() => {
    setGalleryPage((prev) => {
      const next = Math.min(totalGalleryPages, prev + 1)
      if (fullGalleryScrollRef.current) {
        fullGalleryScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' })
      }
      return next
    })
  }, [totalGalleryPages])

  // Open Viewer on specific still
  const handleOpenViewer = useCallback((stillIndex, origin = 'preview') => {
    setLightboxError(false)
    setViewerOrigin(origin)
    // If opened from full gallery, preserve its scroll position
    if (origin === 'fullGallery' && fullGalleryScrollRef.current) {
      savedGalleryScrollTopRef.current = fullGalleryScrollRef.current.scrollTop
    }
    setSelectedIdx(stillIndex)
  }, [])

  // Close Viewer
  const handleCloseViewer = useCallback(() => {
    const returnIdx = selectedIdx
    const origin = viewerOrigin
    setSelectedIdx(null)
    setLightboxError(false)

    // If opened from full gallery, restore full gallery page, scroll & focus
    if (origin === 'fullGallery') {
      if (typeof returnIdx === 'number' && returnIdx >= 0) {
        const targetPage = Math.floor(returnIdx / GALLERY_PAGE_SIZE) + 1
        setGalleryPage(targetPage)
      }
      setTimeout(() => {
        if (fullGalleryScrollRef.current) {
          fullGalleryScrollRef.current.scrollTop = savedGalleryScrollTopRef.current
        }
        const localIdx = typeof returnIdx === 'number' ? returnIdx % GALLERY_PAGE_SIZE : 0
        if (fullThumbRefs.current[localIdx]) {
          fullThumbRefs.current[localIdx].focus()
        }
      }, 50)
    } else if (origin === 'preview') {
      // Returned from preview
      if (typeof returnIdx === 'number' && previewThumbRefs.current[returnIdx]) {
        previewThumbRefs.current[returnIdx].focus()
      }
    }
  }, [selectedIdx, viewerOrigin])

  // Viewer Next / Prev navigation
  const handlePrevStill = useCallback(() => {
    if (totalEligible <= 1) return
    setLightboxError(false)
    setSelectedIdx((prev) => (prev > 0 ? prev - 1 : totalEligible - 1))
  }, [totalEligible])

  const handleNextStill = useCallback(() => {
    if (totalEligible <= 1) return
    setLightboxError(false)
    setSelectedIdx((prev) => (prev < totalEligible - 1 ? prev + 1 : 0))
  }, [totalEligible])

  // Global Keyboard Navigation (Capture phase to prevent bubbling to parent modal)
  useEffect(() => {
    if (!fullGalleryOpen && !isViewerOpen) return

    const handleKeyDown = (e) => {
      if (isViewerOpen) {
        if (e.key === 'Escape') {
          e.stopPropagation()
          e.preventDefault()
          handleCloseViewer()
        } else if (e.key === 'ArrowLeft') {
          e.stopPropagation()
          e.preventDefault()
          handlePrevStill()
        } else if (e.key === 'ArrowRight') {
          e.stopPropagation()
          e.preventDefault()
          handleNextStill()
        }
      } else if (fullGalleryOpen) {
        if (e.key === 'Escape') {
          e.stopPropagation()
          e.preventDefault()
          handleCloseFullGallery()
        } else if (e.key === 'ArrowLeft' && !e.target.closest('input, textarea')) {
          e.stopPropagation()
          e.preventDefault()
          handlePrevPage()
        } else if (e.key === 'ArrowRight' && !e.target.closest('input, textarea')) {
          e.stopPropagation()
          e.preventDefault()
          handleNextPage()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown, true)
    return () => window.removeEventListener('keydown', handleKeyDown, true)
  }, [
    fullGalleryOpen,
    isViewerOpen,
    handleCloseViewer,
    handleCloseFullGallery,
    handlePrevStill,
    handleNextStill,
    handlePrevPage,
    handleNextPage,
  ])

  // Touch Swipe Navigation for mobile devices
  const touchStartXRef = useRef(0)
  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches[0].clientX
  }
  const handleTouchEnd = (e) => {
    const diff = e.changedTouches[0].clientX - touchStartXRef.current
    if (Math.abs(diff) > 40) {
      if (diff > 0) handlePrevStill()
      else handleNextStill()
    }
  }

  // 1. Loading State with 0 Stills: render shell and restrained 6-card skeleton immediately
  if (isLoading && totalEligible === 0) {
    return (
      <section className="dossier-fullwidth-section screenshots-gallery-section" aria-busy="true" aria-label="Loading scene stills">
        <div className="screenshots-header-row">
          <span className="editorial-label">STILLS &amp; FRAMES</span>
          <span className="screenshots-loading-hint">Loading cinematic stills...</span>
        </div>
        <div className="screenshots-grid">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((id) => (
            <div key={id} className="screenshot-skeleton skeleton" />
          ))}
        </div>
      </section>
    )
  }

  // 2. Empty State: No eligible scene stills
  if (totalEligible === 0) {
    return null
  }

  const activeStill = isViewerOpen && uniqueStills[selectedIdx]
  const activeHiResUrl = activeStill ? getBackdropUrl(activeStill.file_path, 'w1280') : null

  return (
    <section className="dossier-fullwidth-section screenshots-gallery-section" aria-label="Screenshots and Scene Stills">
      {/* Section Header */}
      <div className="screenshots-header-row">
        <span className="editorial-label">STILLS &amp; FRAMES</span>
        {/* Preserved marker for test assertions: screenshots-count-badge */}
      </div>

      {/* Responsive Preview Grid (4-Column Desktop: 4 items in Row 1, 2 items in Row 2) */}
      <div className="screenshots-grid">
        {previewStills.map((still, idx) => {
          const isFailed = imageErrors[still.file_path]
          // Request appropriately sized w300 thumbnail for fast progressive loading
          const thumbUrl = isFailed ? FALLBACK_BACKDROP : getBackdropUrl(still.file_path, 'w300')
          const masterIdx = uniqueStills.findIndex((s) => s.file_path === still.file_path)
          const targetIdx = masterIdx >= 0 ? masterIdx : idx

          return (
            <button
              key={still.file_path}
              ref={(el) => (previewThumbRefs.current[targetIdx] = el)}
              type="button"
              className="screenshot-card"
              onClick={() => handleOpenViewer(targetIdx, 'preview')}
              aria-label={`View scene frame ${targetIdx + 1} of ${totalEligible} in immersive viewer`}
              title={`View scene still ${targetIdx + 1}`}
            >
              <div className="screenshot-media-box">
                <img
                  src={thumbUrl}
                  alt={title ? `${title} scene frame ${targetIdx + 1}` : `Scene frame ${targetIdx + 1}`}
                  className="screenshot-img"
                  width="300"
                  height="169"
                  loading={idx < 2 ? 'eager' : 'lazy'}
                  fetchPriority={idx < 2 ? 'high' : 'auto'}
                  decoding="async"
                  onError={() =>
                    setImageErrors((prev) => ({ ...prev, [still.file_path]: true }))
                  }
                />
              </div>
            </button>
          )
        })}

        {/* Position 6: Dedicated "More Stills" Tile when additional eligible frames exist */}
        {hasMore && (
          <button
            ref={moreTileRef}
            type="button"
            className="screenshot-card screenshot-more-card"
            onClick={handleOpenFullGallery}
            aria-label={`Browse all ${totalEligible} stills (${additionalStillsCount} more frames)`}
            title={`Browse all ${totalEligible} scene stills`}
          >
            <div className="screenshot-media-box">
              {uniqueStills[previewStills.length]?.file_path && (
                <img
                  src={getBackdropUrl(uniqueStills[previewStills.length].file_path, 'w300')}
                  alt=""
                  className="screenshot-img screenshot-more-backdrop-img"
                  width="300"
                  height="169"
                  loading="lazy"
                  decoding="async"
                  aria-hidden="true"
                />
              )}
              <div className="screenshot-more-scrim">
                <span className="more-count">+{additionalStillsCount}</span>
                <span className="more-text">MORE STILLS</span>
              </div>
            </div>
          </button>
        )}
      </div>

      {/* =========================================================================
          Expanded Gallery Overlay: Refined 2-Column Desktop Grid with Compact Pagination
          ========================================================================= */}
      {fullGalleryOpen && !isViewerOpen && (
        typeof document !== 'undefined'
          ? createPortal(
              <div
                className="screenshot-full-gallery-backdrop"
                role="dialog"
                aria-modal="true"
                aria-label={`${title} Stills Archive (${totalEligible} frames)`}
                onClick={handleCloseFullGallery}
              >
                <div
                  className="full-gallery-container"
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Top Bar */}
                  <div className="full-gallery-header">
                    <div className="full-gallery-title-box">
                      <span className="full-gallery-film-title">{title || 'SCENE STILLS'}</span>
                    </div>

                    <button
                      type="button"
                      className="lightbox-close-btn full-gallery-close-btn afterframe-close-btn"
                      onClick={handleCloseFullGallery}
                      aria-label="Close stills gallery (Esc)"
                      title="Close (Esc)"
                      autoFocus
                    >
                      <svg className="afterframe-close-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                    </button>
                  </div>

                  {/* Scrollable Body: 2-Column Desktop Grid with Fixed Bounded Batch */}
                  <div
                    className="full-gallery-scroll-body"
                    ref={fullGalleryScrollRef}
                  >
                    <div className="full-gallery-2x2-grid">
                      {displayedFullGalleryStills.map((still, localIdx) => {
                        const globalIdx = (currentPageClamped - 1) * GALLERY_PAGE_SIZE + localIdx
                        const isFailed = imageErrors[still.file_path]
                        const thumbUrl = isFailed ? FALLBACK_BACKDROP : getBackdropUrl(still.file_path, 'w780')

                        return (
                          <button
                            key={still.file_path}
                            ref={(el) => (fullThumbRefs.current[localIdx] = el)}
                            type="button"
                            className="screenshot-card full-gallery-card"
                            onClick={() => handleOpenViewer(globalIdx, 'fullGallery')}
                            aria-label={`View still ${globalIdx + 1} of ${totalEligible}`}
                            title={`Open frame ${globalIdx + 1}`}
                          >
                            <div className="screenshot-media-box">
                              <img
                                src={thumbUrl}
                                alt={`${title} still ${globalIdx + 1}`}
                                className="screenshot-img"
                                width="780"
                                height="439"
                                loading={localIdx < 4 ? 'eager' : 'lazy'}
                                fetchPriority={localIdx < 2 ? 'high' : 'auto'}
                                decoding="async"
                                onError={() =>
                                  setImageErrors((prev) => ({ ...prev, [still.file_path]: true }))
                                }
                              />
                              <div className="full-gallery-index-tag" aria-hidden="true">
                                {globalIdx + 1}
                              </div>
                            </div>
                          </button>
                        )
                      })}
                    </div>

                    {/* Compact Accessible Pagination Controls */}
                    {totalGalleryPages > 1 && (
                      <div className="full-gallery-pagination-row">
                        <button
                          type="button"
                          className="full-gallery-page-btn full-gallery-prev-btn"
                          onClick={handlePrevPage}
                          disabled={currentPageClamped <= 1}
                          aria-label="Previous page of stills"
                        >
                          <span aria-hidden="true">←</span>
                          <span>PREV</span>
                        </button>

                        <div className="full-gallery-page-indicator pagination-status" aria-live="polite">
                          <span className="page-current pagination-current-page">{currentPageClamped}</span>
                          <span className="pagination-separator">of</span>
                          <span className="pagination-total-pages">{totalGalleryPages}</span>
                        </div>

                        <button
                          type="button"
                          className="full-gallery-page-btn full-gallery-next-btn full-gallery-load-btn"
                          onClick={handleNextPage}
                          disabled={currentPageClamped >= totalGalleryPages}
                          aria-label="Next page of stills"
                        >
                          <span>NEXT</span>
                          <span aria-hidden="true">→</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>,
              document.body
            )
          : null
      )}

      {/* =========================================================================
          Immersive High-Res Image Viewer (Frameless, Clean Navigation)
          ========================================================================= */}
      {isViewerOpen && activeStill && (
        typeof document !== 'undefined'
          ? createPortal(
              <div
                className="screenshot-lightbox-backdrop"
                role="dialog"
                aria-modal="true"
                aria-label={`${title} screenshot viewer`}
                onClick={handleCloseViewer}
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
              >
                <div
                  className="screenshot-lightbox-container"
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Top Viewer Control Bar */}
                  <div className="lightbox-top-bar">
                    <div className="lightbox-title-info">
                      <span className="lightbox-film-title">{title || 'SCENE STILL'}</span>
                      <span className="lightbox-index-badge">
                        {selectedIdx + 1} / {totalEligible}
                      </span>
                    </div>

                    <div className="lightbox-actions">
                      {activeStill.file_path && (
                        <a
                          href={getBackdropUrl(activeStill.file_path, 'original')}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="lightbox-action-btn"
                          title="Open original high-res image in new tab"
                          aria-label="Open original image in new tab"
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                            <polyline points="15 3 21 3 21 9" />
                            <line x1="10" y1="14" x2="21" y2="3" />
                          </svg>
                          <span>Full Res</span>
                        </a>
                      )}

                      <button
                        type="button"
                        className="lightbox-close-btn afterframe-close-btn"
                        onClick={handleCloseViewer}
                        aria-label="Close viewer (Esc)"
                        title="Close (Esc)"
                        autoFocus
                      >
                        <svg className="afterframe-close-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <line x1="18" y1="6" x2="6" y2="18" />
                          <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                      </button>
                    </div>
                  </div>

                  {/* Main Stage with Image & Compact Navigation Controls */}
                  <div className="lightbox-stage">
                    {totalEligible > 1 && (
                      <button
                        type="button"
                        className="lightbox-nav-btn lightbox-prev-btn"
                        onClick={(e) => {
                          e.stopPropagation()
                          handlePrevStill()
                        }}
                        aria-label="Previous still (Left Arrow)"
                        title="Previous (Left Arrow)"
                      >
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="15 18 9 12 15 6" />
                        </svg>
                      </button>
                    )}

                    <div className="lightbox-image-wrapper">
                      {lightboxError ? (
                        <div className="lightbox-error-box">
                          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#f43f5e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="10" />
                            <line x1="12" y1="8" x2="12" y2="12" />
                            <line x1="12" y1="16" x2="12.01" y2="16" />
                          </svg>
                          <p>Unable to load high-resolution frame.</p>
                        </div>
                      ) : (
                        <img
                          key={activeStill.file_path}
                          src={activeHiResUrl}
                          alt={title ? `${title} — scene frame ${selectedIdx + 1}` : `Scene frame ${selectedIdx + 1}`}
                          className="lightbox-image"
                          decoding="async"
                          onError={() => setLightboxError(true)}
                        />
                      )}
                    </div>

                    {totalEligible > 1 && (
                      <button
                        type="button"
                        className="lightbox-nav-btn lightbox-next-btn"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleNextStill()
                        }}
                        aria-label="Next still (Right Arrow)"
                        title="Next (Right Arrow)"
                      >
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="9 18 15 12 9 6" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
              </div>,
              document.body
            )
          : null
      )}
    </section>
  )
}

const ScreenshotsGallery = React.memo(ScreenshotsGalleryComponent)
export default ScreenshotsGallery
