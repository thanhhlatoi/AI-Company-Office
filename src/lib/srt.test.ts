import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isSrt, srtToText } from './srt.ts'

// Phụ đề tự động kiểu chữ chạy: mỗi dòng xuất hiện ở cả cue trước và cue sau.
const rolling = `1
00:00:18,640 --> 00:00:20,269
 
Mến chào quý vị

2
00:00:20,269 --> 00:00:20,279
Mến chào quý vị
 

3
00:00:20,279 --> 00:00:21,509
Mến chào quý vị
trong chương mục kể truyện

4
00:00:21,509 --> 00:00:21,519
trong chương mục kể truyện
 

5
00:00:21,519 --> 00:00:23,630
trong chương mục kể truyện
You

6
00:00:23,630 --> 00:00:25,000
[Âm nhạc]
hết rồi nha.`

test('srtToText bỏ số thứ tự, mốc giờ, dòng lặp, "You" và nhãn [Âm nhạc]', () => {
  assert.equal(srtToText(rolling), 'Mến chào quý vị trong chương mục kể truyện hết rồi nha.')
})

test('srtToText nhận cả mốc giờ dùng dấu chấm và file có BOM, CRLF', () => {
  const s = '﻿1\r\n00:00:01.000 --> 00:00:02.000\r\nXin chào\r\n\r\n2\r\n00:00:02.000 --> 00:00:03.000\r\nCác bạn\r\n'
  assert.equal(srtToText(s), 'Xin chào Các bạn')
})

test('srtToText bỏ thẻ định dạng <i> và <font>', () => {
  const s = '1\n00:00:01,000 --> 00:00:02,000\n<i>Xin</i> <font color="#fff">chào</font>\n'
  assert.equal(srtToText(s), 'Xin chào')
})

test('srtToText ngắt đoạn ở cuối câu khi đủ dài, không ngắt giữa câu', () => {
  let s = ''
  for (let i = 0; i < 40; i++) {
    const t = i
    const end = i % 8 === 7 ? '.' : ''
    s += `${i + 1}\n00:00:${String(t % 60).padStart(2, '0')},000 --> 00:00:${String((t + 1) % 60).padStart(2, '0')},000\nCâu số ${i} dài vừa đủ để kiểm tra${end}\n\n`
  }
  const paras = srtToText(s).split('\n\n')
  assert.ok(paras.length > 1)
  for (const p of paras.slice(0, -1)) assert.match(p, /[.]$/)
})

test('srtToText giữ nguyên văn bản thường không phải .srt', () => {
  assert.equal(isSrt('chỉ là chữ'), false)
  assert.equal(srtToText('  Xin chào\nbạn  '), 'Xin chào\nbạn')
})
