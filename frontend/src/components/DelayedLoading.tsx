import { useEffect, useState } from 'react'
import './DelayedLoading.css'

// A fast answer comes back before this, so the text never flashes; a slow one doesn't leave the page blank.
const LOADING_DELAY_MS = 1000

// Shown while the app asks the server who is logged in.
function DelayedLoading() {
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    const timeoutId = window.setTimeout(() => setIsVisible(true), LOADING_DELAY_MS)
    return () => window.clearTimeout(timeoutId)
  }, [])

  if (!isVisible) {
    return null
  }

  return (
    <p className="delayed-loading" role="status">
      Loading…
    </p>
  )
}

export default DelayedLoading
