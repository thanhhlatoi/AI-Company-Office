import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FolderOpen, RefreshCw } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { getAutoPublish, getPublishJob, linkFolder, listAgentChannels, listChromeFolders, publishChannels, setAutoPublish } from '../../api/hermes'
import { markPublished, usePublishedToday } from '../../lib/publishedLog'
import type { ChromeFolder } from '../../types/hermes'
import { describeError } from '../settingsAi/errors'

const BTN = 'rounded-lg border border-slate-300 px-2.5 py-1 text-xs hover:bg-slate-50 disabled:opacity-50'
const WINDOWS = 'win'
const STATE_TEXT: Record<string, string> = { queued: 'đang chờ', running: 'đang đăng…', done: 'xong', partial: 'xong một phần', 'no-drafts': 'hết nháp', blocked: 'bị chặn', failed: 'lỗi' }

/**
 * Cột "Kênh trên máy Windows": các thư mục Chrome trong app Profile YTB. Công khai cả thư mục chạy lần lượt từng kênh qua app Profile YTB (kênh tích Đổi thumbnail/title được đổi mới, chống spam 60 phút).
 * Chỉ đăng profile đã tích "AI công khai" trong app và đã có Link Studio; profile thiếu link có nút "Lấy Link Studio".
 */
export function FoldersPanel({ agentId, count, validCount }: { agentId: string; count: number; validCount: boolean }) {
  const qc = useQueryClient()
  const folders = useQuery({ queryKey: ['hermes', 'folders'], queryFn: listChromeFolders, retry: false })
  const channels = useQuery({ queryKey: ['hermes', 'channels', agentId], queryFn: () => listAgentChannels(agentId), retry: false })
  const [ask, setAsk] = useState<{ label: string; ready: string[]; skipped: string[]; groups: string[] } | null>(null)
  const [off, setOff] = useState<Set<string>>(new Set()) // kênh bị bỏ tick; mặc định mọi kênh đăng được đều được chọn
  const toggle = (p: string) => setOff((o) => { const n = new Set(o); if (n.has(p)) n.delete(p); else n.add(p); return n })
  const [jobId, setJobId] = useState<string | null>(null)
  const hasLink = useMemo(() => new Set((channels.data?.channels ?? []).filter((c) => c.machine === WINDOWS && !c.imported && c.hasLink).map((c) => c.name)), [channels.data])
  const job = useQuery({
    queryKey: ['hermes', 'publish-job', jobId], queryFn: getPublishJob, enabled: Boolean(jobId), retry: false,
    refetchInterval: (s) => (s.state.data?.id === jobId && s.state.data.state !== 'running' ? false : 4000),
  })
  // Bấm một lần: kênh nào chưa có Link Studio thì tự lấy trước (mở Chrome, chỉ đọc), rồi đăng các kênh đã có link.
  const [dropped, setDropped] = useState<string[]>([])
  const publish = useMutation({
    gcTime: 0,
    mutationFn: async ({ names, groups }: { names: string[]; groups: string[] }) => {
      for (const g of groups) await linkFolder(g)
      const fresh = await listAgentChannels(agentId)
      qc.setQueryData(['hermes', 'channels', agentId], fresh)
      const ok = new Set(fresh.channels.filter((c) => c.machine === WINDOWS && !c.imported && c.hasLink).map((c) => c.name))
      const final = names.filter((n) => ok.has(n))
      setDropped(names.filter((n) => !ok.has(n)))
      if (final.length === 0) throw new Error('Không lấy được Link Studio cho kênh nào (kiểm tra profile đã đăng nhập YouTube chưa)')
      return publishChannels(agentId, final, count)
    },
    onSuccess: (j) => setJobId(j.id),
    onSettled: () => setAsk(null),
  })
  const link = useMutation({
    gcTime: 0,
    mutationFn: (f: ChromeFolder) => linkFolder(f.group),
    onSettled: () => { void qc.invalidateQueries({ queryKey: ['hermes', 'channels', agentId] }); void qc.invalidateQueries({ queryKey: ['hermes', 'folders'] }) },
  })
  const auto = useQuery({ queryKey: ['hermes', 'auto-publish'], queryFn: getAutoPublish, retry: false, refetchInterval: 60_000 })
  const toggleAuto = useMutation({
    gcTime: 0,
    mutationFn: (on: boolean) => {
      const t = new Date(); t.setDate(t.getDate() + 1)   // chạy từ ngày mai
      const startDate = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
      return setAutoPublish(on, { count, startDate })
    },
    onSuccess: (d) => qc.setQueryData(['hermes', 'auto-publish'], d),
    onSettled: () => setConfirmAuto(false),
  })
  const [confirmAuto, setConfirmAuto] = useState(false)
  const mine = job.data?.id === jobId ? job.data : undefined
  const publishedToday = usePublishedToday()
  useEffect(() => { if (mine) markPublished(mine.items, mine.id) }, [mine])
  const running = Boolean(jobId) && !(mine && mine.state !== 'running') && !job.isError
  const list = (folders.data?.groups ?? []).filter((f) => f.count > 0)
  const picked = (f: ChromeFolder) => f.ai_allowed.filter((p) => !off.has(p))
  const needLink = (f: ChromeFolder) => (picked(f).some((p) => !hasLink.has(p)) ? [f.group] : [])
  const allPicked = list.flatMap(picked)
  const busy = running || publish.isPending || !validCount

  return (
    <section className="space-y-2 rounded-lg border border-slate-200 p-3" aria-label="Thư mục Chrome trên máy Windows">
      <div className="flex items-center justify-between gap-2">
        <p className="font-medium">Thư mục trên máy Windows</p>
        <button onClick={() => { void folders.refetch(); void channels.refetch() }} disabled={folders.isFetching} className={`${BTN} flex items-center gap-1`}>
          <RefreshCw size={12} className={folders.isFetching ? 'animate-spin motion-reduce:animate-none' : ''} aria-hidden />Tải lại
        </button>
      </div>
      <p className="text-xs text-slate-600">Công khai cả thư mục chạy lần lượt từng kênh bằng extension. Chỉ đăng profile đã tích “AI công khai” trong app Profile YTB; kênh chưa có Link Studio được tự lấy trước khi đăng.</p>

      <div className="space-y-1.5 rounded-lg border border-slate-200 p-2" aria-label="Tự động đăng">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium">Tự động đăng kênh: {auto.data ? (auto.data.enabled ? <span className="text-emerald-800">đang bật</span> : <span className="text-slate-600">đang tắt</span>) : auto.isError ? <span className="text-slate-600">chưa đọc được</span> : '…'}</p>
          <span className="flex gap-2">
            <button disabled={toggleAuto.isPending || !validCount || auto.data?.enabled === true || allPicked.length === 0} onClick={() => setConfirmAuto(true)} className={BTN}>Bật đăng kênh tự động</button>
            <button disabled={toggleAuto.isPending || auto.data?.enabled === false} onClick={() => toggleAuto.mutate(false)} className={BTN}>Tắt đăng kênh tự động</button>
          </span>
        </div>
        <p className="text-xs text-slate-600">Từ ngày mai, mỗi ngày từ 00:00 đến 23:59 app tự chọn ngẫu nhiên giờ và kênh đã tích “AI công khai” để đăng, {count} video mỗi kênh.</p>
        {auto.data?.enabled && <p className="text-xs text-slate-700">{[auto.data.startDate && `Bắt đầu ${auto.data.startDate}`, auto.data.channels !== null && `${auto.data.channels} kênh`, auto.data.count !== null && `${auto.data.count} video/kênh/ngày`, auto.data.nextRunAt && `lần tới ${new Date(auto.data.nextRunAt).toLocaleString('vi-VN')}`].filter(Boolean).join(' · ')}</p>}
        {auto.data?.enabled && auto.data.offline && <p role="status" className="rounded bg-amber-50 p-2 text-xs text-amber-900">Máy đang mất mạng: các kênh tới giờ đang chờ, có mạng lại app tự đăng tiếp.</p>}
        {confirmAuto && (
          <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-2 text-xs text-amber-950">
            <p>Bật tự động đăng từ ngày mai: {count} video mỗi kênh mỗi ngày, ngẫu nhiên từ 00:00 đến 23:59, trên {allPicked.length} kênh đã chọn. Video công khai ngay, không thu hồi trọn vẹn được. Tắt bất cứ lúc nào bằng nút bên cạnh.</p>
            <div className="flex gap-2">
              <button disabled={toggleAuto.isPending} onClick={() => toggleAuto.mutate(true)} className="rounded-lg bg-brand px-3 py-1.5 text-white disabled:opacity-50">{toggleAuto.isPending ? 'Đang bật…' : 'Xác nhận bật'}</button>
              <button onClick={() => setConfirmAuto(false)} className={BTN}>Huỷ</button>
            </div>
          </div>
        )}
        {toggleAuto.error && <p role="alert" className="rounded bg-red-50 p-2 text-xs text-red-800">⚠ {describeError(toggleAuto.error).message}</p>}
      </div>

      {folders.isError && <p role="alert" className="rounded-lg bg-red-50 p-2 text-red-800">⚠ {describeError(folders.error).message}</p>}
      {folders.isLoading && <p className="text-slate-600">Đang tải thư mục…</p>}
      {folders.data && list.length === 0 && <p className="text-slate-600">Chưa có thư mục nào có Chrome. Hãy tạo thư mục và thêm Chrome trong app Profile YTB.</p>}

      {allPicked.length > 0 && list.length > 1 && (
        <button disabled={busy} onClick={() => setAsk({ label: 'các thư mục đã chọn', ready: allPicked, skipped: [], groups: list.flatMap(needLink) })} className={BTN}>Công khai tất cả kênh đã chọn ({allPicked.length} kênh, mọi thư mục)</button>
      )}

      <ul className="space-y-2">
        {list.map((f) => {
          const allowed = new Set(f.ai_allowed)
          const ready = picked(f)
          const noLink = f.ai_allowed.filter((p) => !hasLink.has(p))
          const skipped = f.profiles.length - allowed.size
          return (
            <li key={f.group} className="rounded-lg bg-slate-50 p-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1.5 font-medium"><FolderOpen size={14} aria-hidden /><span className="truncate">{f.group}</span><span className="text-xs font-normal text-slate-600">· chọn {ready.length}/{f.count}</span></span>
                <span className="flex gap-2">
                  {noLink.length > 0 && <button disabled={link.isPending || running} onClick={() => link.mutate(f)} className={BTN} title="Chỉ lấy link trước, không đăng gì (bấm Công khai cũng tự lấy)">{link.isPending && link.variables?.group === f.group ? 'Đang lấy link…' : 'Lấy Link Studio'}</button>}
                  <button disabled={busy || ready.length === 0} onClick={() => setAsk({ label: `thư mục ${f.group}`, ready, skipped: f.profiles.filter((p) => !ready.includes(p)), groups: needLink(f) })} className={BTN}
                    title={ready.length === 0 ? 'Chưa chọn kênh nào (cần tích “AI công khai” trong app)' : undefined}>Công khai kênh đã chọn</button>
                </span>
              </div>
              <p className="mt-1 text-xs">
                {[...f.profiles].sort((a, b) => a.localeCompare(b)).map((p) => {
                  const state = !allowed.has(p) ? 'off' : hasLink.has(p) ? 'ok' : 'nolink'
                  const cls = { off: 'text-slate-500 line-through', ok: 'text-emerald-800', nolink: 'text-slate-800' }[state]
                  const tip = { off: 'Chưa tích “AI công khai”: bị bỏ qua', ok: 'Sẽ được đăng', nolink: 'Chưa có Link Studio: sẽ tự lấy khi bấm công khai' }[state]
                  if (state !== 'off') return <label key={p} className={`mr-3 inline-flex items-center gap-1 ${off.has(p) ? 'text-slate-500' : cls}`} title={publishedToday[p] ? `Đã đăng ${publishedToday[p]} video hôm nay` : tip}><input type="checkbox" checked={!off.has(p)} onChange={() => toggle(p)} disabled={running} />{publishedToday[p] ? '✓ ' : ''}{p}</label>
                  return <span key={p} className={`mr-3 inline-block ${cls}`} title={tip}>✖ {p}</span>
                })}
              </p>
              {allowed.size === 0 && <p className="mt-1 rounded bg-amber-50 px-2 py-1 text-xs text-amber-900">Chưa profile nào được tích “AI công khai”. Mở app Profile YTB → màn Nhóm &amp; Lịch → chọn thư mục {f.group} → tích cột “AI công khai” (Cho phép) ở profile muốn đăng.</p>}
              {skipped > 0 && allowed.size > 0 && <p className="text-xs text-slate-600">{skipped} profile chưa tích sẽ bị bỏ qua.</p>}
            </li>
          )
        })}
      </ul>

      {link.data && (
        <p className="rounded-lg bg-slate-100 p-2 text-xs">Lấy link: {Object.keys(link.data.linked).length} xong
          {Object.keys(link.data.failed).length > 0 && ` · lỗi: ${Object.entries(link.data.failed).map(([n, why]) => `${n} (${why})`).join(', ')}`}</p>
      )}
      {link.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">⚠ {describeError(link.error).message}</p>}

      {ask && (
        <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3">
          <p className="text-amber-950">Công khai <strong>{count} video</strong> trên <strong>{ask.ready.length} kênh</strong> của <strong>{ask.label}</strong> (tối đa {count * ask.ready.length} video, mỗi video khoảng 1 phút). Video công khai ngay, không thu hồi trọn vẹn được.</p>
          <p className="text-xs text-amber-950">Đăng: {ask.ready.join(', ')}</p>
          {ask.groups.length > 0 && <p className="text-xs text-amber-950">Kênh chưa có Link Studio sẽ được tự lấy trước (app mở Chrome của profile đó để đọc kênh, có thể mất vài phút).</p>}
          {ask.skipped.length > 0 && <p className="text-xs text-amber-950">Không đăng: {ask.skipped.join(', ')}</p>}
          <div className="flex gap-2">
            <button disabled={publish.isPending} onClick={() => publish.mutate({ names: ask.ready, groups: ask.groups })} className="rounded-lg bg-brand px-3 py-1.5 text-white disabled:opacity-50">{publish.isPending ? (ask.groups.length > 0 ? 'Đang lấy link rồi đăng…' : 'Đang gửi…') : 'Xác nhận công khai'}</button>
            <button onClick={() => setAsk(null)} className={BTN}>Huỷ</button>
          </div>
        </div>
      )}
      {dropped.length > 0 && !running && <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900">Không đăng được vì chưa lấy được Link Studio: {dropped.join(', ')}</p>}
      {publish.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">⚠ {describeError(publish.error).message}</p>}

      {jobId && (
        <div className="rounded-lg border border-slate-200 p-2">
          <p className="font-medium">{running ? 'Đang công khai…' : 'Kết quả công khai'}</p>
          {job.isError && <p className="text-xs text-red-800">⚠ {describeError(job.error).message}</p>}
          <ul className="mt-1 space-y-0.5 text-xs">
            {(mine?.items ?? []).map((i) => (
              <li key={i.name}>{i.name}: {STATE_TEXT[i.state] ?? i.state}{i.ok > 0 || i.state === 'done' ? ` · ${i.ok} video` : ''}{i.err > 0 ? ` · ${i.err} lỗi` : ''}{i.remaining !== null ? ` · còn ${i.remaining} nháp` : ''}{i.message ? ` · ${i.message}` : ''}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
