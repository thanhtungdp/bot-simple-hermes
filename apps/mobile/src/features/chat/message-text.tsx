import type { Mention } from '@simple/contracts'
import { findMentions } from '@simple/contracts/mentions'
import { memo, useMemo } from 'react'
import { Linking, Text } from 'react-native'
import { EnrichedMarkdownText, type MarkdownStyle } from 'react-native-enriched-markdown'
import { makeStyles, useLook } from '../../state/theme'
import type { Weight } from '../../state/typeface'
import { font, MAX_SCALE } from '../../ui/text'
import { reachLinks } from './links'

/** Cỡ và kiểu chữ người dùng chọn trong Cài đặt, dùng cho mọi tin. */
const useStyles = makeStyles((look) => ({
  text: font(look, look.reading.size, look.reading.bold ? 600 : 400, 1.42),
  mine: { color: look.bubbleMeInk },
  theirs: { color: look.ink },
  link: { color: look.accent, textDecorationLine: 'underline' },
  mineLink: { textDecorationLine: 'underline' },
  mention: look.face[600],
}))
export const useReading = () => useStyles()

export const openLink = (url: string) => {
  if (/^(https?|mailto|tel):/i.test(url)) void Linking.openURL(url).catch(() => {})
}

/** Tin của người: chữ thường, có link và tên được gọi. */
export const PlainText = memo(function PlainText({
  text,
  mentions = [],
  mine,
  tail,
}: {
  text: string
  mentions?: Mention[] | undefined
  mine: boolean
  /** Khoảng trống cuối câu, chừa chỗ cho giờ nằm cùng dòng. */
  tail: string
}) {
  const styles = useStyles()
  const parts = useMemo(() => split(text, mentions), [text, mentions])
  return (
    <Text
      maxFontSizeMultiplier={MAX_SCALE}
      style={[styles.text, mine ? styles.mine : styles.theirs]}
    >
      {parts.map((part) =>
        part.kind === 'text' ? (
          part.text
        ) : part.kind === 'link' ? (
          <Text
            key={part.at}
            accessibilityRole="link"
            onPress={() => openLink(part.url)}
            style={mine ? styles.mineLink : styles.link}
          >
            {part.text}
          </Text>
        ) : (
          <Text key={part.at} style={styles.mention}>
            {part.text}
          </Text>
        ),
      )}
      {tail}
    </Text>
  )
})

type Part =
  | { kind: 'text'; text: string }
  | { kind: 'link'; text: string; url: string; at: number }
  | { kind: 'mention'; text: string; at: number }

function split(text: string, mentions: Mention[]): Part[] {
  const marks = [
    ...findMentions(text, mentions).map(({ start, end }) => ({ start, end, url: '' })),
    ...reachLinks(text),
  ].sort((a, b) => a.start - b.start)
  const parts: Part[] = []
  let from = 0
  for (const { start, end, url } of marks) {
    if (start < from) continue
    if (start > from) parts.push({ kind: 'text', text: text.slice(from, start) })
    const piece = text.slice(start, end)
    parts.push(
      url
        ? { kind: 'link', text: piece, url, at: start }
        : { kind: 'mention', text: piece, at: start },
    )
    from = end
  }
  if (from < text.length) parts.push({ kind: 'text', text: text.slice(from) })
  return parts
}

/** Ảnh từ web lạ có thể dùng để theo dõi người đọc, nên chỉ hiện thành link. */
const withoutImages = (text: string) =>
  text.replace(/!\[([^\]]*)\]\(([^)\s]+)[^)]*\)/g, (_, alt, url) => `[${alt || url}](${url})`)

function useMarkdownStyle(): MarkdownStyle {
  const look = useLook()
  return useMemo(() => {
    const { size, bold } = look.reading
    const face = (weight: Weight) => {
      const { fontFamily, fontWeight } = look.face[weight]
      return { ...(fontFamily && { fontFamily }), fontWeight: `${fontWeight}` }
    }
    const strong = face(700)
    const text = {
      ...face(bold ? 600 : 400),
      fontSize: size,
      lineHeight: Math.round(size * 1.42),
      color: look.ink,
      marginTop: 0,
      marginBottom: 8,
    }
    const heading = (scale: number) => ({
      ...text,
      ...face(700),
      fontSize: size * scale,
      lineHeight: Math.round(size * scale * 1.35),
      marginTop: 6,
    })
    const mono = process.env.EXPO_OS === 'ios' ? 'Menlo' : 'monospace'
    return {
      paragraph: text,
      h1: heading(1.2),
      h2: heading(1.1),
      h3: heading(1),
      h4: heading(1),
      h5: heading(1),
      h6: heading(1),
      strong: {
        ...strong,
        fontWeight: strong.fontWeight === 'normal' ? 'normal' : 'bold',
      },
      list: { ...text, bulletColor: look.ink, markerColor: look.ink, itemSpacing: 4 },
      blockquote: {
        ...text,
        color: look.muted,
        borderColor: look.accent,
        borderWidth: 3,
        gapWidth: 10,
      },
      link: { color: look.accent, underline: true },
      code: {
        fontFamily: mono,
        fontSize: size * 0.88,
        backgroundColor: look.secondary,
        color: look.ink,
      },
      codeBlock: {
        ...text,
        fontFamily: mono,
        fontWeight: '400',
        fontSize: size * 0.86,
        lineHeight: Math.round(size * 1.3),
        backgroundColor: look.secondary,
        borderRadius: 12,
        borderWidth: 0,
        padding: 12,
      },
      table: {
        ...text,
        fontSize: size * 0.92,
        headerBackgroundColor: look.secondary,
        headerTextColor: look.ink,
        rowEvenBackgroundColor: look.surface,
        rowOddBackgroundColor: look.surface,
        borderColor: look.line,
        borderRadius: 10,
      },
      thematicBreak: { color: look.line, height: 1, marginTop: 8, marginBottom: 8 },
    } as MarkdownStyle
  }, [look])
}

/** Câu trả lời của bot. Phân tích và đo chữ ở phần gốc của máy, không chiếm luồng xử lý của app. */
export const BotText = memo(function BotText({ text, live }: { text: string; live?: boolean }) {
  const style = useMarkdownStyle()
  return (
    <EnrichedMarkdownText
      markdown={withoutImages(text)}
      markdownStyle={style}
      flavor="github"
      selectable={false}
      allowTrailingMargin={false}
      maxFontSizeMultiplier={MAX_SCALE}
      streamingAnimation={live ?? false}
      onLinkPress={({ url }) => openLink(url)}
    />
  )
})
