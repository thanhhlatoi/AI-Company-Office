import { useCallback, useSyncExternalStore } from 'react'

/**
 * Ghi chú "kênh nào đã đăng hôm nay" ngay trên trình duyệt. Job công khai chỉ cho biết kết quả của lần chạy gần nhất,
 * nên không đủ để chạy lại phần còn lại sau khi lần đầu dừng giữa chừng.
 */
const KEY = 'ytb-published-log'
type Log = Record<string, { day: string; videos: number }>

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

let cache: Log | null = null
const listeners = new Set<() => void>()

function read(): Log {
  if (cache) return cache
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Log
    const t = today()
    cache = Object.fromEntries(Object.entries(raw).filter(([, v]) => v?.day === t))   // chỉ giữ hôm nay
  } catch { cache = {} }
  return cache
}

function write(next: Log) {
  cache = next
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* trình duyệt chặn lưu: vẫn dùng bản trong bộ nhớ */ }
  listeners.forEach((l) => l())
}

/** Ghi các kênh đã đăng được ít nhất 1 video. Cộng dồn nếu hôm nay đăng thêm. */
export function markPublished(items: { name: string; ok: number }[], jobId: string | null) {
  const done = items.filter((i) => i.ok > 0)
  if (done.length === 0) return
  const seen = jobId ? `${KEY}:job:${jobId}` : null
  const sig = done.map((i) => `${i.name}=${i.ok}`).join(',')
  try { if (seen && sessionStorage.getItem(seen) === sig) return } catch { /* bỏ qua */ }
  const prev = read()
  const t = today()
  const next: Log = { ...prev }
  for (const i of done) {
    const old = seen && prev[i.name]?.day === t ? prev[i.name].videos : 0
    // Job chạy lại cùng id cập nhật số ok cộng dồn: lấy giá trị lớn hơn thay vì cộng chồng.
    next[i.name] = { day: t, videos: Math.max(old, i.ok) }
  }
  try { if (seen) sessionStorage.setItem(seen, sig) } catch { /* bỏ qua */ }
  write(next)
}

export function clearPublished(names?: string[]) {
  if (!names) return write({})
  const next = { ...read() }
  for (const n of names) delete next[n]
  write(next)
}

/** Danh sách kênh đã đăng hôm nay (tên -> số video). Tự cập nhật khi có kênh mới được ghi. */
export function usePublishedToday(): Record<string, number> {
  const subscribe = useCallback((cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb) } }, [])
  const log = useSyncExternalStore(subscribe, read, read)
  return Object.fromEntries(Object.entries(log).map(([k, v]) => [k, v.videos]))
}
