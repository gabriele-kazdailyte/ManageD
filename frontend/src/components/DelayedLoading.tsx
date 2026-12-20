import { useEffect, useState } from 'react'
import { Loader } from '@mantine/core'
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
    <div className="delayed-loading">
      <span className="delayed-loading__brand">ManageD</span>
      <Loader size={22} color="dark" aria-hidden="true" />
      <p role="status">Loading…</p>
    </div>
  )
}

export default DelayedLoading
