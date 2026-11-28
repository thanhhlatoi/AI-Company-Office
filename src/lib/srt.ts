// Chuyển file phụ đề .srt (kể cả phụ đề tự động của YouTube, mỗi câu lặp 2-3 lần kiểu chữ chạy) thành văn bản thuần.
// Bỏ số thứ tự, mốc thời gian, dòng lặp, nhãn kiểu [Âm nhạc]; ghép lại thành các đoạn văn theo câu.

const TIME = /(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})\s*-->\s*(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})/
const NOISE = /^(you|\[[^\]]*\]|\([^)]*\)|♪.*)$/i
const END = /[.!?…。]["'”’)\]]?$/

const MIN_PARA = 500   // đủ dài mới được ngắt ở cuối câu
const PAUSE_PARA = 800 // phụ đề không có dấu câu: đủ dài thì ngắt ở chỗ nghỉ
const MAX_PARA = 1100  // dài quá thì ngắt ở dòng gần nhất
const PAUSE_S = 1.5    // khoảng lặng giữa hai dòng coi là chỗ nghỉ

const seconds = (h: string, m: string, s: string, ms: string) => Number(h) * 3600 + Number(m) * 60 + Number(s) + Number(ms.padEnd(3, '0')) / 1000

export function isSrt(text: string): boolean {
  return TIME.test(text)
}

export function srtToText(raw: string): string {
  const src = raw.replace(/^﻿/, '').replace(/\r\n?/g, '\n')
  if (!isSrt(src)) return src.trim()   // không phải .srt: giữ nguyên

  const lines: { at: number; text: string }[] = []
  let last = ''
  for (const block of src.split(/\n\s*\n/)) {
    const rows = block.split('\n')
    const i = rows.findIndex((r) => TIME.test(r))
    if (i < 0) continue
    const m = TIME.exec(rows[i]) as RegExpExecArray
    const at = seconds(m[1], m[2], m[3], m[4])
    for (const r of rows.slice(i + 1)) {
      const t = r.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()   // bỏ thẻ <i>, <font> và khoảng trắng thừa
      if (!t || t === last || NOISE.test(t)) continue
      lines.push({ at, text: t })
      last = t
    }
  }

  const paras: string[] = []
  let cur: string[] = []
  let len = 0
  let prevAt = 0
  const flush = () => { if (cur.length) paras.push(cur.join(' ')); cur = []; len = 0 }
  for (const l of lines) {
    const gap = l.at - prevAt
    const prev = cur[cur.length - 1] ?? ''
    if (cur.length && ((len >= MIN_PARA && END.test(prev)) || (len >= PAUSE_PARA && gap > PAUSE_S) || len >= MAX_PARA)) flush()
    cur.push(l.text)
    len += l.text.length + 1
    prevAt = l.at
  }
  flush()
  return paras.join('\n\n')
}
