import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useUiStore } from '../../store/uiStore'
import { useWorkStore } from '../../store/workStore'
import { srtToText } from '../../lib/srt'
import { CommandPicker } from './CommandPicker'
import { useAssignTask } from './hooks'

// Hermes nhận lời nhắc tối đa 100 000 byte (gồm cả tiêu đề), chừa chỗ cho phần ghép thêm.
const MAX_BYTES = 90_000
const ACCEPT = '.md,.txt,.srt,text/markdown,text/plain,application/x-subrip'
const bytes = (s: string) => new TextEncoder().encode(s).length
const baseName = (n: string) => n.replace(/\.[^.]+$/, '')

const box = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand focus:outline-none'

export function AssignTab({ agentId, onDone }: { agentId: string; onDone: () => void }) {
  const [title, setTitle] = useState('')
  const [input, setInput] = useState('')
  const [error, setError] = useState('')
  const [files, setFiles] = useState<{ name: string; size: number }[]>([])
  const picker = useRef<HTMLInputElement>(null)
  const assign = useAssignTask(agentId)
  const toast = useUiStore((s) => s.toast)
  const paused = useWorkStore((s) => s.system.state === 'PAUSED')

  const attach = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? [])
    e.target.value = ''   // cho phép chọn lại đúng file đó lần sau
    if (!picked.length) return
    const bad = picked.find((f) => !/\.(md|txt|srt)$/i.test(f.name))
    if (bad) return setError(`Chỉ nhận file .md, .txt hoặc .srt: "${bad.name}" không hợp lệ`)
    let next = input
    const added: { name: string; size: number }[] = []
    for (const f of picked) {
      let text = ''
      try { text = (await f.text()).replace(/^\uFEFF/, '') } catch { return setError(`Không đọc được file "${f.name}"`) }
      const isSub = /\.srt$/i.test(f.name)
      if (isSub) text = srtToText(text)   // bỏ số thứ tự, mốc giờ, dòng lặp của phụ đề
      if (!text.trim()) return setError(`File "${f.name}" trống`)
      const block = picked.length > 1 || files.length > 0 || next.trim() ? `### ${f.name}\n${text.trim()}` : text.trim()
      const merged = next.trim() ? `${next.trimEnd()}\n\n${block}` : block
      if (bytes(merged) + bytes(title) > MAX_BYTES) return setError(`Quá dài: tối đa khoảng ${Math.round(MAX_BYTES / 1000)} KB cho mỗi việc. Hãy chia nhỏ kịch bản (theo chương).`)
      next = merged
      added.push({ name: isSub ? `${f.name} (đã làm sạch phụ đề)` : f.name, size: f.size })
    }
    setError('')
    setInput(next)
    setFiles((cur) => [...cur, ...added])
    if (!title.trim()) setTitle(baseName(picked[0].name).replace(/\.[a-z]{2}$/i, ''))
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (paused) return
    if (!title.trim()) return setError('Tiêu đề là bắt buộc')
    if (bytes(title) + bytes(input) > MAX_BYTES) return setError(`Quá dài: tối đa khoảng ${Math.round(MAX_BYTES / 1000)} KB cho mỗi việc. Hãy chia nhỏ kịch bản (theo chương).`)
    setError('')
    assign.mutate(
      { title: title.trim(), input },
      {
        onSuccess: () => { toast('Đã giao việc'); setTitle(''); setInput(''); setFiles([]); onDone() },
        onError: () => toast('Giao việc thất bại', 'error'),
      },
    )
  }

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <CommandPicker agentId={agentId} onPick={(t, i) => { setTitle(t); setInput(i); setError('') }} />
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Tiêu đề</span>
        <input className={box} value={title} onChange={(e) => setTitle(e.target.value)} />
        {error && <span role="alert" className="mt-1 block text-xs text-red-600">{error}</span>}
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Nội dung</span>
        <textarea rows={6} className={box} value={input} onChange={(e) => setInput(e.target.value)} />
      </label>
      <div className="space-y-2">
        <input ref={picker} type="file" accept={ACCEPT} multiple onChange={attach} className="hidden" aria-label="Đính kèm file kịch bản" />
        <button type="button" onClick={() => picker.current?.click()} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50">
          Đính kèm file (.md, .txt, .srt)
        </button>
        {files.length > 0 && (
          <ul className="space-y-1 text-xs text-slate-600">
            {files.map((f, i) => <li key={`${f.name}-${i}`}>{f.name} · {(f.size / 1000).toFixed(1)} KB</li>)}
          </ul>
        )}
        <p className="text-xs text-slate-500">Nội dung file được đưa vào ô trên, bạn xem và sửa được trước khi giao.</p>
      </div>
      {paused && <p role="status" className="rounded-lg bg-yellow-100 px-3 py-2 text-sm text-yellow-900">Hệ thống đang tạm dừng: chưa giao việc mới được.</p>}
      <button type="submit" disabled={assign.isPending || paused} className="rounded-lg bg-brand px-4 py-2 text-sm text-white hover:bg-brand-dark disabled:opacity-50">
        {assign.isPending ? 'Đang gửi…' : 'Giao việc'}
      </button>
    </form>
  )
}
