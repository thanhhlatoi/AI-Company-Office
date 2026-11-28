import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import type { KarmaProject, KarmaStep } from '../../types/karma'
import { useKarmaEvents } from './hooks'
import { LANG_NAME, STAGE_NAME, TARGET_LANGS, problems, stepDetail, stepName } from './labels'
import { StatusChip } from './StatusChip'

const fmt = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }) : ''

/** Một ô bước: tên, trạng thái, chi tiết (vòng, điểm) và ghi chú cuối của bước. */
function StepCell({ label, step }: { label: string; step?: KarmaStep }) {
  const detail = step ? stepDetail(step) : ''
  return (
    <div className="min-w-0 rounded-lg border border-slate-200 p-2">
      <div className="flex flex-wrap items-center gap-2"><span className="text-sm font-medium">{label}</span><StatusChip status={step?.status} /></div>
      {detail && <p className="mt-1 text-xs text-slate-600">{detail}</p>}
      {step?.message && step.status !== 'PASSED' && <p className="mt-1 line-clamp-2 text-xs text-slate-600" title={step.message}>{step.message}</p>}
    </div>
  )
}

function Log({ projectId }: { projectId: string }) {
  const q = useKarmaEvents(projectId, true)
  if (q.isLoading) return <p className="text-sm text-slate-600" aria-busy="true">Đang tải nhật ký…</p>
  if (q.isError) return <p role="alert" className="text-sm text-red-700">Không tải được nhật ký.</p>
  const rows = q.data ?? []
  return (
    <ol className="max-h-72 space-y-1 overflow-y-auto text-xs" aria-label="Nhật ký tiến độ">
      {rows.length === 0 && <li className="text-slate-600">Chưa có sự kiện nào.</li>}
      {[...rows].reverse().map((e, i) => (
        <li key={`${e.at}-${i}`} className="flex flex-wrap items-baseline gap-x-2 border-b border-slate-100 pb-1">
          <time className="tabular-nums text-slate-500">{fmt(e.at)}</time>
          <span className="font-medium">{stepName(e)}</span><StatusChip status={e.status} />
          <span className="text-slate-600">{[stepDetail(e), e.error ?? e.message].filter(Boolean).join(' · ')}</span>
        </li>
      ))}
    </ol>
  )
}

/** Thẻ một truyện: đang ở bước nào, điểm từng bước, lỗi ở đâu. */
export function KarmaCard({ p }: { p: KarmaProject }) {
  const [open, setOpen] = useState(false)
  const by = (key: string) => p.steps.find((s) => s.key === key)
  const bad = problems(p.steps)
  const current = p.currentStep ? by(p.currentStep) : undefined
  const stopped = p.overall === 'FAILED' || p.overall === 'WAITING'
  return (
    <li className="rounded-card border border-slate-200 bg-white p-4 shadow-card">
      <header className="flex flex-wrap items-center gap-2">
        <h2 className="min-w-0 flex-1 truncate text-lg font-semibold" title={p.title}>{p.title}</h2>
        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-700">#{p.projectId}</span>
        <StatusChip status={p.overall} />
      </header>
      <p className="mt-1 text-xs text-slate-600">
        {p.updatedAt && <>Cập nhật {fmt(p.updatedAt)}</>}
        {p.overall === 'RUNNING' && current && <> · Đang ở: <strong>{stepName(current)}</strong>{current.message ? ` — ${current.message}` : ''}</>}
      </p>

      {stopped && (
        <div role="alert" className={`mt-3 rounded-lg border p-3 text-sm ${p.overall === 'FAILED' ? 'border-red-300 bg-red-50 text-red-900' : 'border-amber-300 bg-amber-50 text-amber-900'}`}>
          <p className="font-semibold">{p.overall === 'FAILED' ? 'Dừng vì lỗi' : 'Đang chờ bạn'}{bad.length > 0 && <> · {bad.map(stepName).join(', ')}</>}</p>
          {bad.map((s) => <p key={s.key} className="mt-1 break-words">{stepName(s)}: {s.error ?? s.message}</p>)}
          {bad.length === 0 && (p.error ?? current?.message) && <p className="mt-1 break-words">{p.error ?? current?.message}</p>}
        </div>
      )}

      <section aria-label="Bản Việt" className="mt-3">
        <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">Bản Việt</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          <StepCell label={STAGE_NAME.EDIT} step={by('edit/vi')} />
          <StepCell label={STAGE_NAME.REVIEW} step={by('review/vi')} />
        </div>
      </section>
      <section aria-label="Bản dịch" className="mt-3">
        <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">Bản dịch và TTS</h3>
        <div className="grid gap-2 md:grid-cols-3">
          {TARGET_LANGS.map((l) => (
            <div key={l} className="space-y-2">
              <StepCell label={`Dịch ${LANG_NAME[l]}`} step={by(`translate/${l}`)} />
              <StepCell label={`TTS ${LANG_NAME[l]}`} step={by(`tts/${l}`)} />
            </div>
          ))}
        </div>
      </section>

      <button onClick={() => setOpen(!open)} aria-expanded={open}
        className="mt-3 flex min-h-9 items-center gap-1 rounded-lg px-2 text-sm font-medium text-brand hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand">
        <ChevronDown size={16} aria-hidden className={open ? 'rotate-180' : undefined} /> Nhật ký
      </button>
      {open && <div className="mt-2"><Log projectId={p.projectId} /></div>}
    </li>
  )
}
