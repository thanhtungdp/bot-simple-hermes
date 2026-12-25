import type { Agent, BotModels } from '@simple/contracts'
import { searchKey } from '@simple/i18n'
import { Button, cx, Icon, Spinner, TextField, toast } from '@simple/ui-web'
import { useCallback, useEffect, useState } from 'react'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { ApiError } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'
import { CommandLine } from '../setup/command-line'
import { usageApi } from '../usage/usage-api'

const MANY = 8
/** Có nhà cung cấp đưa ra hàng trăm mô hình. */
const MAX_SHOWN = 60
const ADD_PROVIDER = 'hermes model'

interface Choice {
  provider: string
  model: string
}

/** Đổi mô hình ngay trên Hermes, không chờ nút Lưu. */
export function ModelField({ agent }: { agent: Agent }) {
  const { t } = useLocale()
  const [list, setList] = useState<BotModels>()
  const [loadError, setLoadError] = useState<unknown>()
  const [query, setQuery] = useState('')
  const [changing, setChanging] = useState<Choice>()
  const [warning, setWarning] = useState<{ choice: Choice; text: string }>()
  const { busy, error, run } = useTask()
  const sharing = useChat((state) => state.agents)
    .filter(({ id, serverId, profile }) => {
      return id !== agent.id && serverId === agent.serverId && profile === agent.profile
    })
    .map(({ name }) => name)

  const load = useCallback(
    async (refresh: boolean) => setList(await usageApi.models(agent.id, refresh)),
    [agent.id],
  )
  useEffect(() => void load(false).catch(setLoadError), [load])

  const choose = (choice: Choice, confirmed = false) =>
    run(async () => {
      setChanging(choice)
      setWarning(undefined)
      try {
        await usageApi.setModel(agent.id, { ...choice, confirmed })
        toast(t('model.changed', { model: choice.model }))
        // Rời một địa chỉ chưa đặt tên thì Hermes bỏ luôn nó khỏi danh sách.
        await load(false)
      } catch (failure) {
        if (!(failure instanceof ApiError && failure.code === 'conflict')) throw failure
        setWarning({ choice, text: failure.message })
      } finally {
        setChanging(undefined)
      }
    })

  if (loadError) return <p className="text-sm text-muted">{describeError(t, loadError)}</p>
  if (!list) return <Spinner />
  const key = searchKey(query.trim())
  const all = list.providers.flatMap(({ id, name, models }) =>
    models.map((model) => ({ provider: id, providerName: name, model })),
  )
  const matching = all.filter((item) =>
    searchKey(`${item.model} ${item.providerName}`).includes(key),
  )
  const same = (a: Choice | undefined, b: Choice) =>
    a?.provider === b.provider && a.model === b.model
  const now = all.find(({ provider, model }) => provider === list.provider && model === list.model)
  return (
    <div className="flex flex-col gap-3">
      <p>
        <span className="block text-[13px] text-muted">{t('model.now')}</span>
        <span className="font-semibold wrap-anywhere">{list.model ?? t('model.none')}</span>
        {(now?.providerName ?? list.provider) && (
          <span className="text-muted">{`, ${now?.providerName ?? list.provider}`}</span>
        )}
      </p>
      <p className="text-[13px] text-muted">
        {t('model.hint')}
        {sharing.length > 0 && ` ${t('model.shared', { names: sharing.join(', ') })}`}
      </p>
      {all.length > MANY && (
        <TextField label={t('model.find')} type="search" value={query} onChange={setQuery} />
      )}
      {warning && (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-2xl bg-secondary p-4">
          <p className="text-sm whitespace-pre-line">{warning.text}</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void choose(warning.choice, true)}>
              {t('model.useAnyway', { model: warning.choice.model })}
            </Button>
            <Button variant="quiet" onClick={() => setWarning(undefined)}>
              {t('common.cancel')}
            </Button>
          </div>
        </div>
      )}
      <FormError message={error ? describeError(t, error) : undefined} />
      {matching.length === 0 && <p className="text-muted">{t('model.missing')}</p>}
      <ul className="max-h-72 overflow-y-auto rounded-2xl bg-row p-1.5 empty:hidden">
        {matching.slice(0, MAX_SHOWN).map((item) => {
          const current = same(now, item)
          return (
            <li key={`${item.provider} ${item.model}`}>
              <button
                type="button"
                aria-pressed={current}
                disabled={busy || current}
                onClick={() => void choose({ provider: item.provider, model: item.model })}
                className={cx(
                  'flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-1.5 text-left',
                  current ? 'text-accent' : 'hover:bg-hover',
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold wrap-anywhere">{item.model}</span>
                  <span className="block text-[13px] text-muted">{item.providerName}</span>
                </span>
                {current && <Icon name="check" size={20} />}
                {same(changing, item) && <Spinner />}
              </button>
            </li>
          )
        })}
      </ul>
      {matching.length > MAX_SHOWN && (
        <p className="text-[13px] text-muted">
          {t('model.more', { count: matching.length - MAX_SHOWN })}
        </p>
      )}
      <div>
        <Button
          variant="quiet"
          icon="retry"
          loading={busy && !changing}
          onClick={() => void run(() => load(true))}
        >
          {t('model.refresh')}
        </Button>
      </div>
      <p className="text-[13px] text-muted">{t('model.addProvider')}</p>
      <CommandLine>{ADD_PROVIDER}</CommandLine>
    </div>
  )
}
