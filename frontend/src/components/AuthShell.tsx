import type { ReactNode } from 'react'
import './AuthShell.css'

// The page the screens before login sit on: a dotted canvas with four tilted cards in the corners.
const SHAPES = [
  { key: 'a', tint: '#fdf3c4', head: '#fbe9a0', lines: [70, 52, 60] },
  { key: 'b', tint: '#d9f3e3', head: '#c2edce', lines: [64, 80, 44] },
  { key: 'c', tint: '#e3f1f6', head: '#badfe7', lines: [56, 72] },
  { key: 'd', tint: '#e3eeee', head: '#6fb3b8', lines: [80, 46, 66] },
]

function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="auth-shell">
      {/* Decoration only: it has no meaning and can't be clicked. */}
      <div className="auth-shell__decor" aria-hidden="true">
        {SHAPES.map((shape) => (
          <div
            key={shape.key}
            className={`auth-shell__shape auth-shell__shape--${shape.key}`}
            style={{ '--shape-bg': shape.tint, '--shape-head': shape.head } as React.CSSProperties}
          >
            <span className="auth-shell__shape-head" />
            {shape.lines.map((width, index) => (
              <span key={index} className="auth-shell__shape-line" style={{ width: `${width}%` }} />
            ))}
          </div>
        ))}
      </div>
      {children}
    </div>
  )
}

export default AuthShell
