import { Avatar, avatarSrc } from '@simple/ui-web'
import { useChat } from '../../app/chat-provider'

/** Ảnh đại diện của một người theo danh bạ, chưa có ảnh thì là chữ cái đầu của tên. */
export function PersonFace(props: { id: string | null; name: string; size?: number }) {
  const { id, name, size } = props
  const avatar = useChat((state) => (id ? state.people[id]?.avatar : null))
  return <Avatar name={name} size={size} image={avatar ? avatarSrc(avatar) : undefined} />
}
