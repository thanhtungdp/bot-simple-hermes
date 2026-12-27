/** Địa chỉ của một ảnh đại diện. Trang nhúng trong app nhận thẳng ảnh, vì nó không đăng nhập. */
export const avatarSrc = (avatar: string) =>
  avatar.startsWith('data:') ? avatar : `/v1/avatars/${avatar}`
