import { Tooltip } from '@mantine/core'
import type { Viewer } from '../api/hub'
import { useUser } from '../context/UserContext'
import PersonAvatar from './PersonAvatar'

type PresenceProps = {
  viewers: Viewer[]
}

// Who else has the workspace open.
function Presence({ viewers }: PresenceProps) {
  const { identity } = useUser()
  const others = viewers.filter((viewer) => viewer.userId !== identity.userId)

  if (others.length === 0) {
    return null
  }

  return (
    <div className="presence" role="group" aria-label={`Online now: ${others.map((viewer) => viewer.displayName).join(', ')}`}>
      {others.map((viewer) => (
        <Tooltip key={viewer.userId} label={`${viewer.displayName} is here`} openDelay={200}>
          <span className="presence__avatar">
            <PersonAvatar name={viewer.displayName} />
          </span>
        </Tooltip>
      ))}
    </div>
  )
}

export default Presence
