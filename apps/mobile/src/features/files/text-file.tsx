import { contentUrl } from '@simple/chat-core'
import type { FileInfo } from '@simple/contracts'
import { useEffect, useState } from 'react'
import { ActivityIndicator, ScrollView, View } from 'react-native'
import { authHeaders, serverOrigin } from '../../lib/server'
import { useLocale } from '../../state/locale'
import { makeStyles, useLook } from '../../state/theme'
import { Txt } from '../../ui/text'
import { BotText } from '../chat/message-text'

const MAX_BYTES = 256 * 1024

const useStyles = makeStyles((look) => ({
  page: { padding: 14, paddingBottom: 48 },
  sheet: { borderRadius: 16, padding: 16, backgroundColor: look.surface },
  code: { fontFamily: 'monospace', fontWeight: '400', fontSize: 13, lineHeight: 20 },
}))

export function TextFile({ file, markdown }: { file: FileInfo; markdown: boolean }) {
  const { t } = useLocale()
  const { accent } = useLook()
  const styles = useStyles()
  const [text, setText] = useState<string | null>()
  useEffect(() => {
    const stop = new AbortController()
    const load = async () => {
      const cut = file.size > MAX_BYTES && { range: `bytes=0-${MAX_BYTES - 1}` }
      const response = await fetch(serverOrigin() + contentUrl(file.id), {
        headers: { ...authHeaders(), ...cut },
        signal: stop.signal,
      })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      setText((await response.text()).replace(/\uFFFD+$/, ''))
    }
    load().catch(() => !stop.signal.aborted && setText(null))
    return () => stop.abort()
  }, [file])
  if (text === undefined) return <ActivityIndicator color={accent} style={{ flex: 1 }} />
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.sheet}>
        {text === null && <Txt tone="muted">{t('files.broken')}</Txt>}
        {text !== null && markdown && <BotText text={text} />}
        {text !== null && !markdown && (
          <Txt selectable style={styles.code}>
            {text}
          </Txt>
        )}
        {file.size > MAX_BYTES && (
          <Txt size={14} tone="muted" style={{ marginTop: 12 }}>
            {t('files.cut')}
          </Txt>
        )}
      </View>
    </ScrollView>
  )
}
