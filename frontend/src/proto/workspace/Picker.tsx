import { useLayoutEffect, useRef, useState } from 'react'

type PickerProps = {
  names: string[]
  current: number
  onChange: (index: number) => void
  // Harness chrome only: the second picker on the auth page sits at the top.
  position?: 'top'
}

// Harness chrome, copied from the ps-prototype PICKER.md spec. Not part of the design being judged.
export default function Picker({ names, current, onChange, position }: PickerProps) {
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])
  const [box, setBox] = useState({ left: 0, width: 0 })
  const [ready, setReady] = useState(false)

  useLayoutEffect(() => {
    const move = () => {
      const el = itemRefs.current[current]
      if (el) {
        setBox({ left: el.offsetLeft, width: el.offsetWidth })
      }
    }
    move()
    window.addEventListener('resize', move)
    return () => window.removeEventListener('resize', move)
  }, [current, names])

  useLayoutEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)))
    return () => cancelAnimationFrame(id)
  }, [])

  return (
    <nav className="proto-picker" aria-label="Prototype variants" data-ready={ready ? '' : undefined} data-position={position}>
      <span
        className="proto-picker-highlight"
        aria-hidden="true"
        style={{ width: box.width, transform: `translateX(${box.left}px)` }}
      />
      {names.map((name, index) => (
        <button
          key={name}
          type="button"
          ref={(el) => {
            itemRefs.current[index] = el
          }}
          className="proto-picker-item"
          data-active={index === current ? '' : undefined}
          aria-current={index === current ? 'true' : undefined}
          onClick={() => onChange(index)}
        >
          {name}
        </button>
      ))}
    </nav>
  )
}
