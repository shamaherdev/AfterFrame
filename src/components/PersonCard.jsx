import { useState, memo } from 'react'
import { getProfileUrl, FALLBACK_PORTRAIT } from '../utils/tmdbImages'
import './PersonCard.css'

function PersonCard({
  person,
  onOpenProfile,
  showDepartmentBadge = true,
  index = null,
  priority = false,
}) {
  const [imageError, setImageError] = useState(false)

  if (!person) return null

  const personId = person.id
  const name = person.name || 'Unnamed Person'
  const department = person.activeDepartment || person.department || person.known_for_department || 'Acting'
  const profileUrl = imageError ? FALLBACK_PORTRAIT : getProfileUrl(person.profile_path, 'w300')
  const isEager = priority || (typeof index === 'number' && index < 6)

  // Top known-for titles formatted cleanly
  const knownForTitles = Array.isArray(person.known_for)
    ? person.known_for
        .map((k) => k.title || k.name)
        .filter(Boolean)
        .slice(0, 2)
        .join(' • ')
    : ''

  const handleClick = (e) => {
    e.stopPropagation()
    if (personId && onOpenProfile) {
      onOpenProfile(personId)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      handleClick(e)
    }
  }

  return (
    <article
      className="person-card"
      tabIndex={0}
      role="button"
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      aria-label={`${name} — ${department} profile`}
    >
      <div className="person-portrait-box">
        <img
          src={profileUrl}
          alt={`Portrait of ${name}`}
          className="person-portrait-img"
          width="300"
          height="450"
          loading={isEager ? 'eager' : 'lazy'}
          fetchPriority={isEager ? 'high' : 'auto'}
          decoding="async"
          onError={() => setImageError(true)}
        />
        <div className="person-portrait-gradient" aria-hidden="true" />

        {showDepartmentBadge && (
          <div className="person-dept-tag">
            <span className="person-dept-dot" />
            <span className="person-dept-text">{department.toUpperCase()}</span>
          </div>
        )}
      </div>

      <div className="person-card-info">
        <h3 className="person-card-name" title={name}>
          {name}
        </h3>
        {knownForTitles && (
          <p className="person-card-knownfor" title={knownForTitles}>
            {knownForTitles}
          </p>
        )}
      </div>
    </article>
  )
}

export default memo(PersonCard)
