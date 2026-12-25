import type { Message, Quote } from '@simple/contracts'
import { QUOTE_LENGTH } from '@simple/contracts/limits'

export const quoteOf = ({ id, seq, sender, text, files, expiresAt, erased }: Message): Quote => ({
  id,
  seq,
  sender,
  text: text.slice(0, QUOTE_LENGTH),
  files: files.slice(0, 1),
  expiresAt,
  erased,
})

export const isGone = ({ erased, expiresAt }: Quote) =>
  erased || (expiresAt !== null && Date.parse(expiresAt) <= Date.now())
