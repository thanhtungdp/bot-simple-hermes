interface Spot {
  conversationId: string
  threadId?: string | null | undefined
  topicId?: string | null | undefined
}

/** Địa chỉ trong app của một luồng trả lời, một topic, hoặc cả cuộc trò chuyện. */
export function placePath({ conversationId, threadId, topicId }: Spot): string {
  if (threadId) return `/c/${conversationId}/t/${threadId}`
  return `/c/${conversationId}${topicId ? `/topic/${topicId}` : ''}`
}

/** Mở đúng chỗ rồi nhảy tới một tin. */
export const messagePath = (message: Spot & { seq: number }) =>
  `${placePath(message)}?at=${message.seq}`
