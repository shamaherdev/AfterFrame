import { useState, useRef, useEffect, useCallback } from 'react'
import './DropdownSelect.css'

export default function DropdownSelect({
  id,
  label,
  value,
  options = [],
  onChange,
  placeholder = 'Select an option',
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [openDirection, setOpenDirection] = useState('bottom')
  const [focusedIndex, setFocusedIndex] = useState(-1)

  const containerRef = useRef(null)
  const triggerRef = useRef(null)
  const listRef = useRef(null)

  // Find currently selected option
  const selectedOption = options.find((opt) => String(opt.value) === String(value))
  const displayLabel = selectedOption ? selectedOption.label : placeholder

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  // Determine whether to open downward or flip upward based on viewport space
  const updateDirection = useCallback(() => {
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect()
      const spaceBelow = window.innerHeight - rect.bottom
      const spaceAbove = rect.top
      // If less than 240px below and more space above, open upwards
      if (spaceBelow < 240 && spaceAbove > 240) {
        setOpenDirection('top')
      } else {
        setOpenDirection('bottom')
      }
    }
  }, [])

  const handleToggle = () => {
    if (!isOpen) {
      updateDirection()
      const currentIdx = options.findIndex((opt) => String(opt.value) === String(value))
      setFocusedIndex(currentIdx >= 0 ? currentIdx : 0)
      setIsOpen(true)
    } else {
      setIsOpen(false)
    }
  }

  const handleSelectOption = (optValue) => {
    onChange?.(optValue)
    setIsOpen(false)
    triggerRef.current?.focus()
  }

  // Keyboard navigation
  const handleTriggerKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (!isOpen) {
        updateDirection()
        const currentIdx = options.findIndex((opt) => String(opt.value) === String(value))
        setFocusedIndex(currentIdx >= 0 ? currentIdx : 0)
        setIsOpen(true)
      }
    } else if (e.key === 'Escape' && isOpen) {
      e.preventDefault()
      setIsOpen(false)
    }
  }

  const handleListKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setFocusedIndex((prev) => (prev + 1) % options.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setFocusedIndex((prev) => (prev - 1 + options.length) % options.length)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (focusedIndex >= 0 && focusedIndex < options.length) {
        handleSelectOption(options[focusedIndex].value)
      }
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setIsOpen(false)
      triggerRef.current?.focus()
    } else if (e.key === 'Tab') {
      setIsOpen(false)
    }
  }

  // Auto-scroll list to focused item
  useEffect(() => {
    if (isOpen && listRef.current && focusedIndex >= 0) {
      const items = listRef.current.querySelectorAll('.custom-dropdown-option')
      if (items[focusedIndex]) {
        items[focusedIndex].scrollIntoView({ block: 'nearest' })
      }
    }
  }, [isOpen, focusedIndex])

  return (
    <div className={`custom-dropdown-wrapper ${isOpen ? 'open is-open' : ''}`.trim()} ref={containerRef}>
      {/* Hidden native select for form compatibility and test harness integration */}
      <select
        id={id}
        value={value || ''}
        onChange={(e) => onChange?.(e.target.value)}
        tabIndex={-1}
        aria-hidden="true"
        style={{
          position: 'absolute',
          width: '1px',
          height: '1px',
          padding: 0,
          margin: '-1px',
          overflow: 'hidden',
          clip: 'rect(0, 0, 0, 0)',
          whiteSpace: 'nowrap',
          border: 0,
        }}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>

      <button
        ref={triggerRef}
        type="button"
        id={`${id}-trigger`}
        className={`custom-dropdown-trigger ${isOpen ? 'open' : ''} ${value ? 'has-value' : ''}`}
        onClick={handleToggle}
        onKeyDown={handleTriggerKeyDown}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={label || 'Select filter'}
      >
        <span className="custom-dropdown-text">{displayLabel}</span>
        <svg
          className={`custom-dropdown-arrow ${isOpen ? 'rotated' : ''}`}
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {isOpen && (
        <ul
          ref={listRef}
          className={`custom-dropdown-menu direction-${openDirection}`}
          role="listbox"
          tabIndex={-1}
          onKeyDown={handleListKeyDown}
          aria-activedescendant={
            focusedIndex >= 0 ? `${id}-opt-${focusedIndex}` : undefined
          }
        >
          {options.map((opt, idx) => {
            const isSelected = String(opt.value) === String(value)
            const isFocused = idx === focusedIndex

            return (
              <li
                key={opt.value}
                id={`${id}-opt-${idx}`}
                role="option"
                aria-selected={isSelected}
                className={`custom-dropdown-option ${isSelected ? 'selected' : ''} ${isFocused ? 'focused' : ''}`}
                onClick={() => handleSelectOption(opt.value)}
                onMouseEnter={() => setFocusedIndex(idx)}
              >
                <span>{opt.label}</span>
                {isSelected && (
                  <svg
                    className="option-check-icon"
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
