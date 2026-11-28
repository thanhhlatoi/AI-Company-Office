import assert from 'node:assert/strict'
import { test } from 'node:test'
import { problems, stepDetail, stepName } from './labels.ts'
import type { KarmaStep } from '../../types/karma'

const step = (o: Partial<KarmaStep>): KarmaStep => ({ key: 'x', stage: 'EDIT', status: 'PASSED', at: '2026-11-12T00:00:00Z', ...o })

test('tên bước và chi tiết', () => {
  assert.equal(stepName({ stage: 'TRANSLATE', lang: 'de' }), 'Dịch thuật · tiếng Đức')
  assert.equal(stepName({ stage: 'RUN', lang: null }), 'Cả lượt chạy')
  assert.equal(stepDetail({ round: 2, score: 7.25 }), 'vòng 2 · 7.25 điểm')
  assert.equal(stepDetail({ round: null, score: null }), '')
})

test('problems chỉ lấy bước lỗi hoặc chờ người', () => {
  const list = [step({ key: 'a' }), step({ key: 'b', status: 'FAILED' }), step({ key: 'c', status: 'WAITING' }), step({ key: 'd', status: 'NEEDS_FIX' })]
  assert.deepEqual(problems(list).map((s) => s.key), ['b', 'c'])
})
