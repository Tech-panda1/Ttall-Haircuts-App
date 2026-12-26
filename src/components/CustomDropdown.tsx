import { useEffect, useRef, useState } from 'react'
import './CustomDropdown.css'

type DropdownOption = {
  value: string
  label: string
}

type CustomDropdownProps = {
  value: string
  options: DropdownOption[]
  placeholder: string
  onChange: (value: string) => void
}

function CustomDropdown({
  value,
  options,
  placeholder,
  onChange,
}: CustomDropdownProps) {
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const selectedOption = options.find(
    (option) => option.value === value
  )

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false)
      }
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [])

  return (
    <div className="custom-dropdown" ref={dropdownRef}>
      <button
        type="button"
        className={`custom-dropdown-trigger ${isOpen ? 'open' : ''}`}
        onClick={() => setIsOpen((previous) => !previous)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span className={!selectedOption ? 'placeholder' : ''}>
          {selectedOption?.label || placeholder}
        </span>
        <span className="custom-dropdown-arrow">⌄</span>
      </button>

      {isOpen && (
        <div className="custom-dropdown-menu" role="listbox">
          {options.length === 0 ? (
            <p className="custom-dropdown-empty">
              No options available
            </p>
          ) : (
            options.map((option) => (
              <button
                type="button"
                role="option"
                aria-selected={value === option.value}
                className={`custom-dropdown-option ${
                  value === option.value ? 'selected' : ''
                }`}
                key={option.value}
                onClick={() => {
                  onChange(option.value)
                  setIsOpen(false)
                }}
              >
                {option.label}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}

export default CustomDropdown
