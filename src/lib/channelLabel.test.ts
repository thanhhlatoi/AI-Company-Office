import assert from 'node:assert/strict'
import { test } from 'node:test'
import { channelMatches, channelSubtitle, channelTitle } from './channelLabel.ts'

const full = { name: 'Hoa (riêng)', email: 'ht@gmail.com', channelName: 'Kênh Hoa', handle: '@hoa' }

test('channelTitle ưu tiên tên kênh, rồi Gmail, cuối cùng tên Chrome', () => {
  assert.equal(channelTitle(full), 'Kênh Hoa')
  assert.equal(channelTitle({ ...full, channelName: null }), 'ht@gmail.com')
  assert.equal(channelTitle({ name: 'Hoa (riêng)' }), 'Hoa (riêng)')
})

test('channelSubtitle luôn có tên Chrome, chỉ thêm Gmail khi tiêu đề là tên kênh', () => {
  assert.equal(channelSubtitle(full), 'ht@gmail.com · Chrome: Hoa (riêng)')
  assert.equal(channelSubtitle({ ...full, channelName: null }), 'Chrome: Hoa (riêng)')
})

test('channelMatches tìm theo tên Chrome, Gmail, tên kênh và handle', () => {
  for (const q of ['hoa (r', 'HT@GMAIL', 'kênh hoa', '@hoa', '', '  ']) assert.equal(channelMatches(full, q), true, q)
  assert.equal(channelMatches(full, 'khác'), false)
  assert.equal(channelMatches({ name: 'TD 2' }, 'gmail'), false)
})
