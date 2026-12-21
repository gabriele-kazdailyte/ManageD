import { Loader } from '@mantine/core'
import { IconAlertCircle } from '@tabler/icons-react'
import './StatusBanner.css'

type StatusBannerProps = {
  message: string | null
  // "warn" is for something that should fix itself (reconnecting), so it shows a spinner.
  tone?: 'error' | 'warn'
}

// A pill at the top of the page for errors and connection problems.
function StatusBanner({ message, tone = 'error' }: StatusBannerProps) {
  if (!message) {
    return null
  }

  return (
    <div className={`status-banner status-banner--${tone}`} role="alert">
      {tone === 'warn' ? <Loader size={14} color="currentColor" aria-hidden="true" /> : <IconAlertCircle size={16} aria-hidden="true" />}
      <span>{message}</span>
    </div>
  )
}

export default StatusBanner
