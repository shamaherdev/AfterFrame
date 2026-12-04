import './AfterFrameLogo.css'

/**
 * AfterFrame Editorial Wordmark & Brand Identity Component
 * 
 * Variants:
 * - 'full' (default): Primary horizontal wordmark with architectural flat-top A letterforms
 *   and sky-blue (#38BDF8) frame-line transition seam.
 * - 'compact': Condensed vector lockup for tighter spaces & mobile.
 * - 'mark': Standalone architectural Cinema Aperture A mark.
 * - 'stacked': Two-tier editorial lockup for vertical / publication layouts.
 * 
 * Themes:
 * - 'dark' (default): Pure white / silver vector typography on dark (#070709) background.
 * - 'light': Deep midnight (#070709) typography for light backgrounds.
 */
export default function AfterFrameLogo({
  variant = 'full',
  theme = 'dark',
  height = 24,
  withEdition = false,
  editionText = 'FILM DISCOVERY',
  className = '',
  style = {},
  ...props
}) {
  const isLight = theme === 'light'
  const textColor = isLight ? '#070709' : '#FFFFFF'
  const accentColor = isLight ? '#0284C7' : '#38BDF8'

  if (variant === 'mark') {
    return (
      <span
        className={`afterframe-logo-wrap theme-${theme} variant-mark ${className}`}
        style={{ height, ...style }}
        role="img"
        aria-label="AfterFrame"
        {...props}
      >
        <svg
          className="afterframe-logo-svg"
          viewBox="0 0 32 32"
          height={height}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Architectural Cinema Aperture A Mark */}
          <path
            d="M 5 26 L 13.2 6 L 18.8 6 L 27 26 L 22.8 26 L 20.4 20 L 11.6 20 L 9.2 26 Z"
            fill={textColor}
          />
          <polygon
            points="13.5,16.5 18.5,16.5 16,10"
            fill={isLight ? '#FFFFFF' : '#070709'}
          />
          <rect
            className="afterframe-frame-tick"
            x="15"
            y="14"
            width="2"
            height="6"
            rx="1"
            fill={accentColor}
          />
        </svg>
      </span>
    )
  }

  if (variant === 'compact') {
    return (
      <span
        className={`afterframe-logo-wrap theme-${theme} variant-compact ${className}`}
        style={{ height, ...style }}
        role="img"
        aria-label="AFTERFRAME"
        {...props}
      >
        <svg
          className="afterframe-logo-svg"
          viewBox="0 0 200 32"
          height={height}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <g transform="translate(0, 1)">
            <path
              d="M 4 25 L 10.5 7 L 15.5 7 L 22 25 L 18.2 25 L 16.2 19.5 L 9.8 19.5 L 7.8 25 Z"
              fill={textColor}
            />
            <polygon
              points="11.5,16 14.5,16 13,10.5"
              fill={isLight ? '#FFFFFF' : '#070709'}
            />
            <rect
              className="afterframe-frame-tick"
              x="12"
              y="14"
              width="2"
              height="5"
              rx="1"
              fill={accentColor}
            />
          </g>

          <line
            x1="28"
            y1="6"
            x2="28"
            y2="26"
            stroke={accentColor}
            strokeOpacity="0.4"
            strokeWidth="1"
          />

          <g transform="translate(36, 1)" fill={textColor}>
            <path d="M 2 24 L 9 6 L 13 6 L 20 24 L 16.5 24 L 14.5 18.5 L 7.5 18.5 L 5.5 24 Z M 9.2 15.2 L 12.8 15.2 L 11 10 Z" />
            <path d="M 24 6 L 36 6 L 36 9 L 27.2 9 L 27.2 13.5 L 34 13.5 L 34 16.5 L 27.2 16.5 L 27.2 24 L 24 24 Z" />
            <path d="M 39 6 L 53 6 L 53 9 L 47.7 9 L 47.7 24 L 44.3 24 L 44.3 9 L 39 9 Z" />
            <path d="M 56 6 L 68 6 L 68 9 L 59.2 9 L 59.2 13.5 L 66.5 13.5 L 66.5 16.5 L 59.2 16.5 L 59.2 21 L 68 21 L 68 24 L 56 24 Z" />
            <path d="M 71 6 L 81 6 C 84.5 6 86.8 8 86.8 11.5 C 86.8 14.2 84.8 16 81.8 16.5 L 87 24 L 83 24 L 78.5 17 L 74.2 17 L 74.2 24 L 71 24 Z M 74.2 9 L 80.5 9 C 82.2 9 83.5 9.8 83.5 11.5 C 83.5 13.2 82.2 14 80.5 14 L 74.2 14 Z" />
            <rect
              className="afterframe-frame-tick"
              x="91.5"
              y="8"
              width="1.75"
              height="14"
              rx="0.8"
              fill={accentColor}
            />
            <path d="M 97 6 L 109 6 L 109 9 L 100.2 9 L 100.2 13.5 L 107 13.5 L 107 16.5 L 100.2 16.5 L 100.2 24 L 97 24 Z" />
            <path d="M 112 6 L 122 6 C 125.5 6 127.8 8 127.8 11.5 C 127.8 14.2 125.8 16 122.8 16.5 L 128 24 L 124 24 L 119.5 17 L 115.2 17 L 115.2 24 L 112 24 Z M 115.2 9 L 121.5 9 C 123.2 9 124.5 9.8 124.5 11.5 C 124.5 13.2 123.2 14 121.5 14 L 115.2 14 Z" />
            <path d="M 130 24 L 137 6 L 141 6 L 148 24 L 144.5 24 L 142.5 18.5 L 135.5 18.5 L 133.5 24 Z M 137.2 15.2 L 140.8 15.2 L 139 10 Z" />
            <path d="M 151 6 L 155 6 L 160.5 15.5 L 166 6 L 170 6 L 170 24 L 166.8 24 L 166.8 11 L 161.8 19.5 L 159.2 19.5 L 154.2 11 L 154.2 24 L 151 24 Z" />
            <path d="M 173 6 L 185 6 L 185 9 L 176.2 9 L 176.2 13.5 L 183.5 13.5 L 183.5 16.5 L 176.2 16.5 L 176.2 21 L 185 21 L 185 24 L 173 24 Z" />
          </g>
        </svg>
        {withEdition && (
          <span className="afterframe-edition-tag">{editionText}</span>
        )}
      </span>
    )
  }

  // Default: Primary horizontal editorial wordmark
  return (
    <span
      className={`afterframe-logo-wrap theme-${theme} variant-full ${className}`}
      style={{ height, ...style }}
      role="img"
      aria-label="AFTERFRAME"
      {...props}
    >
      <svg
        className="afterframe-logo-svg"
        viewBox="0 0 264 36"
        height={height}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* AFTER */}
        <g fill={textColor}>
          {/* A (Cinematic widescreen flat-top apex) */}
          <path d="M 4 30 L 13.6 6 L 18.4 6 L 28 30 L 23.3 30 L 20.5 20 L 11.5 20 L 8.7 30 Z M 13.8 16.2 L 18.2 16.2 L 16 9.5 Z" />
          {/* F */}
          <path d="M 33 6 L 51 6 L 51 9.8 L 37.2 9.8 L 37.2 16.2 L 47.5 16.2 L 47.5 19.8 L 37.2 19.8 L 37.2 30 L 33 30 Z" />
          {/* T */}
          <path d="M 55 6 L 75 6 L 75 9.8 L 67.1 9.8 L 67.1 30 L 62.9 30 L 62.9 9.8 L 55 9.8 Z" />
          {/* E */}
          <path d="M 79 6 L 97 6 L 97 9.8 L 83.2 9.8 L 83.2 16.2 L 94.5 16.2 L 94.5 19.8 L 83.2 19.8 L 83.2 26.2 L 97 26.2 L 97 30 L 79 30 Z" />
          {/* R */}
          <path d="M 101 6 L 115.5 6 C 119.8 6 122.5 8.5 122.5 12.8 C 122.5 16.5 119 18.8 115 19.4 L 122.5 30 L 117.5 30 L 111.8 19.8 L 105.2 19.8 L 105.2 30 L 101 30 Z M 105.2 9.8 L 115 9.8 C 117.2 9.8 118.5 10.8 118.5 12.8 C 118.5 14.8 117.2 15.8 115 15.8 L 105.2 15.8 Z" />
        </g>

        {/* Restrained Film Frame-Line Indicator (Transition seam at 24fps gate) */}
        <rect
          className="afterframe-frame-tick"
          x="129.25"
          y="8"
          width="2"
          height="20"
          rx="1"
          fill={accentColor}
          opacity="0.95"
        />

        {/* FRAME */}
        <g fill={textColor}>
          {/* F */}
          <path d="M 138 6 L 156 6 L 156 9.8 L 142.2 9.8 L 142.2 16.2 L 152.5 16.2 L 152.5 19.8 L 142.2 19.8 L 142.2 30 L 138 30 Z" />
          {/* R */}
          <path d="M 160 6 L 174.5 6 C 178.8 6 181.5 8.5 181.5 12.8 C 181.5 16.5 178 18.8 174 19.4 L 181.5 30 L 176.5 30 L 170.8 19.8 L 164.2 19.8 L 164.2 30 L 160 30 Z M 164.2 9.8 L 174 9.8 C 176.2 9.8 177.5 10.8 177.5 12.8 C 177.5 14.8 176.2 15.8 174 15.8 L 164.2 15.8 Z" />
          {/* A */}
          <path d="M 185 30 L 194.6 6 L 199.4 6 L 209 30 L 204.3 30 L 201.5 20 L 192.5 20 L 189.7 30 Z M 194.8 16.2 L 199.2 16.2 L 197 9.5 Z" />
          {/* M */}
          <path d="M 213 6 L 218 6 L 225.5 18.5 L 233 6 L 238 6 L 238 30 L 233.8 30 L 233.8 12.5 L 227.2 23.5 L 223.8 23.5 L 217.2 12.5 L 217.2 30 L 213 30 Z" />
          {/* E */}
          <path d="M 242 6 L 260 6 L 260 9.8 L 246.2 9.8 L 246.2 16.2 L 257.5 16.2 L 257.5 19.8 L 246.2 19.8 L 246.2 26.2 L 260 26.2 L 260 30 L 242 30 Z" />
        </g>
      </svg>
      {withEdition && (
        <span className="afterframe-edition-tag">{editionText}</span>
      )}
    </span>
  )
}
