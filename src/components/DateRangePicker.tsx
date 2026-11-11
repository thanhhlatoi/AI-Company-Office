import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { dayCount, dayPresets, fmtDay, inRange, isDayKey, monthGrid, monthOf, orderRange, shiftMonth, type DayKey } from '../lib/dayRange'
import { dayKey } from '../lib/time'

const WEEK = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const MONTHS = ['Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6', 'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12']
const NAV = 'inline-flex size-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100'

export interface DateRangeValue { from: DayKey | null; to: DayKey | null }

/**
 * Chọn khoảng ngày trong MỘT ô: bấm ngày đầu rồi bấm ngày cuối, hoặc nhấn giữ ở ngày đầu rồi KÉO tới ngày cuối.
 * Có mốc nhanh (hôm nay, 7 ngày…); Esc hoặc bấm ra ngoài để đóng.
 */
export function DateRangePicker({ value, onChange, label = 'Chọn ngày' }: { value: DateRangeValue; onChange: (v: DateRangeValue) => void; label?: string }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const from = isDayKey(value.from) ? value.from : null
  const to = isDayKey(value.to) ? value.to : null
  const [today, setToday] = useState(() => dayKey(Date.now())) // cập nhật lại mỗi lần mở để qua nửa đêm vẫn đúng
  const [view, setView] = useState(() => monthOf(to ?? from ?? today))
  const [anchor, setAnchor] = useState<DayKey | null>(null) // ngày đầu đã chọn, đang chờ ngày cuối
  const [hover, setHover] = useState<DayKey | null>(null)
  const dragStart = useRef<DayKey | null>(null)
  const justDragged = useRef(false)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false) } }
    const onUp = () => { dragStart.current = null }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('pointerup', onUp)
    window.addEventListener('keydown', onKey, true)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('pointerup', onUp); window.removeEventListener('keydown', onKey, true) }
  }, [open])

  const toggle = () => { if (!open) { setToday(dayKey(Date.now())); setView(monthOf(to ?? from ?? today)); setAnchor(null); setHover(null) } setOpen(!open) }
  const commit = (a: DayKey, b: DayKey) => { const [f, t] = orderRange(a, b); onChange({ from: f, to: t }); setAnchor(null); setHover(null); setOpen(false) }
  const clear = () => { onChange({ from: null, to: null }); setAnchor(null); setHover(null) }

  const onDayClick = (k: DayKey) => {
    if (justDragged.current) { justDragged.current = false; return } // kéo thả đã chốt khoảng rồi
    if (!anchor) { setAnchor(k); setHover(k) } else commit(anchor, k)
  }
  const onDayEnter = (k: DayKey, buttons: number) => {
    const s = dragStart.current
    if (s && s !== k && buttons & 1) setAnchor((a) => a ?? s)
    if (anchor || s) setHover(k)
  }
  const onDayUp = (k: DayKey) => {
    const s = dragStart.current
    dragStart.current = null
    if (s && s !== k) { justDragged.current = true; commit(s, k) }
  }

  // đang chọn dở thì hiện khoảng xem trước, không thì hiện khoảng đã chọn
  const [lo, hi] = anchor ? orderRange(anchor, hover ?? anchor) : from && to ? [from, to] : [null, null]
  const grid = monthGrid(view)
  const summary = from && to ? (from === to ? fmtDay(from) : `${fmtDay(from)} – ${fmtDay(to)}`) : from ? `Từ ${fmtDay(from)}` : to ? `Đến ${fmtDay(to)}` : label
  const active = !!(from || to)

  return (
    <div ref={box} className="relative">
      <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={toggle}
        className={`inline-flex min-h-9 items-center gap-2 rounded-lg border px-2.5 text-sm ${active ? 'border-brand bg-blue-50 font-medium text-brand' : 'border-slate-300 bg-white text-slate-700'}`}>
        <CalendarDays size={15} aria-hidden="true" /><span className="tabular-nums">{summary}</span>
        {from && to && from !== to && <span className="rounded-full bg-white px-1.5 text-xs text-slate-600">{dayCount(from, to)} ngày</span>}
      </button>
      {open && (
        <div role="dialog" aria-label="Chọn khoảng ngày tạo" className="absolute left-0 top-11 z-40 flex w-max max-w-[92vw] flex-col gap-3 rounded-card border border-slate-200 bg-white p-3 text-sm shadow-xl sm:flex-row">
          <ul className="flex shrink-0 flex-row flex-wrap gap-1 sm:w-32 sm:flex-col">
            {dayPresets(today).map((p) => (
              <li key={p.id}><button type="button" onClick={() => commit(p.from, p.to)}
                className={`w-full rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 ${from === p.from && to === p.to ? 'bg-blue-50 font-semibold text-brand' : ''}`}>{p.label}</button></li>
            ))}
          </ul>
          <div className="w-64 select-none">
            <div className="mb-1 flex items-center justify-between">
              <button type="button" className={NAV} aria-label="Tháng trước" onClick={() => setView((v) => shiftMonth(v, -1))}><ChevronLeft size={16} aria-hidden="true" /></button>
              <span className="font-semibold" aria-live="polite">{MONTHS[view.m]} {view.y}</span>
              <button type="button" className={NAV} aria-label="Tháng sau" onClick={() => setView((v) => shiftMonth(v, 1))}><ChevronRight size={16} aria-hidden="true" /></button>
            </div>
            <div className="grid grid-cols-7 text-center text-xs text-slate-500" aria-hidden="true">{WEEK.map((w) => <span key={w} className="py-1">{w}</span>)}</div>
            <div className="grid grid-cols-7" onPointerLeave={() => { if (!anchor) setHover(null) }}>
              {grid.map(({ key, out }) => {
                const inside = lo && hi ? inRange(key, lo, hi) : false
                const edge = key === lo || key === hi
                return (
                  <button key={key} type="button" aria-label={fmtDay(key)} aria-pressed={edge}
                    onPointerDown={(e) => { if (e.pointerType === 'mouse') dragStart.current = key; else (e.currentTarget as Element).releasePointerCapture?.(e.pointerId) }}
                    onPointerEnter={(e) => onDayEnter(key, e.buttons)} onPointerUp={() => onDayUp(key)} onClick={() => onDayClick(key)}
                    className={`h-9 text-sm tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-brand ${edge ? 'bg-brand font-semibold text-white' : inside ? 'bg-blue-100 text-slate-900' : out ? 'text-slate-400 hover:bg-slate-100' : 'text-slate-800 hover:bg-slate-100'} ${key === lo ? 'rounded-l-lg' : ''} ${key === hi ? 'rounded-r-lg' : ''} ${!inside && !edge ? 'rounded-lg' : ''} ${key === today && !edge ? 'font-bold underline decoration-brand underline-offset-2' : ''}`}>
                    {Number(key.slice(8))}
                  </button>
                )
              })}
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-600">
              <span>{anchor ? `Bấm ngày cuối (đã chọn ${fmtDay(anchor)})` : 'Bấm ngày đầu, rồi bấm hoặc kéo tới ngày cuối'}</span>
              {active && <button type="button" onClick={clear} className="inline-flex items-center gap-0.5 rounded px-1.5 py-1 text-brand hover:bg-slate-100"><X size={12} aria-hidden="true" />Xoá</button>}
            </div>
            {anchor && <button type="button" onClick={() => commit(anchor, anchor)} className="mt-1 w-full rounded-lg border border-slate-300 py-1 text-xs hover:bg-slate-50">Chỉ lấy ngày {fmtDay(anchor)}</button>}
          </div>
        </div>
      )}
    </div>
  )
}
