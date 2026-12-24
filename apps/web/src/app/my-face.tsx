import { Avatar } from '@simple/ui-web'
import { useMe } from './session'

export function MyFace({ size }: { size: number }) {
  const { name, avatar } = useMe()
  return <Avatar name={name} size={size} image={avatar ? `/v1/avatars/${avatar}` : undefined} />
}
