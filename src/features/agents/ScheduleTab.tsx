import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { ApiError } from '../../api/http'
import { agentScheduleAction, getAgentSchedule, listAgentChannels, type ScheduleAction, type ScheduleBody } from '../../api/hermes'
import { describeError } from '../settingsAi/errors'

const BTN = 'rounded-lg border border-slate-300 px-2.5 py-1 text-xs hover:bg-slate-50 disabled:opacity-50'
const box = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand focus:outline-none'
const UBUNTU = 'ubu'

/** Điều khiển lịch tự động (lenlich, chỉ có trên máy Ubuntu). Gọi thẳng, không qua AI. Không có "đăng ngay" và lệnh hàng loạt. */
export function ScheduleTab({ agentId }: { agentId: string }) {
  const qc = useQueryClient()
  const key = ['hermes', 'schedule', agentId] as const
  const q = useQuery({ queryKey: key, queryFn: () => getAgentSchedule(agentId), retry: false })
  const channels = useQuery({ queryKey: ['hermes', 'channels', agentId], queryFn: () => listAgentChannels(agentId), retry: false, staleTime: 30_000 })
  const [ask, setAsk] = useState<'on' | 'off' | null>(null)
  const [channel, setChannel] = useState('')
  const [days, setDays] = useState('')
  const [count, setCount] = useState('2')
  const act = useMutation({
    gcTime: 0,
    mutationFn: ({ action, body }: { action: ScheduleAction; body: ScheduleBody }) => agentScheduleAction(agentId, action, body),
    onSettled: () => { setAsk(null); return qc.invalidateQueries({ queryKey: key }) },
  })

  if (q.error instanceof ApiError && (q.error.status === 404 || q.error.status === 409)) {
    return <p role="status" className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700">Bot của agent này chưa có lịch tự động: {describeError(q.error).message}</p>
  }
  const data = q.data
  const name = channel.trim()
  const locked = act.isPending || !data?.online
  const run = (action: ScheduleAction, body: ScheduleBody = {}) => act.mutate({ action, body })
  const names = (channels.data?.channels ?? []).filter((c) => c.machine === UBUNTU && !c.imported).map((c) => c.name)
  const error = q.error ?? act.error

  return (
    <section className="space-y-3 text-sm" aria-label="Lịch tự động">
      <div className="flex items-center justify-between gap-2">
        <p className="font-medium">{q.isLoading ? 'Đang tải…' : data?.online ? data.switch : '✖ Máy Ubuntu đang tắt'}</p>
        <button onClick={() => void q.refetch()} disabled={q.isFetching} className={`${BTN} flex items-center gap-1`}>
          <RefreshCw size={12} className={q.isFetching ? 'animate-spin motion-reduce:animate-none' : ''} aria-hidden />Tải lại
        </button>
      </div>
      {data && !data.online && <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-amber-950">{data.error}</p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">⚠ {describeError(error).message}</p>}
      {act.data && <p role="status" className="whitespace-pre-wrap rounded-lg bg-emerald-50 px-3 py-2 text-emerald-900">{act.data.output}</p>}

      {ask ? (
        <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3">
          <p className="text-amber-950">{ask === 'on' ? 'Bật lịch: máy Ubuntu sẽ TỰ ĐĂNG video thật theo lịch, gồm cả phần còn lại của hôm nay.' : 'Tắt lịch: các việc còn chờ hôm nay sẽ bị bỏ qua.'}</p>
          <div className="flex gap-2">
            <button disabled={locked} onClick={() => run(ask)} className="rounded-lg bg-brand px-3 py-1.5 text-white disabled:opacity-50">{ask === 'on' ? 'Xác nhận bật lịch' : 'Xác nhận tắt lịch'}</button>
            <button onClick={() => setAsk(null)} className={BTN}>Huỷ</button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <button disabled={locked} onClick={() => setAsk('on')} className={BTN}>Bật lịch</button>
          <button disabled={locked} onClick={() => setAsk('off')} className={BTN}>Tắt lịch</button>
          <button disabled={locked} onClick={() => run('skip-today')} className={BTN}>Hôm nay bỏ qua tất cả</button>
        </div>
      )}

      <fieldset className="space-y-2 rounded-lg border border-slate-200 p-3">
        <legend className="px-1 font-medium">Theo kênh</legend>
        <input className={box} list="schedule-channels" value={channel} onChange={(e) => setChannel(e.target.value)} placeholder="Chọn hoặc gõ tên kênh" aria-label="Kênh" />
        <datalist id="schedule-channels">{names.map((n) => <option key={n} value={n} />)}</datalist>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1">Nghỉ <input type="number" min={1} max={90} value={days} onChange={(e) => setDays(e.target.value)} className="w-16 rounded border border-slate-300 px-1 py-0.5" /> ngày</label>
          <button disabled={locked || !name} onClick={() => run('pause', days ? { channel: name, days: Number(days) } : { channel: name })} className={BTN}>Tạm dừng</button>
          <button disabled={locked || !name} onClick={() => run('resume', { channel: name })} className={BTN}>Bật lại</button>
          <button disabled={locked || !name} onClick={() => run('skip-today', { channel: name })} className={BTN}>Bỏ qua hôm nay</button>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1">Đăng <input type="number" min={1} max={20} value={count} onChange={(e) => setCount(e.target.value)} className="w-16 rounded border border-slate-300 px-1 py-0.5" /> video/ngày</label>
          <button disabled={locked || !name || !count} onClick={() => run('set-count', { channel: name, count: Number(count) })} className={BTN}>Lưu</button>
        </div>
      </fieldset>

      {data?.status && <details open><summary className="cursor-pointer font-medium">Tiến độ hôm nay</summary><pre className="mt-1 whitespace-pre-wrap text-xs">{data.status}</pre></details>}
      {data?.plan && <details><summary className="cursor-pointer font-medium">Giờ chạy từng kênh</summary><pre className="mt-1 whitespace-pre-wrap text-xs">{data.plan}</pre></details>}
    </section>
  )
}
