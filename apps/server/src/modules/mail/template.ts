export interface MailContent {
  subject: string
  /** Mỗi phần tử là một đoạn văn. */
  body: string[]
  action?: { label: string; url: string }
}

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

/** Thư đơn giản, không ảnh và không mã theo dõi, để không bị chặn và đọc được ở mọi nơi. */
export function renderMail({ body, action }: MailContent, sender: string) {
  const text = [...body, ...(action ? [`${action.label}: ${action.url}`] : []), sender].join('\n\n')
  const paragraphs = body
    .map((line) => `<p style="margin:0 0 16px">${escapeHtml(line)}</p>`)
    .join('')
  const button = action
    ? `<p style="margin:24px 0"><a href="${escapeHtml(action.url)}" style="display:inline-block;padding:12px 24px;border:2px solid;border-radius:24px;font-weight:600;text-decoration:none">${escapeHtml(action.label)}</a></p><p style="margin:0 0 16px;font-size:13px;word-break:break-all">${escapeHtml(action.url)}</p>`
    : ''
  const html = `<div style="max-width:520px;margin:0 auto;padding:24px;font:16px/1.55 system-ui,sans-serif">${paragraphs}${button}<p style="margin:24px 0 0;font-weight:600">${escapeHtml(sender)}</p></div>`
  return { text, html }
}
