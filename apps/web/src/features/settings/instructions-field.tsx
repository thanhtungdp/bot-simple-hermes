import { Button, Spinner, TextArea, toast } from '@simple/ui-web'
import { useEffect, useState } from 'react'
import { useLocale } from '../../app/locale'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'

/** Lời dặn của bot nằm trên Hermes, nên có nút lưu riêng. */
export function InstructionsField({ agentId }: { agentId: string }) {
  const { t } = useLocale()
  const [saved, setSaved] = useState<string>()
  const [text, setText] = useState('')
  const [loadError, setLoadError] = useState<unknown>()
  const { busy, error, run } = useTask()
  useEffect(() => {
    api.instructions(agentId).then(({ instructions }) => {
      setSaved(instructions)
      setText(instructions)
    }, setLoadError)
  }, [agentId])
  if (loadError) return <p className="text-sm text-muted">{describeError(t, loadError)}</p>
  if (saved === undefined) return <Spinner />
  const save = () =>
    run(async () => {
      await api.setInstructions(agentId, text.trim())
      setSaved(text)
      toast(t('common.saved'))
    })
  return (
    <div className="flex flex-col items-start gap-3">
      <div className="w-full">
        <TextArea
          label={t('bots.instructions')}
          hint={t('bots.instructionsHint')}
          placeholder={t('bots.instructionsExample')}
          maxLength={20_000}
          value={text}
          onChange={setText}
        />
      </div>
      <FormError message={error ? describeError(t, error) : undefined} />
      <Button variant="secondary" loading={busy} disabled={text === saved} onClick={save}>
        {t('bots.instructionsSave')}
      </Button>
    </div>
  )
}
