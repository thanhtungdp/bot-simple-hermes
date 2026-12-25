import { api } from '@simple/chat-core'
import type { BoardKind } from '@simple/contracts'
import { useState } from 'react'
import { View } from 'react-native'
import { useAct } from '../../lib/act'
import { useTask } from '../../lib/use-task'
import { useLocale } from '../../state/locale'
import { makeStyles } from '../../state/theme'
import { Button } from '../../ui/button'
import { Field } from '../../ui/field'
import { Sheet } from '../../ui/sheet'
import { WhenField } from '../../ui/when-field'

export type FormKind = Exclude<BoardKind, 'pin'>

const HOUR = 3_600_000
const MAX_OPTIONS = 10
const nextHour = () => new Date(Math.ceil((Date.now() + HOUR / 2) / HOUR) * HOUR)

const useStyles = makeStyles(() => ({ form: { paddingHorizontal: 22, gap: 14 } }))

/** Thêm ghi chú, bình chọn, hoặc hẹn giờ nhắc cả nhóm. */
export function BoardForm({
  kind,
  conversationId,
  onClose,
}: {
  kind: FormKind
  conversationId: string
  onClose: () => void
}) {
  const { t } = useLocale()
  const act = useAct()
  const styles = useStyles()
  const { busy, run } = useTask()
  const [text, setText] = useState('')
  const [due, setDue] = useState(nextHour)
  const [options, setOptions] = useState(['', ''])
  const filled = options.map((option) => option.trim()).filter(Boolean)
  const ready = text.trim() !== '' && (kind !== 'poll' || filled.length > 1)
  const save = () =>
    run(() =>
      act(async () => {
        await api.addToBoard(conversationId, {
          kind,
          text: text.trim(),
          ...(kind === 'poll' && { options: filled }),
          ...(kind === 'reminder' && { dueAt: due.toISOString() }),
        })
        onClose()
      }),
    )
  return (
    <Sheet title={t(`board.new.${kind}`)} onClose={onClose}>
      <View style={styles.form}>
        <Field
          label={t(`board.text.${kind}`)}
          autoFocus
          autoCapitalize="sentences"
          multiline={kind === 'note'}
          maxLength={1000}
          value={text}
          onChangeText={setText}
        />
        {kind === 'reminder' && (
          <WhenField
            label={t('board.when')}
            hint={t('board.whenHint')}
            value={due}
            onChange={setDue}
          />
        )}
        {kind === 'poll' &&
          options.map((option, index) => (
            <Field
              // biome-ignore lint/suspicious/noArrayIndexKey: các ô chỉ thêm ở cuối, chữ thì đang gõ
              key={index}
              label={t('board.option', { number: index + 1 })}
              autoCapitalize="sentences"
              maxLength={200}
              value={option}
              onChangeText={(next) =>
                setOptions(options.map((old, at) => (at === index ? next : old)))
              }
            />
          ))}
        {kind === 'poll' && options.length < MAX_OPTIONS && (
          <Button small variant="quiet" icon="plus" onPress={() => setOptions([...options, ''])}>
            {t('board.addOption')}
          </Button>
        )}
        <Button loading={busy} disabled={!ready} onPress={save}>
          {t('common.save')}
        </Button>
      </View>
    </Sheet>
  )
}
