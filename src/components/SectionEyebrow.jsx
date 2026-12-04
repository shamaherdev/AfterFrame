/**
 * AfterFrame — Standardized Section Eyebrow Component
 * Visual Standard: Shared pill with sky-blue dot (#38BDF8), thin dark border,
 * near-black translucent background, and uppercase cyan monospace typography.
 */
export default function SectionEyebrow({ children, className = '' }) {
  return (
    <div className={`section-eyebrow ${className}`.trim()}>
      <span className="section-eyebrow-dot" aria-hidden="true" />
      <span className="section-eyebrow-text">{children}</span>
    </div>
  )
}
