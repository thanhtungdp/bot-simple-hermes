import { useState } from 'react'

/** Mã của link nằm sau dấu # nên không đi vào log của máy chủ hay proxy. */
export const useLinkToken = () => useState(() => location.hash.slice(1))[0]
