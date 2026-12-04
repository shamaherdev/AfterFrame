import { useState } from 'react'
import AfterFrameLogo from './AfterFrameLogo'

export default function Footer({ onNavigate, catalogue = 'movies' }) {
  const [email, setEmail] = useState('')
  const [subscribed, setSubscribed] = useState(false)
  const [statusMsg, setStatusMsg] = useState(null)

  const isSeries = catalogue === 'series'

  const handleSubscribe = (e) => {
    e.preventDefault()
    const trimmed = email.trim()
    if (!trimmed || !trimmed.includes('@') || !trimmed.includes('.')) {
      setStatusMsg({ type: 'error', text: 'Please enter a valid email address.' })
      return
    }
    setSubscribed(true)
    setEmail('')
    setStatusMsg({ type: 'success', text: 'Thank you for subscribing to AfterFrame Dispatches.' })
  }

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <footer className="sonara-footer" id="footer" role="contentinfo">
      <div className="container-max footer-inner-wrap">
        <div className="footer-main-grid">
          {/* Area 1: Brand and About */}
          <div className="footer-col-brand">
            <div className="footer-brand-lockup">
              <AfterFrameLogo variant="full" height={20} withEdition editionText="CINEMA DISCOVERY" />
            </div>

            <p className="footer-brand-desc">
              Curated film discovery celebrating world cinema, contemporary masterpieces, and auteur filmmaking.
            </p>

            {/* TMDB API Attribution: This product uses the TMDB API but is not endorsed or certified by TMDB. */}
            <div className="tmdb-legal-box tmdb-attribution-box">
              <a
                href="https://www.themoviedb.org"
                target="_blank"
                rel="noopener noreferrer"
                className="tmdb-attribution-link"
                title="The Movie Database (TMDB) — Opens in new tab"
                aria-label="The Movie Database (TMDB) — Opens in new tab"
              >
                <img
                  src="/tmdb-logo.svg"
                  alt="The Movie Database (TMDB)"
                  className="tmdb-attribution-logo"
                  width="72"
                  height="20"
                />
              </a>
              <p className="tmdb-legal-text">
                This product uses the TMDB API but is not endorsed, certified, or otherwise approved by TMDB.
              </p>
              <p className="justwatch-legal-text">
                Streaming availability data powered by JustWatch.
              </p>
            </div>
          </div>

          {/* Area 2: Discovery */}
          <div className="footer-links-col">
            <span className="footer-col-header">DISCOVERY</span>
            <ul className="footer-links-list">
              <li>
                <button type="button" className="footer-link-item" onClick={() => onNavigate?.('home')}>
                  Featured Spotlight
                </button>
              </li>
              <li>
                <button type="button" className="footer-link-item" onClick={() => onNavigate?.('trending')}>
                  {isSeries ? 'Trending Series' : 'Trending Movies'}
                </button>
              </li>
              <li>
                <button type="button" className="footer-link-item" onClick={() => onNavigate?.('genres')}>
                  Discover by Genre
                </button>
              </li>
              <li>
                <button type="button" className="footer-link-item" onClick={() => onNavigate?.('double-take')}>
                  Double Take
                </button>
              </li>
              <li>
                <button type="button" className="footer-link-item" onClick={() => onNavigate?.('face-off')}>
                  {isSeries ? 'Series Face-Off' : 'Movie Face-Off'}
                </button>
              </li>
              <li>
                <button type="button" className="footer-link-item" onClick={() => onNavigate?.('passport')}>
                  {isSeries ? 'Television Passport' : 'Cinema Passport'}
                </button>
              </li>
              <li>
                <button type="button" className="footer-link-item" onClick={() => onNavigate?.('release-radar')}>
                  Release Radar
                </button>
              </li>
              <li>
                <button type="button" className="footer-link-item" onClick={() => onNavigate?.('people')}>
                  People Discovery
                </button>
              </li>
              <li>
                <button type="button" className="footer-link-item" onClick={() => onNavigate?.('surprise-me')}>
                  Surprise Me
                </button>
              </li>
              <li>
                <button type="button" className="footer-link-item" onClick={() => onNavigate?.('advanced-search')}>
                  Advanced Search
                </button>
              </li>
            </ul>
          </div>

          {/* Area 3: Collections (Experience Aware) */}
          <div className="footer-links-col">
            <span className="footer-col-header">COLLECTIONS</span>
            <ul className="footer-links-list">
              {isSeries ? (
                <>
                  <li>
                    <button type="button" className="footer-link-item" onClick={() => onNavigate?.('airing-today')}>
                      Airing Today
                    </button>
                  </li>
                  <li>
                    <button type="button" className="footer-link-item" onClick={() => onNavigate?.('on-the-air')}>
                      Currently Airing
                    </button>
                  </li>
                  <li>
                    <button type="button" className="footer-link-item" onClick={() => onNavigate?.('popular')}>
                      Popular Series
                    </button>
                  </li>
                  <li>
                    <button type="button" className="footer-link-item" onClick={() => onNavigate?.('top-rated')}>
                      Top Rated Series
                    </button>
                  </li>
                  <li>
                    <button type="button" className="footer-link-item" onClick={() => onNavigate?.('trending')}>
                      Trending Series
                    </button>
                  </li>
                </>
              ) : (
                <>
                  <li>
                    <button type="button" className="footer-link-item" onClick={() => onNavigate?.('latest')}>
                      Latest Releases
                    </button>
                  </li>
                  <li>
                    <button type="button" className="footer-link-item" onClick={() => onNavigate?.('now-playing')}>
                      Now Playing
                    </button>
                  </li>
                  <li>
                    <button type="button" className="footer-link-item" onClick={() => onNavigate?.('upcoming')}>
                      Upcoming Movies
                    </button>
                  </li>
                  <li>
                    <button type="button" className="footer-link-item" onClick={() => onNavigate?.('popular')}>
                      Popular Movies
                    </button>
                  </li>
                  <li>
                    <button type="button" className="footer-link-item" onClick={() => onNavigate?.('top-rated')}>
                      Top Rated Movies
                    </button>
                  </li>
                </>
              )}
            </ul>
          </div>

          {/* Area 4: Cinematic Dispatches */}
          <div className="footer-col-newsletter">
            <span className="footer-col-header">CINEMATIC DISPATCHES</span>
            <p className="footer-newsletter-desc">
              Receive curated retrospective dispatches, festival reports, and archival restorations.
            </p>

            <form onSubmit={handleSubscribe} className="footer-subscribe-form" noValidate>
              <label htmlFor="footer-dispatch-email" className="sr-only">
                Email address for cinematic dispatches
              </label>
              <div className="footer-input-row">
                <input
                  id="footer-dispatch-email"
                  type="email"
                  placeholder="critic@domain.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    if (statusMsg) setStatusMsg(null)
                  }}
                  className="footer-email-input"
                  aria-label="Email address for cinematic dispatches"
                  autoComplete="email"
                  required
                />
                <button type="submit" className="footer-subscribe-btn">
                  {subscribed ? 'Subscribed' : 'Join'}
                </button>
              </div>

              {statusMsg && (
                <p
                  className={`footer-form-status ${statusMsg.type === 'error' ? 'is-error' : 'is-success'}`}
                  role={statusMsg.type === 'error' ? 'alert' : 'status'}
                >
                  {statusMsg.text}
                </p>
              )}
            </form>
          </div>
        </div>

        {/* Footer Bottom Bar */}
        <div className="footer-bottom-row">
          <div className="footer-legal-copy">
            © {new Date().getFullYear()} AFTERFRAME. ALL RIGHTS RESERVED.
          </div>

          <button
            type="button"
            onClick={scrollToTop}
            className="footer-return-top-btn"
            aria-label="Return to top of page"
          >
            <span>Return to top</span>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <line x1="12" y1="19" x2="12" y2="5" />
              <polyline points="5 12 12 5 19 12" />
            </svg>
          </button>
        </div>
      </div>

      <style>{`
        .sonara-footer {
          position: relative;
          width: 100%;
          background: #08090d;
          border-top: 1px solid rgba(255, 255, 255, 0.07);
          padding: 4.5rem 0 3rem;
          z-index: 20;
        }

        .footer-inner-wrap {
          display: flex;
          flex-direction: column;
          gap: 3rem;
        }

        /* 4 Well-Balanced Columns on Desktop */
        .footer-main-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 2.75rem;
          border-bottom: 1px solid rgba(255, 255, 255, 0.06);
          padding-bottom: 3rem;
        }

        @media (min-width: 640px) and (max-width: 1023px) {
          .footer-main-grid {
            grid-template-columns: repeat(2, 1fr);
            gap: 3rem 2.25rem;
          }
        }

        @media (min-width: 1024px) {
          .footer-main-grid {
            grid-template-columns: 1.35fr 1fr 1fr 1.25fr;
            gap: 3.5rem 2.25rem;
            align-items: start;
          }
        }

        /* Brand Column */
        .footer-col-brand {
          display: flex;
          flex-direction: column;
          gap: 1.1rem;
          text-align: left;
        }

        .footer-brand-lockup {
          display: flex;
          align-items: center;
          gap: 0.65rem;
        }

        .footer-brand-desc {
          font-size: 0.8125rem;
          color: #94a3b8;
          line-height: 1.6;
          max-width: 24rem;
          margin: 0;
        }

        .tmdb-attribution-box {
          margin-top: 0.5rem;
          display: flex;
          flex-direction: column;
          gap: 0.45rem;
          max-width: 24rem;
        }

        .tmdb-attribution-link {
          display: inline-flex;
          align-items: center;
          text-decoration: none;
          opacity: 0.85;
          transition: opacity 0.2s ease;
          width: fit-content;
        }

        .tmdb-attribution-link:hover {
          opacity: 1;
        }

        .tmdb-attribution-logo {
          height: 1.15rem;
          width: auto;
          display: block;
          object-fit: contain;
        }

        .tmdb-legal-text {
          font-family: var(--font-mono);
          font-size: 0.6875rem;
          color: #64748b;
          line-height: 1.5;
          margin: 0;
        }

        .justwatch-legal-text {
          font-family: var(--font-mono);
          font-size: 0.6875rem;
          color: #64748b;
          line-height: 1.4;
          margin: 0;
        }

        /* Navigation Columns */
        .footer-links-col {
          display: flex;
          flex-direction: column;
          text-align: left;
        }

        .footer-col-header {
          display: block;
          font-family: var(--font-mono);
          font-size: 0.6875rem;
          font-weight: 700;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          color: var(--accent-cyan, #38bdf8);
          margin-bottom: 1.25rem;
          line-height: 1;
        }

        .footer-links-list {
          list-style: none;
          padding: 0;
          margin: 0;
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }

        .footer-link-item {
          background: none;
          border: none;
          padding: 0;
          color: #94a3b8;
          font-family: var(--font-mono);
          font-size: 0.75rem;
          cursor: pointer;
          text-align: left;
          transition: color 0.2s ease, transform 0.15s ease;
          display: inline-block;
          border-radius: 2px;
        }

        .footer-link-item:hover {
          color: var(--accent-cyan, #38bdf8);
          transform: translateX(2px);
        }

        .footer-link-item:focus-visible {
          outline: 2px solid var(--accent-cyan, #38bdf8);
          outline-offset: 3px;
        }

        /* Newsletter Column */
        .footer-col-newsletter {
          display: flex;
          flex-direction: column;
          text-align: left;
        }

        .footer-newsletter-desc {
          font-size: 0.8125rem;
          color: #94a3b8;
          line-height: 1.6;
          margin: 0 0 1rem 0;
          max-width: 24rem;
        }

        .footer-subscribe-form {
          display: flex;
          flex-direction: column;
          gap: 0.6rem;
          max-width: 24rem;
        }

        .footer-input-row {
          display: flex;
          gap: 0.5rem;
          width: 100%;
        }

        .footer-email-input {
          flex: 1;
          min-width: 0;
          padding: 0.65rem 0.95rem;
          border-radius: var(--radius-md, 8px);
          background: rgba(18, 20, 28, 0.85);
          border: 1px solid rgba(255, 255, 255, 0.1);
          color: #ffffff;
          font-family: var(--font-mono);
          font-size: 0.75rem;
          outline: none;
          transition: border-color 0.2s ease, box-shadow 0.2s ease;
        }

        .footer-email-input:focus {
          border-color: var(--accent-cyan, #38bdf8);
          box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.2);
        }

        .footer-email-input::placeholder {
          color: #52525b;
        }

        .footer-subscribe-btn {
          flex-shrink: 0;
          padding: 0.65rem 1.15rem;
          border-radius: var(--radius-md, 8px);
          background: #181920;
          border: 1px solid rgba(255, 255, 255, 0.12);
          color: #ffffff;
          font-family: var(--font-mono);
          font-size: 0.6875rem;
          font-weight: 600;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .footer-subscribe-btn:hover {
          background: #232530;
          border-color: rgba(56, 189, 248, 0.4);
          color: #38bdf8;
        }

        .footer-subscribe-btn:focus-visible {
          outline: 2px solid var(--accent-cyan, #38bdf8);
          outline-offset: 2px;
        }

        .footer-form-status {
          font-family: var(--font-mono);
          font-size: 0.6875rem;
          line-height: 1.4;
          margin: 0;
        }

        .footer-form-status.is-success {
          color: #4ade80;
        }

        .footer-form-status.is-error {
          color: #f87171;
        }

        /* Bottom Row */
        .footer-bottom-row {
          display: flex;
          flex-direction: column;
          gap: 1rem;
          align-items: center;
          justify-content: space-between;
          font-family: var(--font-mono);
          font-size: 0.6875rem;
          color: #64748b;
        }

        @media (min-width: 640px) {
          .footer-bottom-row {
            flex-direction: row;
          }
        }

        .footer-legal-copy {
          letter-spacing: 0.05em;
        }

        .footer-return-top-btn {
          display: flex;
          align-items: center;
          gap: 0.45rem;
          background: none;
          border: none;
          color: #71717a;
          cursor: pointer;
          padding: 0.25rem 0;
          font-family: var(--font-mono);
          font-size: 0.6875rem;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          transition: color 0.2s ease;
          border-radius: 2px;
        }

        .footer-return-top-btn:hover {
          color: var(--accent-cyan, #38bdf8);
        }

        .footer-return-top-btn:focus-visible {
          outline: 2px solid var(--accent-cyan, #38bdf8);
          outline-offset: 3px;
        }

        @media (prefers-reduced-motion: reduce) {
          .footer-link-item,
          .footer-subscribe-btn,
          .footer-return-top-btn {
            transition: none !important;
            transform: none !important;
          }
        }
      `}</style>
    </footer>
  )
}
