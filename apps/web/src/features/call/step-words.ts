import type { RunStep } from '@simple/contracts'
import type { MessageKey } from '@simple/i18n'
import type { IconName } from '@simple/ui-web'

interface StepWords {
  key: MessageKey
  icon: IconName
  /** Chi tiết dễ hiểu với người dùng, như từ khóa hay tên file. Câu lệnh thì không. */
  detail?: true
}

/** Tên công cụ đổi theo từng agent, nên dò theo từ có trong tên. Dòng trên được xét trước. */
const WORDS: [RegExp, StepWords][] = [
  [/session_search|memory/, { key: 'call.doMemory', icon: 'clock' }],
  [/web_search/, { key: 'call.doSearch', icon: 'search', detail: true }],
  [/web_|url|fetch/, { key: 'call.doWeb', icon: 'link', detail: true }],
  [/browser|computer|screen/, { key: 'call.doScreen', icon: 'screen' }],
  [/image|vision|video/, { key: 'call.doImage', icon: 'image' }],
  [/search_files|read_file|list_dir/, { key: 'call.doRead', icon: 'file', detail: true }],
  [/write|patch|edit/, { key: 'call.doWrite', icon: 'pencil', detail: true }],
  [/terminal|execute|process|shell|bash/, { key: 'call.doRun', icon: 'play' }],
  [/skill/, { key: 'call.doSkill', icon: 'connect' }],
  [/delegate|agent/, { key: 'call.doHelp', icon: 'users' }],
  [/todo|cron/, { key: 'call.doPlan', icon: 'check' }],
]
const OTHER: StepWords = { key: 'call.doOther', icon: 'connect' }

const fileName = (path: string) => (/^\S*\/\S+$/.test(path) ? path.split('/').at(-1) : path)

export function wordsOf({ label, detail }: Pick<RunStep, 'label' | 'detail'>) {
  const words = WORDS.find(([name]) => name.test(label.toLowerCase()))?.[1] ?? OTHER
  const { key, icon } = words
  if (!words.detail || !detail) return { key, icon, detail: null }
  return { key, icon, detail: key === 'call.doWeb' ? detail : (fileName(detail) ?? null) }
}

const SHOWN = 3

/** Vài việc gần nhất. Việc giống hệt nhau liền nhau thì gộp lại, giữ trạng thái mới nhất. */
export function recentSteps(steps: RunStep[]) {
  const rows: (ReturnType<typeof wordsOf> & { id: string; status: RunStep['status'] })[] = []
  for (const step of steps) {
    const words = wordsOf(step)
    const last = rows.at(-1)
    if (last && last.key === words.key && last.detail === words.detail) last.status = step.status
    else rows.push({ ...words, id: step.id, status: step.status })
  }
  return rows.slice(-SHOWN)
}
