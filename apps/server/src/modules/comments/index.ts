import { createComment, listComments, openComments } from './operations/comments'

export { openRoom } from './comments.repo'
export { removeOrphanComments } from './orphans'
export { recordNote } from './record-note'
export const commentOperations = [listComments, createComment, openComments]
