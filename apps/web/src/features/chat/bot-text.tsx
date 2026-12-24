import { lazy, memo, Suspense } from 'react'

const BotMarkdown = lazy(() => import('./markdown'))

export const BotText = memo(function BotText({ text }: { text: string }) {
  return (
    <Suspense fallback={<span className="whitespace-pre-wrap">{text}</span>}>
      <BotMarkdown text={text} />
    </Suspense>
  )
})
