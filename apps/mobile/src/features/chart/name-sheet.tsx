import { cleanName } from '@simple/chat-core'
import { useState } from 'react'
import { View } from 'react-native'
import { useLocale } from '../../state/locale'
import { makeStyles } from '../../state/theme'
import { Button } from '../../ui/button'
import { Field } from '../../ui/field'
import { Sheet } from '../../ui/sheet'

const useStyles = makeStyles(() => ({
  form: { paddingHorizontal: 22, paddingTop: 10, gap: 16 },
}))

/** Hỏi một cái tên. */
export function NameSheet(props: {
  title: string
  value?: string
  onSave: (name: string) => void
  onClose: () => void
}) {
  const { t } = useLocale()
  const styles = useStyles()
  const [name, setName] = useState(props.value ?? '')
  const save = () => {
    if (!name.trim()) return
    props.onClose()
    props.onSave(cleanName(name))
  }
  return (
    <Sheet title={props.title} onClose={props.onClose}>
      <View style={styles.form}>
        <Field
          label={t('chart.name')}
          value={name}
          onChangeText={setName}
          maxLength={60}
          autoFocus
          autoCapitalize="sentences"
          returnKeyType="done"
          onSubmitEditing={save}
        />
        <Button disabled={!name.trim()} onPress={save}>
          {t('common.save')}
        </Button>
      </View>
    </Sheet>
  )
}
