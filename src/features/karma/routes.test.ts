import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBackedByBe } from '../../api/beRoutes.ts'

test('tiến độ Karma đọc từ BE thật ở chế độ hybrid', () => {
  assert.ok(isBackedByBe('GET', '/karma/projects'))
  assert.ok(isBackedByBe('GET', '/karma/projects/015/events'))
  assert.ok(!isBackedByBe('POST', '/karma/progress')) // chỉ KarmaStoryAI ghi, FE không gọi
})
