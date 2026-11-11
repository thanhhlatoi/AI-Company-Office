import assert from 'node:assert/strict'
import { test } from 'node:test'
import { channelHealth, sortByHealth, timeAgo } from './channelHealth.ts'

const base = { hasLink: true, drafts: 10, checkError: null, lastRun: { status: 'success' } }

test('channelHealth ưu tiên lỗi trước thiếu cấu hình và sắp hết nháp', () => {
  assert.equal(channelHealth({ ...base, hasLink: false, drafts: 1, lastRun: { status: 'failed' } }), 'error')
  assert.equal(channelHealth({ ...base, checkError: 'mất đăng nhập' }), 'error')
  assert.equal(channelHealth({ ...base, lastRun: { status: 'partial' } }), 'error')
  assert.equal(channelHealth({ ...base, hasLink: false, drafts: 1 }), 'setup')
})

test('channelHealth phân biệt sắp hết nháp, chưa rõ và ổn', () => {
  assert.equal(channelHealth({ ...base, drafts: 3 }), 'low')
  assert.equal(channelHealth({ ...base, drafts: 0 }), 'low')
  assert.equal(channelHealth({ ...base, drafts: null, lastRun: null }), 'unknown')
  assert.equal(channelHealth({ ...base, drafts: 4 }), 'ok')
})

test('sortByHealth đưa kênh cần xử lý lên đầu, cùng mức theo tên', () => {
  const rows = [{ ...base, name: 'B' }, { ...base, name: 'A' }, { ...base, name: 'C', drafts: 1 }, { ...base, name: 'D', lastRun: { status: 'failed' } }]
  assert.deepEqual(sortByHealth(rows).map((r) => r.name), ['D', 'C', 'A', 'B'])
})

test('timeAgo hiển thị thời gian tương đối', () => {
  const now = Date.parse('2026-11-07T12:00:00')
  assert.equal(timeAgo(null, now), 'Chưa có')
  assert.equal(timeAgo('2026-11-07T11:59:50', now), 'vừa xong')
  assert.equal(timeAgo('2026-11-07T11:55:00', now), '5 phút trước')
  assert.equal(timeAgo('2026-11-07T09:00:00', now), '3 giờ trước')
  assert.equal(timeAgo('2026-11-05T12:00:00', now), '2 ngày trước')
})
