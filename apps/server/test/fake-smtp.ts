import { createServer } from 'node:net'

/** Máy chủ thư tối giản: nhận mọi thư, hoặc từ chối đăng nhập khi được yêu cầu. */
export async function startFakeSmtp() {
  const mails: string[] = []
  const server = createServer((socket) => {
    let data: string | undefined
    const reply = (line: string) => socket.write(`${line}\r\n`)
    reply('220 thử')
    socket.on('error', () => {})
    socket.on('data', (chunk) => {
      const text = chunk.toString()
      if (data !== undefined) {
        data += text
        if (data.endsWith('\r\n.\r\n')) {
          mails.push(data)
          data = undefined
          reply('250 đã nhận')
        }
        return
      }
      for (const line of text.split('\r\n').filter(Boolean)) {
        if (/^DATA/i.test(line)) {
          data = ''
          reply('354 gửi đi')
        } else if (/^QUIT/i.test(line)) socket.end('221 chào\r\n')
        else reply('250 được')
      }
    })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as { port: number }
  return { port, mails, close: () => new Promise((resolve) => server.close(resolve)) }
}
