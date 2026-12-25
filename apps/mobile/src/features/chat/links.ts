const LINK = /\bhttps?:\/\/[^\s<>"']+/gi
/** Dấu câu đứng cuối thường thuộc về câu văn, không thuộc về link. */
const TRAILING = /[.,;:!?)\]}]+$/

export const reachLinks = (text: string) =>
  [...text.matchAll(LINK)].map((match) => {
    const url = match[0].replace(TRAILING, '')
    return { start: match.index, end: match.index + url.length, url }
  })
