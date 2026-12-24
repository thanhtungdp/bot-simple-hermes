/** Chạy `pass` mỗi khi được gọi. Đang chạy mà gọi tiếp thì chạy thêm đúng một vòng nữa. */
export function createLoop(pass: () => Promise<void>): () => Promise<void> {
  let running: Promise<void> | undefined
  let again = false

  const run = async () => {
    do {
      again = false
      await pass()
    } while (again)
  }

  return () => {
    if (running) again = true
    else {
      running = run().finally(() => {
        running = undefined
      })
    }
    return running
  }
}
