import { Avatar, avatarSrc } from '@simple/ui-web'
import { useMe } from './session'

export function MyFace({ size }: { size: number }) {
  const { name, avatar } = useMe()
  return <Avatar name={name} size={size} image={avatar ? avatarSrc(avatar) : undefined} />
}
