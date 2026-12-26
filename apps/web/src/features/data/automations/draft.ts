import type {
  Automation,
  AutomationAction,
  AutomationTrigger,
  Field,
  Filter,
  Table,
} from '@simple/contracts'
import { isComputed, kindOf } from '@simple/contracts/table-values'
import type { MessageKey, Translate } from '@simple/i18n'
import type { IconName } from '@simple/ui-web'
import { isComplete } from '../toolbar/filter-ops'

/** Bản đang sửa. Chưa có `id` là chưa lưu. */
export interface Draft {
  id?: string
  name: string
  trigger: AutomationTrigger
  filter: Filter
  actions: AutomationAction[]
}

export const TRIGGER_ICONS: Record<AutomationTrigger['type'], IconName> = {
  created: 'plus',
  updated: 'pencil',
  date: 'calendar',
}
export const ACTION_ICONS: Record<AutomationAction['type'], IconName> = {
  message: 'chat',
  bot: 'bulb',
  webhook: 'connect',
}

export const dateFields = (fields: readonly Field[]) =>
  fields.filter((field) => kindOf(field) === 'date')
/** Cột máy tự điền không bao giờ được sửa, nên không theo dõi được. */
export const watchable = (fields: readonly Field[]) =>
  fields.filter(({ type }) => !isComputed(type))

export const NO_FILTER: Filter = { match: 'all', conditions: [] }
export const toDraft = ({ id, name, trigger, filter, actions }: Automation): Draft => ({
  id,
  name,
  trigger,
  filter,
  actions,
})

export const freshAction = (type: AutomationAction['type']): AutomationAction =>
  type === 'message'
    ? { type, conversationId: '', text: '' }
    : type === 'bot'
      ? { type, agentId: '', text: '' }
      : { type, url: '' }

const ready = (action: AutomationAction) =>
  action.type === 'message'
    ? Boolean(action.conversationId && action.text.trim())
    : action.type === 'bot'
      ? Boolean(action.agentId && action.text.trim())
      : /^https?:\/\/[^\s/]+/.test(action.url)

export const canSave = ({ name, actions, filter }: Draft) =>
  Boolean(name.trim()) &&
  actions.length > 0 &&
  actions.every(ready) &&
  filter.conditions.every(isComplete)

interface Places {
  /** Nhóm và bot chọn sẵn. */
  conversationId: string
  agentId: string
}

export interface Recipe {
  icon: IconName
  draft: Draft
}

/** Vài mẫu dựng từ chính các cột của bảng, để bắt đầu không phải từ trang trắng. */
export function recipesFor(table: Table, t: Translate, places: Places): Recipe[] {
  const { fields, name } = table
  const [primary] = fields
  if (!primary) return []
  const column = `{${primary.name}}`
  const status = fields.find(({ type }) => type === 'select')
  const due = dateFields(fields).find((field) => field.due) ?? dateFields(fields)[0]
  const person = fields.find(({ type }) => type === 'person')
  const call = person ? ` @{${person.name}}` : ''
  const message = (text: string): AutomationAction[] => [
    { type: 'message', conversationId: places.conversationId, text: text + call },
  ]
  const recipe = (
    icon: IconName,
    title: string,
    trigger: AutomationTrigger,
    actions: AutomationAction[],
  ): Recipe => ({ icon, draft: { name: title, trigger, filter: NO_FILTER, actions } })
  return [
    recipe(
      'plus',
      t('automation.recipe.new'),
      { type: 'created' },
      message(t('automation.recipe.newText', { table: name, column })),
    ),
    ...(status
      ? [
          recipe(
            'tag',
            t('automation.recipe.status', { column: status.name }),
            { type: 'updated', field: status.id },
            message(`${column}: {${status.name}}`),
          ),
        ]
      : []),
    ...(due
      ? [
          recipe(
            'calendar',
            t('automation.recipe.due', { column: due.name }),
            { type: 'date', field: due.id, days: -1, hour: 8 },
            message(t('automation.recipe.dueText', { date: `${due.name} {${due.name}}`, column })),
          ),
        ]
      : []),
    ...(places.agentId
      ? [
          recipe('bulb', t('automation.recipe.bot'), { type: 'created' }, [
            {
              type: 'bot',
              agentId: places.agentId,
              text: t('automation.recipe.botText', { column }),
            },
          ]),
        ]
      : []),
  ]
}

export const triggerLabel = (type: AutomationTrigger['type']) =>
  `automation.on.${type}` as MessageKey
export const actionLabel = (type: AutomationAction['type']) =>
  `automation.act.${type}` as MessageKey

export const dayLabel = (t: Translate, days: number) =>
  days === 0
    ? t('automation.day.same')
    : t(days < 0 ? 'automation.day.before' : 'automation.day.after', { count: Math.abs(days) })

/** Một câu nói tự động hóa này làm gì. */
export function describe(t: Translate, table: Table, { trigger, actions }: Automation): string {
  const field =
    trigger.type === 'created' ? undefined : table.fields.find(({ id }) => id === trigger.field)
  const when =
    trigger.type === 'date'
      ? `${dayLabel(t, trigger.days)}: ${field?.name ?? '…'}`
      : t(triggerLabel(trigger.type)) + (field ? `: ${field.name}` : '')
  return `${when} · ${actions.map(({ type }) => t(actionLabel(type))).join(', ')}`
}
