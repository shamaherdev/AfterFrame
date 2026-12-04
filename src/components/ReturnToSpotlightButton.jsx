/**
 * Shared "Return to Home Spotlight" navigation button.
 * Consistent typography, arrow alignment, and understated blue-grey styling across all AfterFrame pages.
 */
export default function ReturnToSpotlightButton({
  onClick,
  label = 'Return to Home Spotlight',
  className = '',
  ariaLabel = 'Return to Homepage Spotlight',
}) {
  return (
    <button
      type="button"
      className={`return-to-spotlight-btn ${className}`.trim()}
      onClick={onClick}
      aria-label={ariaLabel}
    >
      <span className="return-arrow" aria-hidden="true">
        ←
      </span>
      <span className="return-text">{label}</span>
    </button>
  )
}
