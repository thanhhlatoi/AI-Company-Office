import { ChevronLeft, ChevronRight } from 'lucide-react'

const BTN = 'inline-flex min-h-8 items-center gap-0.5 rounded-lg border border-slate-300 bg-white px-2 text-xs font-medium hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40'

/** Phân trang của MỘT cột Kanban: Trước / Sau + "21–40 / 135". Ẩn khi cột chỉ có một trang. */
export function KanbanPager({ page, pageSize, count, total, hasNext, busy, onPrev, onNext }: {
  page: number; pageSize: number; count: number; total: number; hasNext: boolean; busy: boolean; onPrev: () => void; onNext: () => void
}) {
  if (total <= pageSize) return null
  const from = page * pageSize + 1
  const to = page * pageSize + count
  return (
    <nav aria-label="Phân trang cột" className="mt-2 flex items-center justify-between gap-1">
      <button type="button" onClick={onPrev} disabled={page === 0 || busy} className={BTN} aria-label="Trang trước"><ChevronLeft size={14} aria-hidden="true" />Trước</button>
      <span className="text-xs tabular-nums text-slate-600" aria-live="polite">{busy ? 'Đang tải…' : `${from}–${to} / ${total}`}</span>
      <button type="button" onClick={onNext} disabled={!hasNext || busy} className={BTN} aria-label="Trang sau">Sau<ChevronRight size={14} aria-hidden="true" /></button>
    </nav>
  )
}
