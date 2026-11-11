// Chọn khoảng NGÀY (yyyy-MM-dd) cho bộ lọc: phép tính thuần trên khoá ngày, không phụ thuộc múi giờ máy.
export type DayKey = string

const pad = (n: number) => String(n).padStart(2, '0')
const toKey = (d: Date): DayKey => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
const parse = (k: DayKey) => { const [y, m, d] = k.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)) }

/** Đúng định dạng VÀ là ngày có thật (2026-13-40 bị loại vì Date tự cuộn sang tháng sau). */
export const isDayKey = (s: string | null | undefined): s is DayKey => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && toKey(parse(s)) === s
export const addDays = (k: DayKey, n: number): DayKey => { const d = parse(k); d.setUTCDate(d.getUTCDate() + n); return toKey(d) }
/** Sắp lại cho from <= to (kéo ngược từ phải sang trái vẫn đúng). */
export const orderRange = (a: DayKey, b: DayKey): [DayKey, DayKey] => (a <= b ? [a, b] : [b, a])
export const inRange = (k: DayKey, a: DayKey, b: DayKey) => { const [f, t] = orderRange(a, b); return k >= f && k <= t }
export const dayCount = (a: DayKey, b: DayKey) => { const [f, t] = orderRange(a, b); return Math.round((parse(t).getTime() - parse(f).getTime()) / 86_400_000) + 1 }
/** "05/11/2026" */
export const fmtDay = (k: DayKey) => { const [y, m, d] = k.split('-'); return `${d}/${m}/${y}` }
export const monthOf = (k: DayKey): { y: number; m: number } => { const d = parse(k); return { y: d.getUTCFullYear(), m: d.getUTCMonth() } }
export const shiftMonth = (v: { y: number; m: number }, n: number) => { const t = v.y * 12 + v.m + n; return { y: Math.floor(t / 12), m: ((t % 12) + 12) % 12 } }

/** Lưới 6 tuần x 7 ngày của tháng, tuần bắt đầu thứ Hai; `out` = ngày thuộc tháng khác (hiển thị mờ). */
export function monthGrid(v: { y: number; m: number }): { key: DayKey; out: boolean }[] {
  const first = new Date(Date.UTC(v.y, v.m, 1))
  const lead = (first.getUTCDay() + 6) % 7
  const start = new Date(Date.UTC(v.y, v.m, 1 - lead))
  return Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setUTCDate(start.getUTCDate() + i); return { key: toKey(d), out: d.getUTCMonth() !== v.m } })
}

export interface DayPreset { id: string; label: string; from: DayKey; to: DayKey }
export function dayPresets(today: DayKey): DayPreset[] {
  const { y, m } = monthOf(today)
  const prev = shiftMonth({ y, m }, -1)
  const first = (v: { y: number; m: number }) => toKey(new Date(Date.UTC(v.y, v.m, 1)))
  const last = (v: { y: number; m: number }) => toKey(new Date(Date.UTC(v.y, v.m + 1, 0)))
  return [
    { id: 'today', label: 'Hôm nay', from: today, to: today },
    { id: 'yesterday', label: 'Hôm qua', from: addDays(today, -1), to: addDays(today, -1) },
    { id: '7d', label: '7 ngày qua', from: addDays(today, -6), to: today },
    { id: '30d', label: '30 ngày qua', from: addDays(today, -29), to: today },
    { id: 'month', label: 'Tháng này', from: first({ y, m }), to: today },
    { id: 'prev', label: 'Tháng trước', from: first(prev), to: last(prev) },
  ]
}
