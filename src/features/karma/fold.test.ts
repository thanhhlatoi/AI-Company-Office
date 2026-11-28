import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyProgress, stepKey } from './fold.ts'
import type { KarmaProgressMessage, KarmaProject } from '../../types/karma'

let t = 0
const ev = (o: Partial<KarmaProgressMessage> & Pick<KarmaProgressMessage, 'stage' | 'status'>): KarmaProgressMessage =>
  ({ type: 'karma.progress', projectId: '015', at: `2026-11-12T01:00:${String(t++).padStart(2, '0')}Z`, ...o })
const run = (events: KarmaProgressMessage[], start: KarmaProject[] = []) => events.reduce((acc, e) => applyProgress(acc, e), start)

test('khoá bước khớp BE', () => {
  assert.equal(stepKey('REVIEW', 'vi'), 'review/vi')
  assert.equal(stepKey('TRANSLATE', 'de'), 'translate/de')
  assert.equal(stepKey('TTS', 'en'), 'tts/en')
})

test('sự kiện đầu tiên tạo dự án, tên lấy từ title', () => {
  const [p] = run([ev({ stage: 'RUN', status: 'RUNNING', title: 'MA ĐI TRÊN MÁI NHÀ' })])
  assert.equal(p.title, 'MA ĐI TRÊN MÁI NHÀ')
  assert.equal(p.overall, 'RUNNING')
  assert.deepEqual(p.steps, [])
})

test('bước cùng khoá ghi đè tại chỗ, currentStep là bước đang chạy', () => {
  const [p] = run([
    ev({ stage: 'RUN', status: 'RUNNING' }),
    ev({ stage: 'EDIT', status: 'PASSED', lang: 'vi', round: 1 }),
    ev({ stage: 'REVIEW', status: 'NEEDS_FIX', lang: 'vi', round: 1, score: 6.75 }),
    ev({ stage: 'EDIT', status: 'RUNNING', lang: 'vi', round: 2 }),
  ])
  assert.deepEqual(p.steps.map((s) => s.key), ['edit/vi', 'review/vi'])
  assert.equal(p.steps[0].round, 2)
  assert.equal(p.steps[1].score, 6.75)
  assert.equal(p.currentStep, 'edit/vi')
})

test('lỗi giữ vị trí bước hỏng và lý do ở cả lượt', () => {
  const [p] = run([
    ev({ stage: 'RUN', status: 'RUNNING' }),
    ev({ stage: 'TRANSLATE', status: 'PASSED', lang: 'en', score: 9 }),
    ev({ stage: 'TRANSLATE', status: 'FAILED', lang: 'de', error: 'model sập' }),
    ev({ stage: 'RUN', status: 'FAILED', error: '1/3 ngôn ngữ chưa xong' }),
  ])
  assert.equal(p.overall, 'FAILED')
  assert.equal(p.error, '1/3 ngôn ngữ chưa xong')
  assert.equal(p.steps.find((s) => s.key === 'translate/de')?.error, 'model sập')
  assert.equal(p.steps.find((s) => s.key === 'translate/en')?.status, 'PASSED')
})

test('lượt chạy mới xoá kết quả cũ và lỗi cũ', () => {
  const [p] = run([
    ev({ stage: 'RUN', status: 'RUNNING' }),
    ev({ stage: 'REVIEW', status: 'FAILED', lang: 'vi', error: 'không tìm thấy claude' }),
    ev({ stage: 'RUN', status: 'FAILED', error: 'không tìm thấy claude' }),
    ev({ stage: 'RUN', status: 'RUNNING' }),
  ])
  assert.equal(p.overall, 'RUNNING')
  assert.equal(p.error, null)
  assert.deepEqual(p.steps, [])
})

test('không sửa đầu vào và xếp dự án mới cập nhật lên đầu', () => {
  const a = run([ev({ stage: 'RUN', status: 'RUNNING', projectId: 'a' })])
  const frozen = structuredClone(a)
  const out = run([ev({ stage: 'RUN', status: 'RUNNING', projectId: 'b' })], a)
  assert.deepEqual(a, frozen)
  assert.deepEqual(out.map((p) => p.projectId), ['b', 'a'])
  assert.deepEqual(run([ev({ stage: 'RUN', status: 'DONE', projectId: 'a' })], out).map((p) => p.projectId), ['a', 'b'])
})
