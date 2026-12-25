import type { RunStep } from '@simple/contracts'
import { expect, it } from 'vitest'
import { recentSteps, wordsOf } from './step-words'

const step = (label: string, detail: string | null = null, status: RunStep['status'] = 'done') => ({
  id: crypto.randomUUID(),
  label,
  detail,
  status,
})

it('nói việc bot làm bằng lời thường, không lộ câu lệnh', () => {
  expect(wordsOf(step('web_search', 'giá cửa cuốn'))).toMatchObject({
    key: 'call.doSearch',
    detail: 'giá cửa cuốn',
  })
  expect(wordsOf(step('terminal', 'rm -rf build'))).toMatchObject({
    key: 'call.doRun',
    detail: null,
  })
  expect(wordsOf(step('read_file', '/opt/data/bao-gia.xlsx')).detail).toBe('bao-gia.xlsx')
  expect(wordsOf(step('cong_cu_la')).key).toBe('call.doOther')
})

it('gộp việc lặp liền nhau và chỉ giữ ba dòng cuối', () => {
  const rows = recentSteps([
    step('web_search', 'a'),
    step('memory'),
    step('terminal', 'x'),
    step('terminal', 'y', 'running'),
    step('write_file', 'c.txt', 'running'),
  ])
  expect(rows.map(({ key, status }) => [key, status])).toEqual([
    ['call.doMemory', 'done'],
    ['call.doRun', 'running'],
    ['call.doWrite', 'running'],
  ])
})
