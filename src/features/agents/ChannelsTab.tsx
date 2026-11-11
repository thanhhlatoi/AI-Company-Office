import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { LoaderCircle, RefreshCw, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ApiError } from '../../api/http'
import { agentChannelAction, getPublishJob, listAgentChannels, publishChannels, type ChannelAction } from '../../api/hermes'
import { channelMatches, channelSubtitle, channelTitle } from '../../lib/channelLabel'
import type { HermesChannel } from '../../types/hermes'
import { describeError } from '../settingsAi/errors'

const BTN = 'rounded-lg border border-slate-300 px-2.5 py-1 text-xs hover:bg-slate-50 disabled:opacity-50'
const WINDOWS = 'win'
const rowKey = (c: Pick<HermesChannel, 'machine' | 'name'>) => `${c.machine}/${c.name}`
const canPublish = (c: HermesChannel) => c.machine === WINDOWS && c.hasLink
const STATE_TEXT: Record<string, string> = {
  queued: 'đang chờ', running: 'đang đăng…', done: 'xong', partial: 'một phần', failed: 'lỗi', blocked: 'chưa chạy', 'no-drafts': 'hết nháp', 'nothing-to-do': 'extension không chạy',
}

/** Chỉ Profile riêng. Mở/đóng Chrome và công khai đều đi thẳng, không qua AI. Công khai dùng lenlich trên máy Windows. */
export function ChannelsTab({ agentId }: { agentId: string }) {
  const qc = useQueryClient()
  const key = ['hermes', 'channels', agentId] as const
  const q = useQuery({ queryKey: key, queryFn: () => listAgentChannels(agentId), retry: false })
  const job = useQuery({ queryKey: ['hermes', 'publish'], queryFn: getPublishJob, retry: false, refetchInterval: (s) => (s.state.data?.state === 'running' ? 3000 : false) })
  const [query, setQuery] = useState('')
  const [count, setCount] = useState('2')
  const [ask, setAsk] = useState<string[] | null>(null)
  const act = useMutation({
    gcTime: 0,
    mutationFn: ({ channel, action }: { channel: HermesChannel; action: ChannelAction }) => agentChannelAction(agentId, action, channel.name, channel.machine),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  })
  const publish = useMutation({
    gcTime: 0,
    mutationFn: (names: string[]) => publishChannels(agentId, names, Number(count)),
    onSuccess: (j) => qc.setQueryData(['hermes', 'publish'], j),
    onSettled: () => setAsk(null),
  })
  const own = useMemo(() => (q.data?.channels ?? []).filter((c) => !c.imported), [q.data])
  const channels = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return own.filter((c) => channelMatches(c, needle))
  }, [own, query])
  const publishable = own.filter(canPublish).map((c) => c.name)

  if (q.error instanceof ApiError && (q.error.status === 404 || q.error.status === 409)) {
    return <p role="status" className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700">Bot của agent này chưa điều khiển được kênh: {describeError(q.error).message}</p>
  }
  const pending = act.isPending ? rowKey(act.variables.channel) : null
  const error = q.error ?? act.error ?? publish.error
  const running = job.data?.state === 'running'
  const videos = Number(count)
  const validCount = Number.isInteger(videos) && videos >= 1 && videos <= 20

  return (
    <section className="space-y-3 text-sm" aria-label="Kênh YouTube">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ul className="flex flex-wrap gap-3">
          {(q.data?.machines ?? []).map((m) => (
            <li key={m.key} title={m.error ?? undefined} className={m.online ? 'text-emerald-800' : 'text-red-800'}>{m.online ? '●' : '✖'} {m.label}{m.online ? '' : ' (tắt)'}</li>
          ))}
        </ul>
        <button onClick={() => void q.refetch()} disabled={q.isFetching} className={`${BTN} flex items-center gap-1`}>
          <RefreshCw size={12} className={q.isFetching ? 'animate-spin motion-reduce:animate-none' : ''} aria-hidden />Tải lại
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-2">
        <label className="flex items-center gap-1">Công khai <input type="number" min={1} max={20} value={count} onChange={(e) => setCount(e.target.value)} aria-label="Số video mỗi kênh" className="w-14 rounded border border-slate-300 px-1 py-0.5" /> video/kênh</label>
        <button disabled={running || !validCount || publishable.length === 0} onClick={() => setAsk(publishable)} className={BTN}>Công khai tất cả kênh Windows ({publishable.length})</button>
      </div>

      {ask && (
        <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3">
          <p className="text-amber-950">Công khai <strong>{videos} video</strong> trên <strong>{ask.length} kênh</strong> (tối đa {videos * ask.length} video). Video công khai ngay, không thu hồi trọn vẹn được.</p>
          <p className="text-xs text-amber-950">{ask.join(', ')}</p>
          <div className="flex gap-2">
            <button disabled={publish.isPending} onClick={() => publish.mutate(ask)} className="rounded-lg bg-brand px-3 py-1.5 text-white disabled:opacity-50">{publish.isPending ? 'Đang gửi…' : 'Xác nhận công khai'}</button>
            <button onClick={() => setAsk(null)} className={BTN}>Huỷ</button>
          </div>
        </div>
      )}

      {job.data && job.data.items.length > 0 && (
        <div className="rounded-lg border border-slate-200 p-2">
          <p className="font-medium">{running ? 'Đang công khai…' : 'Đợt công khai gần nhất'}</p>
          <ul className="mt-1 space-y-0.5 text-xs">
            {job.data.items.map((i) => (
              <li key={i.name}>{i.name}: {STATE_TEXT[i.state] ?? i.state}{i.state === 'queued' || i.state === 'running' ? '' : ` (đăng ${i.ok}, lỗi ${i.err}${i.remaining === null ? '' : `, còn ${i.remaining} nháp`})`}{i.message ? ` · ${i.message}` : ''}</li>
            ))}
          </ul>
        </div>
      )}

      <label className="flex items-center gap-2 rounded-lg border border-slate-300 px-2 py-1">
        <Search size={14} aria-hidden />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm kênh, Gmail, Chrome" aria-label="Tìm kênh" className="w-full bg-transparent focus:outline-none" />
      </label>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">⚠ {describeError(error).message}</p>}
      {q.isLoading && <p className="text-slate-600">Đang tải…</p>}
      {q.data && channels.length === 0 && <p className="text-slate-600">Chưa có Profile riêng nào.</p>}
      <ul className="divide-y divide-slate-200">
        {channels.map((c) => {
          const open = c.status === 'RUNNING'
          const busy = pending === rowKey(c)
          return (
            <li key={rowKey(c)} className="flex items-center justify-between gap-2 py-2">
              <span className="min-w-0">
                <span className="block truncate font-medium" title={channelTitle(c)}>{channelTitle(c)}{c.autoPublish ? ` · tự đăng ${c.videosPerDay ?? '?'}/ngày` : ''}</span>
                <span className="block truncate text-xs text-slate-600">{channelSubtitle(c)} · {c.machine} · {open ? 'đang mở' : 'đã đóng'}{c.hasLink ? '' : ' · chưa có Link Studio'}</span>
              </span>
              <span className="flex shrink-0 gap-1">
                <button disabled={act.isPending} onClick={() => act.mutate({ channel: c, action: open ? 'close' : 'open' })} className={`${BTN} flex items-center gap-1`}>
                  {busy && <LoaderCircle size={12} className="animate-spin motion-reduce:animate-none" aria-hidden />}
                  {open ? 'Đóng Chrome' : 'Mở Chrome'}
                </button>
                {canPublish(c) && <button disabled={running || !validCount} onClick={() => setAsk([c.name])} className={BTN}>Công khai</button>}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
