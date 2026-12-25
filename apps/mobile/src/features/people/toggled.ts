import type { Contact } from './use-contacts'

/** Bấm lần đầu là chọn, bấm lần nữa là bỏ. */
export const toggled = (item: Contact) => (picked: readonly Contact[]) =>
  picked.some(({ id }) => id === item.id)
    ? picked.filter(({ id }) => id !== item.id)
    : [...picked, item]
