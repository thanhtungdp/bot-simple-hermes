import { createComment, listComments, openComments } from './operations/comments'

export { removeOrphanComments } from './orphans'
export { recordNote } from './record-note'
export const commentOperations = [listComments, createComment, openComments]
