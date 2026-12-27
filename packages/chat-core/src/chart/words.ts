import type { Translate } from '@simple/i18n'
import type { ChartChange } from './changes'
import type { HolderOf } from './holders'
import type { ChartIssue } from './issues'

/** Chỉ báo trên thẻ và trong chi tiết ghế những việc nhìn vào không thấy được. Đủ hết thì ở danh sách. */
export const HIDDEN_ISSUES: ChartIssue['kind'][] = ['sameDuty', 'botAlone']

export const issueText = (t: Translate, { kind, duty = '', other = '' }: ChartIssue) =>
  t(`chart.issue.${kind}`, { duty, other })

/** Một ghế thiếu nhiều thứ vẫn là một chỗ phải sửa. */
export function issuePlaces(issues: ChartIssue[]) {
  const places = new Map<string, { issue: ChartIssue; all: ChartIssue[] }>()
  for (const issue of issues) {
    const key = issue.seatId ?? issue.departmentId ?? ''
    const known = places.get(key)
    if (known) known.all.push(issue)
    else places.set(key, { issue, all: [issue] })
  }
  return [...places.entries()].map(([key, place]) => ({ key, ...place }))
}

export function changeText(t: Translate, holderOf: HolderOf, change: ChartChange) {
  const { kind } = change
  if (kind === 'layout') return t('chart.change.layout')
  if (kind === 'holder') {
    const who = holderOf(change.holderId)?.name
    const { name } = change
    return who ? t('chart.change.holder', { who, name }) : t('chart.change.vacate', { name })
  }
  if (kind === 'moveSeat') {
    const outside = t('chart.outside')
    return t('chart.change.moveSeat', {
      name: change.name,
      from: change.from || outside,
      to: change.to || outside,
    })
  }
  return t(`chart.change.${kind}`, { name: '', from: '', to: '', ...change })
}
