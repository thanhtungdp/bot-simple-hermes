import { dataApi, describeError } from '@simple/chat-core'
import type { Base, TemplateInfo } from '@simple/contracts'
import { Button, cx, Dialog, Icon, type IconName, Switch, TextField } from '@simple/ui-web'
import { type FormEvent, useEffect, useState } from 'react'
import { useLocale } from '../../../app/locale'
import { useTask } from '../../../lib/use-task'
import { useDataStore } from '../use-data'

const LOOKS: Record<string, { icon: IconName; color: string }> = {
  b2b: { icon: 'briefcase', color: 'blue' },
  farm: { icon: 'leaf', color: 'green' },
  agency: { icon: 'megaphone', color: 'pink' },
  trade: { icon: 'shop', color: 'yellow' },
  install: { icon: 'tools', color: 'purple' },
}

function StartCard(props: {
  picked: boolean
  look: { icon: IconName; color: string } | undefined
  name: string
  hint: string
  onPick: () => void
}) {
  const { icon, color } = props.look ?? { icon: 'table', color: 'gray' }
  return (
    <button
      type="button"
      aria-pressed={props.picked}
      onClick={props.onPick}
      className={cx(
        'flex items-start gap-3 rounded-2xl border-2 p-3 text-left',
        props.picked ? 'border-accent' : 'border-line',
      )}
    >
      <span
        style={{
          background: `var(--s-choice-${color})`,
          color: `var(--s-choice-${color}-ink)`,
        }}
        className="grid size-11 shrink-0 place-items-center rounded-xl"
      >
        <Icon name={icon} />
      </span>
      <span className="min-w-0">
        <span className="block font-semibold">{props.name}</span>
        <span className="block text-[13px] text-muted">{props.hint}</span>
      </span>
    </button>
  )
}

/** Tạo bộ trống, hoặc lấy một mẫu theo ngành có sẵn các bảng, cột và cách xem. */
export function NewBaseDialog(props: { onClose: () => void; onCreated: (base: Base) => void }) {
  const { t, locale } = useLocale()
  const store = useDataStore()
  const [name, setName] = useState('')
  const [templates, setTemplates] = useState<TemplateInfo[]>([])
  const [picked, setPicked] = useState<string>()
  const [samples, setSamples] = useState(true)
  const { busy, error, run } = useTask()
  useEffect(() => {
    // Không lấy được mẫu thì vẫn tạo bộ trống được.
    dataApi.templates(locale).then(
      ({ items }) => setTemplates(items),
      () => {},
    )
  }, [locale])
  const template = templates.find(({ id }) => id === picked)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      const given = name.trim()
      const base = template
        ? await dataApi.applyTemplate(template.id, {
            ...(given && { name: given }),
            locale,
            samples,
          })
        : await dataApi.createBase(given)
      await store.refreshBases()
      props.onCreated(base)
    })
  }
  return (
    <Dialog
      open
      wide
      title={t('data.newBase')}
      onClose={props.onClose}
      closeLabel={t('common.close')}
    >
      <form onSubmit={submit} className="flex flex-col gap-5">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{t('data.template')}</legend>
          <div className="grid gap-2 min-[600px]:grid-cols-2">
            <StartCard
              picked={!template}
              look={undefined}
              name={t('data.blankBase')}
              hint={t('data.blankBaseHint')}
              onPick={() => setPicked(undefined)}
            />
            {templates.map((item) => (
              <StartCard
                key={item.id}
                picked={item.id === picked}
                look={LOOKS[item.id]}
                name={item.name}
                hint={item.tables.map((table) => table.name).join(', ')}
                onPick={() => setPicked(item.id)}
              />
            ))}
          </div>
        </fieldset>
        {template && (
          <div className="flex flex-col gap-2">
            <p className="text-[14px] text-muted">{template.description}</p>
            <Switch
              label={
                <span>
                  <span className="block font-semibold">{t('data.samples')}</span>
                  <span className="block text-[13px] text-muted">{t('data.samplesHint')}</span>
                </span>
              }
              checked={samples}
              onChange={setSamples}
            />
          </div>
        )}
        <TextField
          label={t('data.baseName')}
          placeholder={template?.name ?? t('data.baseExample')}
          hint={t('data.newBaseHint')}
          value={name}
          onChange={setName}
          maxLength={80}
          required={!template}
          error={error ? describeError(t, error) : undefined}
        />
        <Button type="submit" loading={busy} className="self-start">
          {t('data.newBase')}
        </Button>
      </form>
    </Dialog>
  )
}
