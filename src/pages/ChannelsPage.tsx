import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { LoaderCircle, RefreshCw, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { agentChannelAction, getChannelOverview, getPublishJob, publishChannels, startChannelCheck } from '../api/hermes'
import { ErrorBanner } from '../components/ErrorBanner'
import { describeError } from '../features/settingsAi/errors'
import { channelHealth, LOW_DRAFTS, sortByHealth, timeAgo, type Health } from '../lib/channelHealth'
import { channelMatches, channelSubtitle, channelTitle } from '../lib/channelLabel'
import type { ChannelOverviewRow } from '../types/hermes'

const BTN = 'rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 disabled:opacity-50'
const PRIMARY = 'rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-50'
const WINDOWS = 'win'

const HEALTH: Record<Health, { label: string; className: string }> = {
  error: { label: 'Lỗi', className: 'bg-red-100 text-red-800' },
  setup: { label: 'Thiếu link', className: 'bg-amber-100 text-amber-900' },
  low: { label: 'Sắp hết nháp', className: 'bg-yellow-100 text-yellow-900' },
  unknown: { label: 'Chưa kiểm tra', className: 'bg-slate-100 text-slate-700' },
  ok: { label: 'Ổn', className: 'bg-emerald-100 text-emerald-800' },
}
const RUN_TEXT: Record<string, string> = { success: 'Thành công', partial: 'Một phần', failed: 'Thất bại', skipped: 'Bỏ qua', running: 'Đang chạy', planned: 'Đã lên lịch' }
const JOB_TEXT: Record<string, string> = { queued: 'đang chờ', running: 'đang đăng…', done: 'xong', partial: 'một phần', failed: 'lỗi', blocked: 'không đăng', 'no-drafts': 'hết nháp', 'nothing-to-do': 'extension không chạy' }
const JOB_TONE: Record<string, string> = { done: 'text-emerald-700', partial: 'text-amber-700', failed: 'text-red-700', blocked: 'text-amber-800', 'no-drafts': 'text-slate-600' }
const CHIP = 'shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium'

/** Kênh máy Windows có dấu từ app Profile YTB (aiPublish...); thiếu khi app chưa mở hoặc kênh máy khác. */
const hasAppFlags = (c: ChannelOverviewRow) => c.machine === WINDOWS && c.aiPublish != null
const notAllowed = (c: ChannelOverviewRow) => hasAppFlags(c) && c.aiPublish === false

type Filter = 'all' | 'attention' | Health
const key = (c: ChannelOverviewRow) => `${c.machine}/${c.name}`
const needsAttention = (h: Health) => h === 'error' || h === 'setup' || h === 'low'

function Stat({ label, value, tone }: { label: string; value: number | string; tone?: string }) {
  return (
    <div className="rounded-card border border-slate-200 bg-white p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-600">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${tone ?? ''}`}>{value}</p>
    </div>
  )
}

/** Quản lý các Profile riêng trên mọi máy: kênh nào cần xử lý, còn bao nhiêu nháp, lần đăng gần nhất. Mọi thao tác đi thẳng, không qua AI. */
export default function ChannelsPage() {
  const qc = useQueryClient()
  const job = useQuery({ queryKey: ['hermes', 'publish'], queryFn: getPublishJob, retry: false, refetchInterval: (s) => (s.state.data?.state === 'running' ? 3000 : false) })
  const q = useQuery({
    queryKey: ['hermes', 'channels-overview'], queryFn: getChannelOverview, retry: false,
    refetchInterval: (s) => (s.state.data?.check.state === 'running' || job.data?.state === 'running' ? 3000 : 30_000),
  })
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [machine, setMachine] = useState('all')
  const [group, setGroup] = useState('all')
  const [autoOnly, setAutoOnly] = useState(false)
  const [count, setCount] = useState('1')
  const [ask, setAsk] = useState<ChannelOverviewRow | null>(null)
  const refresh = () => qc.invalidateQueries({ queryKey: ['hermes', 'channels-overview'] })
  const agentId = q.data?.agentId ?? ''

  const chrome = useMutation({
    gcTime: 0,
    mutationFn: (c: ChannelOverviewRow) => agentChannelAction(agentId, c.status === 'RUNNING' ? 'close' : 'open', c.name, c.machine),
    onSettled: refresh,
  })
  const publish = useMutation({
    gcTime: 0,
    mutationFn: (c: ChannelOverviewRow) => publishChannels(agentId, [c.name], Number(count)),
    onSuccess: (j) => qc.setQueryData(['hermes', 'publish'], j),
    onSettled: () => { setAsk(null); return refresh() },
  })
  const check = useMutation({ gcTime: 0, mutationFn: () => startChannelCheck(), onSettled: refresh })

  const rows = useMemo(() => sortByHealth(q.data?.channels ?? []), [q.data])
  const groups = useMemo(() => [...new Set(rows.map((r) => r.group).filter((g): g is string => Boolean(g)))].sort(), [rows])
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return rows.filter((c) => {
      const h = channelHealth(c)
      return channelMatches(c, needle)
        && (!autoOnly || c.autoPublish)
        && (machine === 'all' || c.machine === machine)
        && (group === 'all' || c.group === group)
        && (filter === 'all' || (filter === 'attention' ? needsAttention(h) : h === filter))
    })
  }, [rows, query, machine, group, filter, autoOnly])

  const healths = rows.map(channelHealth)
  const attention = healths.filter(needsAttention).length
  const today = rows.reduce((sum, r) => sum + r.videosToday, 0)
  const drafts = rows.reduce((sum, r) => sum + (r.drafts ?? 0), 0)
  const checking = q.data?.check.state === 'running'
  const publishing = job.data?.state === 'running'
  const videos = Number(count)
  const validCount = Number.isInteger(videos) && videos >= 1 && videos <= 20
  // Mốc của lần tải dữ liệu gần nhất đủ ổn định cho chữ "x phút trước", không gọi hàm không thuần trong render.
  const now = Math.max(q.dataUpdatedAt, job.dataUpdatedAt)
  const error = chrome.error ?? publish.error ?? check.error

  return (
    <div className="mx-auto h-full max-w-6xl space-y-5 overflow-y-auto p-4 pb-24 sm:p-6 sm:pb-24">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Kênh YouTube</h1>
          <p className="text-sm text-slate-600">Tình trạng các Profile riêng trên mọi máy. Kênh cần xử lý luôn ở đầu danh sách.</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => void q.refetch()} disabled={q.isFetching} className={`${BTN} flex items-center gap-1 py-1.5`}>
            <RefreshCw size={14} className={q.isFetching ? 'animate-spin motion-reduce:animate-none' : ''} aria-hidden />Tải lại
          </button>
          <button onClick={() => check.mutate()} disabled={checking || publishing || check.isPending || rows.length === 0} className={PRIMARY}>
            {checking ? `Đang kiểm tra ${q.data?.check.done}/${q.data?.check.total}…` : 'Kiểm tra tất cả'}
          </button>
        </div>
      </header>

      {q.isError && <ErrorBanner message={describeError(q.error).message} onRetry={() => void q.refetch()} />}
      {error && <p role="alert" className="rounded-card bg-red-50 px-3 py-2 text-sm text-red-800">⚠ {describeError(error).message}</p>}

      {q.data && (
        <div className="flex flex-wrap gap-2 text-sm">
          {q.data.machines.map((m) => (
            <span key={m.key} title={m.error ?? undefined} className={`rounded-full px-3 py-1 font-medium ${m.online ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
              {m.online ? '●' : '✖'} {m.label}{m.online ? '' : ' đang tắt: không thấy kênh của máy này'}
            </span>
          ))}
        </div>
      )}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Tổng quan">
        <Stat label="Tổng kênh" value={rows.length} />
        <Stat label="Cần xử lý" value={attention} tone={attention > 0 ? 'text-red-700' : 'text-emerald-700'} />
        <Stat label="Đăng hôm nay" value={today} />
        <Stat label="Nháp đã biết" value={drafts} />
      </section>

      {ask && (
        <div className="space-y-2 rounded-card border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <p>Công khai <strong>{videos} video</strong> trên kênh <strong>{channelTitle(ask)}</strong> ({ask.name}). Video công khai ngay, không thu hồi trọn vẹn được.</p>
          {hasAppFlags(ask) ? (
            <ul className="list-disc space-y-0.5 pl-5">
              <li>Thumbnail: {ask.changeThumbnail ? <strong>đổi sang ảnh mới</strong> : 'giữ nguyên'}</li>
              <li>Title: {ask.changeTitle ? <strong>đổi sang title mới</strong> : 'giữ nguyên'}</li>
              {(ask.changeThumbnail || ask.changeTitle) && (
                <li>App Profile YTB tự tạo ảnh/title còn thiếu (GenImageFlowAI) rồi mới đăng; nháp vẫn thiếu sẽ bị bỏ qua, không đăng ảnh/title cũ.</li>
              )}
              <li>Chống spam: kênh đăng trùng giờ (lệch dưới 60 phút) so với 2 ngày trước thì app không đăng.</li>
            </ul>
          ) : (
            <p className="text-amber-900">Chưa đọc được thiết lập của kênh trong app Profile YTB (app chưa mở?). App vẫn kiểm tra lại khi đăng.</p>
          )}
          <div className="flex gap-2">
            <button onClick={() => publish.mutate(ask)} disabled={publish.isPending || notAllowed(ask)} className={PRIMARY}>{publish.isPending ? 'Đang gửi…' : 'Xác nhận công khai'}</button>
            <button onClick={() => setAsk(null)} className={BTN}>Huỷ</button>
          </div>
        </div>
      )}

      {job.data && job.data.items.length > 0 && (
        <section className="rounded-card border border-slate-200 bg-white p-3 text-sm" aria-label="Đợt công khai">
          <p className="font-semibold">{publishing ? 'Đang công khai…' : 'Đợt công khai gần nhất'}</p>
          <ul className="mt-1 space-y-1.5 text-slate-700">
            {job.data.items.map((i) => (
              <li key={i.name}>
                <span className="font-medium">{i.name}</span>: <span className={JOB_TONE[i.state] ?? ''}>{JOB_TEXT[i.state] ?? i.state}</span>
                {i.state === 'queued' || i.state === 'running' || i.state === 'blocked' ? '' : ` · đăng ${i.ok}${i.err ? `, lỗi/bỏ qua ${i.err}` : ''}`}
                {i.message && <span className="block whitespace-pre-line break-words text-xs text-slate-600">{i.message.split('; ').join('\n')}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-wrap items-center gap-2" aria-label="Bộ lọc">
        <label className="flex min-w-48 flex-1 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm">
          <Search size={14} aria-hidden />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm kênh, Gmail, Chrome" aria-label="Tìm kênh" className="w-full bg-transparent focus:outline-none" />
        </label>
        <select value={filter} onChange={(e) => setFilter(e.target.value as Filter)} aria-label="Lọc theo tình trạng" className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm">
          <option value="all">Mọi tình trạng</option>
          <option value="attention">Cần xử lý</option>
          {(Object.keys(HEALTH) as Health[]).map((h) => <option key={h} value={h}>{HEALTH[h].label}</option>)}
        </select>
        <select value={machine} onChange={(e) => setMachine(e.target.value)} aria-label="Lọc theo máy" className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm">
          <option value="all">Mọi máy</option>
          {q.data?.machines.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
        </select>
        {groups.length > 0 && (
          <select value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Lọc theo nhóm" className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm">
            <option value="all">Mọi nhóm</option>
            {groups.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        )}
        <label className="flex items-center gap-1.5 text-sm text-slate-700"><input type="checkbox" checked={autoOnly} onChange={(e) => setAutoOnly(e.target.checked)} /> Chỉ kênh tự đăng</label>
        <label className="flex items-center gap-1 text-sm text-slate-700">Đăng <input type="number" min={1} max={20} value={count} onChange={(e) => setCount(e.target.value)} aria-label="Số video mỗi lần công khai" className="w-14 rounded border border-slate-300 bg-white px-1 py-1" /> video/lần</label>
      </section>

      {q.isLoading && <div className="h-48 animate-pulse rounded-card bg-slate-200" aria-busy="true" />}
      {q.data && visible.length === 0 && <p className="rounded-card border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">{rows.length === 0 ? 'Chưa có Profile riêng nào. Hãy tạo trong app Profile YTB.' : 'Không có kênh nào khớp bộ lọc.'}</p>}

      {visible.length > 0 && (
        <div className="overflow-x-auto rounded-card border border-slate-200 bg-white">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-600">
                <th scope="col" className="px-3 py-2">Tình trạng</th>
                <th scope="col" className="px-3 py-2">Kênh</th>
                <th scope="col" className="px-3 py-2">Máy</th>
                <th scope="col" className="px-3 py-2 text-right">Nháp</th>
                <th scope="col" className="px-3 py-2">Đăng gần nhất</th>
                <th scope="col" className="px-3 py-2 text-right">Hôm nay / 7 ngày</th>
                <th scope="col" className="px-3 py-2 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((c) => {
                const h = HEALTH[channelHealth(c)]
                const open = c.status === 'RUNNING'
                const busy = chrome.isPending && key(chrome.variables) === key(c)
                const note = c.checkError ?? c.lastRun?.errorText
                const machineLabel = q.data?.machines.find((m) => m.key === c.machine)?.label ?? c.machine
                return (
                  <tr key={key(c)} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                    <td className="px-3 py-2"><span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${h.className}`}>{h.label}</span></td>
                    <th scope="row" className="max-w-64 px-3 py-2 text-left font-medium">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate" title={channelTitle(c)}>{channelTitle(c)}</span>
                        {c.autoPublish && <span className={`${CHIP} bg-sky-100 text-sky-900`}>Tự đăng {c.videosPerDay ?? '?'}/ngày</span>}
                      </span>
                      {hasAppFlags(c) && (
                        <span className="mt-0.5 flex flex-wrap gap-1">
                          <span className={`${CHIP} ${c.aiPublish ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}
                            title={c.aiPublish ? 'Được công khai từ đây (đã tích trong app Profile YTB)' : 'Chưa tích "AI công khai" trong app Profile YTB'}>
                            {c.aiPublish ? 'Cho công khai' : 'Chưa cho công khai'}
                          </span>
                          {c.changeThumbnail && <span className={`${CHIP} bg-violet-100 text-violet-900`} title="Đăng với thumbnail mới">Đổi thumbnail</span>}
                          {c.changeTitle && <span className={`${CHIP} bg-violet-100 text-violet-900`} title="Đăng với title mới">Đổi title</span>}
                        </span>
                      )}
                      <span className="block truncate text-xs font-normal text-slate-600" title={channelSubtitle(c)}>{[channelSubtitle(c), c.group, open ? 'Chrome đang mở' : null].filter(Boolean).join(' · ')}</span>
                    </th>
                    <td className="px-3 py-2 text-slate-700">{machineLabel}</td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      <span className={c.drafts !== null && c.drafts <= LOW_DRAFTS ? 'font-semibold text-yellow-800' : ''}>{c.drafts ?? '–'}</span>
                      <span className="block text-xs text-slate-600">{c.draftsAt ? timeAgo(c.draftsAt, now) : ''}</span>
                    </td>
                    <td className="max-w-56 px-3 py-2">
                      <span className="block">{c.lastRun ? `${RUN_TEXT[c.lastRun.status] ?? c.lastRun.status} ${c.lastRun.published}/${c.lastRun.requested ?? '?'}` : 'Chưa đăng'}</span>
                      <span className="block truncate text-xs text-slate-600" title={note ?? undefined}>{note ?? (c.lastRun ? timeAgo(c.lastRun.at, now) : '')}</span>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{c.videosToday} / {c.videosWeek}</td>
                    <td className="px-3 py-2">
                      <span className="flex justify-end gap-1">
                        <button onClick={() => chrome.mutate(c)} disabled={chrome.isPending} className={`${BTN} flex items-center gap-1 whitespace-nowrap`}>
                          {busy && <LoaderCircle size={12} className="animate-spin motion-reduce:animate-none" aria-hidden />}{open ? 'Đóng Chrome' : 'Mở Chrome'}
                        </button>
                        {c.machine === WINDOWS && c.hasLink && (
                          <button onClick={() => setAsk(c)} disabled={publishing || checking || !validCount || notAllowed(c)}
                            title={notAllowed(c) ? 'Tích "AI công khai" cho kênh này trong app Profile YTB (màn Nhóm & Lịch) để công khai từ đây' : undefined}
                            className={`${BTN} whitespace-nowrap`}>Công khai</button>
                        )}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
