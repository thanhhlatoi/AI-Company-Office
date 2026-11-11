import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addDays, dayCount, dayPresets, inRange, isDayKey, monthGrid, orderRange, shiftMonth } from './dayRange.ts'

test('addDays qua tháng, qua năm và năm nhuận', () => {
  assert.equal(addDays('2026-11-30', 1), '2026-12-01')
  assert.equal(addDays('2026-01-01', -1), '2025-12-31')
  assert.equal(addDays('2028-02-28', 1), '2028-02-29')
})

test('orderRange và inRange chịu được kéo ngược', () => {
  assert.deepEqual(orderRange('2026-11-12', '2026-11-05'), ['2026-11-05', '2026-11-12'])
  assert.ok(inRange('2026-11-08', '2026-11-12', '2026-11-05'))
  assert.ok(!inRange('2026-11-13', '2026-11-12', '2026-11-05'))
  assert.equal(dayCount('2026-11-12', '2026-11-05'), 8)
})

test('monthGrid: 42 ô, bắt đầu thứ Hai, ngày tháng khác bị đánh dấu out', () => {
  const g = monthGrid({ y: 2026, m: 10 }) // tháng 11/2026: ngày 1 là Chủ nhật => 6 ô đệm của tháng 10
  assert.equal(g.length, 42)
  assert.equal(g[0].key, '2026-10-26')
  assert.ok(g[0].out && !g[6].out && g[6].key === '2026-11-01')
  assert.equal(g.filter((c) => !c.out).length, 30)
})

test('shiftMonth chuyển năm đúng cả hai chiều', () => {
  assert.deepEqual(shiftMonth({ y: 2026, m: 11 }, 1), { y: 2027, m: 0 })
  assert.deepEqual(shiftMonth({ y: 2026, m: 0 }, -1), { y: 2025, m: 11 })
})

test('dayPresets tính đúng các mốc nhanh', () => {
  const p = Object.fromEntries(dayPresets('2026-11-12').map((x) => [x.id, x]))
  assert.deepEqual([p['7d'].from, p['7d'].to], ['2026-11-06', '2026-11-12'])
  assert.deepEqual([p.month.from, p.month.to], ['2026-11-01', '2026-11-12'])
  assert.deepEqual([p.prev.from, p.prev.to], ['2026-10-01', '2026-10-31'])
  assert.equal(p.yesterday.from, '2026-11-11')
})

test('isDayKey từ chối chuỗi sai', () => {
  assert.ok(isDayKey('2026-11-12'))
  assert.ok(!isDayKey('12/11/2026') && !isDayKey('') && !isDayKey(null) && !isDayKey('2026-13-40'))
})
