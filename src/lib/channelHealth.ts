export type Health = 'error' | 'setup' | 'low' | 'unknown' | 'ok'

export type HealthInput = {
  hasLink: boolean
  drafts: number | null
  checkError?: string | null
  lastRun: { status: string } | null
}

export const LOW_DRAFTS = 3
const FAILED_RUNS = new Set(['failed', 'partial'])

/** Việc cần làm trước nhất quyết định trạng thái: lỗi > thiếu cấu hình > sắp hết nháp > chưa rõ > ổn. */
export function channelHealth(c: HealthInput): Health {
  if (c.checkError || (c.lastRun && FAILED_RUNS.has(c.lastRun.status))) return 'error'
  if (!c.hasLink) return 'setup'
  if (c.drafts !== null && c.drafts <= LOW_DRAFTS) return 'low'
  if (c.drafts === null) return 'unknown'
  return 'ok'
}

const ORDER: Record<Health, number> = { error: 0, setup: 1, low: 2, unknown: 3, ok: 4 }

/** Kênh cần xử lý lên đầu; cùng mức thì theo tên. */
export function sortByHealth<T extends HealthInput & { name: string }>(rows: readonly T[]): T[] {
  return [...rows].sort((a, b) => ORDER[channelHealth(a)] - ORDER[channelHealth(b)] || a.name.localeCompare(b.name, 'vi'))
}

/** "vừa xong", "5 phút trước", "3 giờ trước", "2 ngày trước". */
export function timeAgo(iso: string | null, now: number): string {
  if (!iso) return 'Chưa có'
  const minutes = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000))
  if (Number.isNaN(minutes)) return 'Chưa có'
  if (minutes < 1) return 'vừa xong'
  if (minutes < 60) return `${minutes} phút trước`
  if (minutes < 1440) return `${Math.round(minutes / 60)} giờ trước`
  return `${Math.round(minutes / 1440)} ngày trước`
}
