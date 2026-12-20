import { Avatar } from '@mantine/core'

type PersonAvatarProps = {
  name: string
  size?: number
}

// A round avatar with the person's first letter.
function PersonAvatar({ name, size = 28 }: PersonAvatarProps) {
  return (
    <Avatar size={size} radius="xl" styles={{ root: { background: 'var(--avatar-bg)', color: 'var(--accent-text)', fontWeight: 600 } }}>
      {name.trim().charAt(0).toUpperCase() || 'U'}
    </Avatar>
  )
}

export default PersonAvatar
