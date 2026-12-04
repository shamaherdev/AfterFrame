import { useState } from 'react'
import AfterFrameLogo from './AfterFrameLogo'
import './CatalogueSelectionScreen.css'

// Curated high-res backdrops for Movies & Series selection cards
const MOVIE_PREVIEW_BACKDROP = 'https://image.tmdb.org/t/p/w1280/xOMo8BRK7PfcJv9JCnx7s5hj0PX.jpg' // Dune: Part Two
const SERIES_PREVIEW_BACKDROP = 'https://image.tmdb.org/t/p/w1280/tsRy63Mu5cu8etL1X7ZLyf7UP1M.jpg' // Breaking Bad

export default function CatalogueSelectionScreen({ onSelectCatalogue }) {
  const [hoveredCard, setHoveredCard] = useState(null)

  const handleSelect = (catalogueKey) => {
    try {
      sessionStorage.setItem('afterframe_catalogue', catalogueKey)
    } catch (e) {
      console.warn('[AfterFrame] Could not save catalogue in sessionStorage', e)
    }
    onSelectCatalogue?.(catalogueKey)
  }

  return (
    <div className="catalogue-select-screen" role="region" aria-label="Choose Experience">
      {/* Dynamic ambient backdrop responsive to hovered card */}
      <div className="catalogue-ambient-bg" aria-hidden="true">
        <div
          className={`ambient-layer ambient-movies ${hoveredCard === 'movies' ? 'is-active' : ''}`}
          style={{ backgroundImage: `url(${MOVIE_PREVIEW_BACKDROP})` }}
        />
        <div
          className={`ambient-layer ambient-series ${hoveredCard === 'series' ? 'is-active' : ''}`}
          style={{ backgroundImage: `url(${SERIES_PREVIEW_BACKDROP})` }}
        />
        <div className="ambient-scrim" />
      </div>

      <div className="catalogue-select-container">
        {/* Editorial Top Brand Header */}
        <header className="catalogue-header">
          <div className="catalogue-logo-wrap">
            <AfterFrameLogo variant="horizontal" height={34} />
          </div>
          <div className="catalogue-eyebrow">
            <span className="catalogue-eyebrow-dot" />
            <span className="catalogue-eyebrow-text">DISCOVERY PLATFORM</span>
          </div>
          <h1 className="catalogue-headline">What are you in the mood to explore?</h1>
          <p className="catalogue-subheading">
            Choose your destination to browse verified releases, curated deep dives, genres, and personalized discovery.
          </p>
        </header>

        {/* Dual Choice Cards */}
        <div className="catalogue-cards-grid" role="group" aria-label="Catalogue options">
          {/* Card 1: Movies */}
          <button
            type="button"
            className={`catalogue-choice-card ${hoveredCard === 'movies' ? 'is-hovered' : ''}`}
            onClick={() => handleSelect('movies')}
            onMouseEnter={() => setHoveredCard('movies')}
            onMouseLeave={() => setHoveredCard(null)}
            onFocus={() => setHoveredCard('movies')}
            onBlur={() => setHoveredCard(null)}
            aria-label="Explore Movies: discover films, cinema, genres and movie collections"
          >
            <div className="choice-card-art-box">
              <img
                src={MOVIE_PREVIEW_BACKDROP}
                alt=""
                className="choice-card-art"
                loading="eager"
              />
              <div className="choice-card-scrim" />
              <div className="choice-card-pill">
                <span className="pill-dot" />
                <span>FILM & CINEMA</span>
              </div>
            </div>

            <div className="choice-card-content">
              <div className="choice-card-title-row">
                <h2 className="choice-card-title">Movies</h2>
                <span className="choice-card-arrow" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="5" y1="12" x2="19" y2="12" />
                    <polyline points="12 5 19 12 12 19" />
                  </svg>
                </span>
              </div>
              <p className="choice-card-desc">
                Discover films, cinema history, genres, auteur pairings and world collections.
              </p>
              <div className="choice-card-tags">
                <span className="choice-tag">Theatrical</span>
                <span className="choice-tag">Double Take</span>
                <span className="choice-tag">Cinema Passport</span>
              </div>
            </div>
          </button>

          {/* Card 2: TV Series */}
          <button
            type="button"
            className={`catalogue-choice-card ${hoveredCard === 'series' ? 'is-hovered' : ''}`}
            onClick={() => handleSelect('series')}
            onMouseEnter={() => setHoveredCard('series')}
            onMouseLeave={() => setHoveredCard(null)}
            onFocus={() => setHoveredCard('series')}
            onBlur={() => setHoveredCard(null)}
            aria-label="Explore Series: discover television shows, seasons, episodes and ongoing stories"
          >
            <div className="choice-card-art-box">
              <img
                src={SERIES_PREVIEW_BACKDROP}
                alt=""
                className="choice-card-art"
                loading="eager"
              />
              <div className="choice-card-scrim" />
              <div className="choice-card-pill tv-pill">
                <span className="pill-dot tv-dot" />
                <span>TELEVISION & SERIES</span>
              </div>
            </div>

            <div className="choice-card-content">
              <div className="choice-card-title-row">
                <h2 className="choice-card-title">Series</h2>
                <span className="choice-card-arrow" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="5" y1="12" x2="19" y2="12" />
                    <polyline points="12 5 19 12 12 19" />
                  </svg>
                </span>
              </div>
              <p className="choice-card-desc">
                Discover television shows, seasons, episodes, ongoing broadcast stories and top-rated series.
              </p>
              <div className="choice-card-tags">
                <span className="choice-tag">Airing Today</span>
                <span className="choice-tag">Seasons & Episodes</span>
                <span className="choice-tag">Top Rated</span>
              </div>
            </div>
          </button>
        </div>

        {/* Footer meta caption */}
        <footer className="catalogue-footer-note">
          <span>Switch between Movies and Series using the Experience control in the navigation bar.</span>
        </footer>
      </div>
    </div>
  )
}
