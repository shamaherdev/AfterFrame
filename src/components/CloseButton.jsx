import './CloseButton.css'

export default function CloseButton({
  onClick,
  label = 'Close dialog',
  className = '',
  size = 14,
  title,
  ariaExpanded,
  ariaHasPopup,
  autoFocus = false,
  style,
}) {
  return (
    <button
      type="button"
      className={`afterframe-close-btn ${className}`}
      onClick={onClick}
      aria-label={label}
      title={title || label}
      aria-expanded={ariaExpanded}
      aria-haspopup={ariaHasPopup}
      autoFocus={autoFocus}
      style={style}
    >
      <svg
        className="afterframe-close-svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    </button>
  )
}
