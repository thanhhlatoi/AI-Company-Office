import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { agentChannelAction, getAutoPublish, getPublishJob, linkFolder, listAgentChannels, listChromeFolders, publishChannels, setAutoPublish, type ChannelAction } from '../../api/hermes'
import { clearPublished, markPublished, usePublishedToday } from '../../lib/publishedLog'
import { describeError } from '../settingsAi/errors'

type Filled = { title: string; input: string }
type Template = {
  key: string
  label: string
  /** Chỉ máy có lịch tự động (lenlich) mới có mẫu này. */
  scheduleOnly?: boolean
  /** Chạy thẳng như /bat, không tạo task cho AI: mở/đóng không có gì để AI suy luận mà lại mất hơn 1 phút. */
  direct?: ChannelAction
  /** Công khai video ngay qua app Profile YTB (không qua AI). Chỉ máy Windows có đường này. */
  publish?: boolean
  /** Bật/tắt tự động đăng của app Profile YTB (không qua AI). Chỉ máy Windows. */
  auto?: 'on' | 'off'
  fill?: (machine: string) => Filled
}

/** Máy có hệ thống lịch tự động. Windows không có nên không hiện các mẫu lịch. */
const SCHEDULE_MACHINE = 'ubu'
const PUBLISH_MACHINE = 'win'
/** Giá trị ô chọn thư mục: đăng mọi thư mục. App Profile YTB tự chia giờ ngẫu nhiên và đăng lần lượt từng kênh. */
const ALL_FOLDERS = '__all__'

/** Không có bật/tắt lịch ở đây: việc đó ở tab Lịch. */
const TEMPLATES: readonly Template[] = [
  { key: 'schedule', label: 'Xem lịch tự động', scheduleOnly: true, fill: () => ({ title: 'Xem lịch tự động', input: 'Lịch tự động đang bật hay tắt? Hôm nay có kênh nào lỗi không? Chỉ xem, không thay đổi gì.' }) },
  { key: 'plan', label: 'Xem giờ đăng hôm nay', scheduleOnly: true, fill: () => ({ title: 'Xem giờ đăng hôm nay', input: 'Lịch hôm nay: giờ chạy của từng kênh. Chỉ xem, không thay đổi gì.' }) },
  { key: 'drafts', label: 'Kiểm tra số nháp', scheduleOnly: true, fill: () => ({ title: 'Kiểm tra số nháp', input: 'Những kênh nào sắp hết nháp? Liệt kê tên kênh và số nháp còn lại.' }) },
  { key: 'list', label: 'Liệt kê kênh', fill: (m) => ({ title: `Liệt kê kênh trên ${m}`, input: `Liệt kê profile trên máy ${m}. Chỉ xem, không mở hay đóng gì.` }) },
  { key: 'open', label: 'Mở Chrome kênh', direct: 'open' },
  { key: 'close', label: 'Đóng Chrome kênh', direct: 'close' },
  { key: 'publish', label: 'Công khai video kênh', publish: true },
  { key: 'auto-on', label: 'Bật đăng tự động', auto: 'on' },
  { key: 'auto-off', label: 'Tắt đăng tự động', auto: 'off' },
]

const box = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand focus:outline-none'

/** Chọn mẫu lệnh theo từng máy để khỏi phải nhớ tên máy. Chỉ hiện với bot có plugin ytb; chọn xong vẫn sửa tay được ở Tiêu đề, Nội dung. */
export function CommandPicker({ agentId, onPick }: { agentId: string; onPick: (title: string, input: string) => void }) {
  const q = useQuery({ queryKey: ['hermes', 'channels', agentId], queryFn: () => listAgentChannels(agentId), retry: false, staleTime: 30_000 })
  const [selected, setSelected] = useState('')
  const [channel, setChannel] = useState('')
  const qc = useQueryClient()
  const act = useMutation({
    gcTime: 0,
    mutationFn: (v: { action: ChannelAction; name: string; machine: string }) => agentChannelAction(agentId, v.action, v.name, v.machine),
    onSettled: () => qc.invalidateQueries({ queryKey: ['hermes', 'channels', agentId] }),
  })
  const [folder, setFolder] = useState('')
  const folderAct = useMutation({
    gcTime: 0,
    // Mở/đóng cả thư mục: lần lượt từng profile trong thư mục.
    mutationFn: async (v: { action: ChannelAction; profiles: string[]; machine: string }) => {
      for (const p of v.profiles) await agentChannelAction(agentId, v.action, p, v.machine)
      return v.profiles.length
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['hermes', 'channels', agentId] }),
  })
  const [count, setCount] = useState('2')
  const [ask, setAsk] = useState(false)
  const job = useQuery({ queryKey: ['hermes', 'publish'], queryFn: getPublishJob, retry: false, refetchInterval: (s) => (s.state.data?.state === 'running' ? 3000 : false) })
  const isFolder = selected.split('/')[0] === PUBLISH_MACHINE
  const folders = useQuery({ queryKey: ['hermes', 'folders'], queryFn: listChromeFolders, retry: false, enabled: isFolder, staleTime: 30_000 })
  const folderMembers = new Map((folders.data?.groups ?? []).map((f) => [f.group, f.ai_allowed]))
  const publishedToday = usePublishedToday()
  const [skipDone, setSkipDone] = useState(true)
  const [linkFailed, setLinkFailed] = useState<string[]>([])
  const pub = useMutation({
    gcTime: 0,
    mutationFn: async (v: { name: string; count: number; groups?: string[]; profiles?: string[] }) => {
      setLinkFailed([])
      if (!v.groups) return publishChannels(agentId, [v.name], v.count)
      // Thư mục: chỉ đăng profile đã tích "AI công khai"; chưa có Link Studio thì tự lấy trước.
      const have = new Set((await listAgentChannels(agentId)).channels.filter((c) => c.hasLink).map((c) => c.name))
      const failed: string[] = []
      // Một thư mục lấy link lỗi (timeout, Chrome treo) không được chặn cả lượt: bỏ qua thư mục đó, đăng tiếp phần còn lại.
      for (const g of v.groups) {
        if (!(folderMembers.get(g) ?? []).some((p) => !have.has(p))) continue
        try {
          const r = await linkFolder(g)
          failed.push(...Object.keys(r.failed))
        } catch { failed.push(...(folderMembers.get(g) ?? []).filter((p) => !have.has(p))) }
      }
      const ok = new Set((await listAgentChannels(agentId)).channels.filter((c) => c.hasLink).map((c) => c.name))
      const names = (v.profiles ?? []).filter((p) => ok.has(p))
      setLinkFailed((v.profiles ?? []).filter((p) => !ok.has(p)))
      if (names.length === 0) throw new Error('Không lấy được Link Studio cho kênh nào trong thư mục')
      return publishChannels(agentId, names, v.count)
    },
    onSuccess: (j) => qc.setQueryData(['hermes', 'publish'], j),
    onSettled: () => setAsk(false),
  })
  // Ghi nhớ kênh đã đăng được video để lần sau chạy tiếp đúng phần còn lại.
  useEffect(() => { if (job.data) markPublished(job.data.items, job.data.id) }, [job.data])
  const autoKind = TEMPLATES.find((t) => t.key === selected.split('/')[1])?.auto
  const autoState = useQuery({ queryKey: ['hermes', 'auto-publish'], queryFn: getAutoPublish, retry: false, enabled: Boolean(autoKind), refetchInterval: autoKind ? 30_000 : false })
  const [askAuto, setAskAuto] = useState(false)
  const autoAct = useMutation({
    gcTime: 0,
    mutationFn: (on: boolean) => {
      const t = new Date(); t.setDate(t.getDate() + 1)   // bật thì chạy từ ngày mai
      const startDate = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
      return setAutoPublish(on, { count: Number(count), startDate })
    },
    onSuccess: (d) => qc.setQueryData(['hermes', 'auto-publish'], d),
    onSettled: () => setAskAuto(false),
  })
  if (!q.data) return null

  const { machines, channels } = q.data
  const [machineKey, templateKey] = selected.split('/')
  const machine = machines.find((m) => m.key === machineKey)
  const template = TEMPLATES.find((t) => t.key === templateKey)
  const options = channels.filter((c) => c.machine === machineKey && !c.imported && (!template?.publish || c.hasLink))
  const names = options.map((c) => c.name)
  const picked = options.find((c) => c.name === channel.trim())
  const folderList = (folders.data?.groups ?? []).filter((f) => f.count > 0)
  const allMode = folder === ALL_FOLDERS
  const folderPicked = allMode ? { group: ALL_FOLDERS, count: folderList.reduce((n, f) => n + f.count, 0), profiles: folderList.flatMap((f) => f.profiles), ai_allowed: folderList.flatMap((f) => f.ai_allowed) } : folderList.find((f) => f.group === folder)
  const allowedAll = folderPicked?.ai_allowed ?? []
  const doneCount = allowedAll.filter((p) => publishedToday[p]).length
  const folderPublish = skipDone ? allowedAll.filter((p) => !publishedToday[p]) : allowedAll
  const publishGroups = allMode ? folderList.filter((f) => f.ai_allowed.length > 0).map((f) => f.group) : folderPicked ? [folderPicked.group] : []

  const choose = (value: string) => {
    const [mk, tk] = value.split('/')
    const m = machines.find((x) => x.key === mk)
    const t = TEMPLATES.find((x) => x.key === tk)
    setSelected(value)
    setChannel('')   // kênh của máy trước không dùng được cho máy này
    setFolder('')
    folderAct.reset()
    act.reset()
    pub.reset()
    autoAct.reset()
    setAsk(false)
    setAskAuto(false)
    if (m && t?.fill) { const f = t.fill(m.label); onPick(f.title, f.input) }
    else onPick('', '')   // mẫu chạy thẳng không dùng Tiêu đề, Nội dung: xoá để khỏi giao nhầm cho AI
  }
  const name = isFolder ? folder : channel.trim()
  const videos = Number(count)
  const validCount = Number.isInteger(videos) && videos >= 1 && videos <= 20
  const publishing = job.data?.state === 'running'

  return (
    <div className="space-y-3 rounded-lg bg-slate-50 p-3">
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Mẫu lệnh</span>
        <select className={box} value={selected} onChange={(e) => choose(e.target.value)}>
          <option value="">Chọn mẫu…</option>
          {machines.map((m) => (
            <optgroup key={m.key} label={`Máy ${m.label}${m.online ? '' : ' (đang tắt)'}`}>
              {TEMPLATES.filter((t) => (!t.scheduleOnly || m.key === SCHEDULE_MACHINE) && ((!t.publish && !t.auto) || m.key === PUBLISH_MACHINE)).map((t) => (
                <option key={t.key} value={`${m.key}/${t.key}`}>{t.label} ({m.label})</option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      {autoKind && machine && (
        <div className="space-y-2">
          <p className="text-sm">Tự động đăng hiện: {autoState.data ? (autoState.data.enabled ? <strong className="text-emerald-800">đang bật</strong> : <strong>đang tắt</strong>) : autoState.isError ? 'chưa đọc được' : '…'}{autoState.data?.enabled && autoState.data.offline ? ' · đang chờ mạng' : ''}</p>
          {autoKind === 'on' && <label className="flex items-center gap-1 text-sm">Số video mỗi kênh mỗi ngày <input type="number" min={1} max={20} value={count} onChange={(e) => { setCount(e.target.value); setAskAuto(false) }} className="w-16 rounded border border-slate-300 px-1 py-0.5" /></label>}
          {autoKind === 'on' && askAuto ? (
            <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-2 text-sm text-amber-950">
              <p>Bật tự động đăng từ ngày mai: <strong>{videos} video</strong> mỗi kênh mỗi ngày, giờ ngẫu nhiên 00:00–23:59, các kênh đã tích “AI công khai”. Video công khai ngay, không thu hồi trọn vẹn được.</p>
              <div className="flex gap-2">
                <button type="button" disabled={autoAct.isPending} onClick={() => autoAct.mutate(true)} className="rounded-lg bg-brand px-3 py-1.5 text-white disabled:opacity-50">{autoAct.isPending ? 'Đang bật…' : 'Xác nhận bật'}</button>
                <button type="button" onClick={() => setAskAuto(false)} className="rounded-lg border border-slate-300 px-3 py-1.5">Huỷ</button>
              </div>
            </div>
          ) : autoKind === 'on' ? (
            <button type="button" disabled={!validCount || autoState.data?.enabled === true} onClick={() => setAskAuto(true)} className="rounded-lg bg-brand px-4 py-2 text-sm text-white hover:bg-brand-dark disabled:opacity-50">Bật đăng tự động</button>
          ) : (
            <button type="button" disabled={autoAct.isPending || autoState.data?.enabled === false} onClick={() => autoAct.mutate(false)} className="rounded-lg bg-brand px-4 py-2 text-sm text-white hover:bg-brand-dark disabled:opacity-50">{autoAct.isPending ? 'Đang tắt…' : 'Tắt đăng tự động ngay'}</button>
          )}
          {autoAct.data && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">Tự động đăng đã {autoAct.data.enabled ? 'bật' : 'tắt'}.</p>}
          {autoAct.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">⚠ {describeError(autoAct.error).message}</p>}
        </div>
      )}
      {(template?.direct || template?.publish) && machine && (
        <div className="space-y-2">
        {isFolder ? (
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Thư mục trên máy {machine.label}</span>
            <select className={box} value={folder} onChange={(e) => { setFolder(e.target.value); setAsk(false); folderAct.reset() }}>
              <option value="">Chọn thư mục…</option>
              {folderList.length > 1 && <option value={ALL_FOLDERS}>★ Tất cả thư mục ({folderList.length})</option>}
              {folderList.map((f) => <option key={f.group} value={f.group}>{f.group} ({f.count} kênh)</option>)}
            </select>
            {folders.isLoading && <span className="mt-1 block text-xs text-slate-600">Đang tải thư mục…</span>}
            {folders.isError && <span role="alert" className="mt-1 block text-xs text-red-800">⚠ {describeError(folders.error).message}</span>}
            {folders.data && folderList.length === 0 && <span className="mt-1 block text-xs text-slate-600">Chưa có thư mục nào có Chrome.</span>}
            {folderPicked && template.publish && <span className="mt-1 block text-xs text-slate-700">{folderPublish.length > 0 ? `Sẽ đăng ${folderPublish.length}/${folderPicked.count} kênh đã tích “AI công khai”.` : allowedAll.length > 0 ? 'Mọi kênh đã tích đều đã đăng hôm nay.' : 'Chưa profile nào được tích “AI công khai” nên không có gì để đăng.'}</span>}
            {folderPicked && template.publish && doneCount > 0 && (
              <span className="mt-1 flex items-center gap-2 text-xs text-slate-700">
                <label className="flex items-center gap-1"><input type="checkbox" checked={skipDone} onChange={(e) => { setSkipDone(e.target.checked); setAsk(false) }} />Bỏ qua {doneCount} kênh đã đăng hôm nay</label>
                <button type="button" onClick={() => clearPublished(allowedAll)} className="underline">Xoá ghi chú</button>
              </span>
            )}
          </label>
        ) : (
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Kênh trên máy {machine.label}</span>
          <input className={box} list="command-channels" value={channel} placeholder="Chọn hoặc gõ tên kênh" onChange={(e) => setChannel(e.target.value)} />
          <datalist id="command-channels">{options.map((c) => <option key={c.name} value={c.name} label={[c.channelName, c.email].filter(Boolean).join(' · ') || undefined} />)}</datalist>
          {picked && (picked.channelName || picked.email) && <span className="mt-1 block text-xs text-slate-700">{[picked.channelName, picked.email].filter(Boolean).join(' · ')}{picked.autoPublish ? ` · đang tự đăng ${picked.videosPerDay ?? '?'}/ngày` : ''}</span>}
          {names.length === 0 && <span className="mt-1 block text-xs text-slate-600">Chưa lấy được danh sách kênh của máy này, có thể máy đang tắt. Bạn vẫn gõ tay được.</span>}
        </label>
        )}
        {template.publish && (
          <div className="space-y-2">
            <label className="flex items-center gap-1 text-sm">Số video <input type="number" min={1} max={20} value={count} onChange={(e) => { setCount(e.target.value); setAsk(false) }} className="w-16 rounded border border-slate-300 px-1 py-0.5" /></label>
            {ask ? (
              <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-2 text-sm text-amber-950">
                <p>Công khai <strong>{videos} video</strong> trên {isFolder ? <>{allMode ? <strong>tất cả thư mục</strong> : <>thư mục <strong>{name}</strong></>} ({folderPublish.length} kênh, app Profile YTB tự chia giờ ngẫu nhiên và đăng lần lượt từng kênh)</> : <>kênh <strong>{name}</strong></>}. Video công khai ngay, không thu hồi trọn vẹn được.</p>
                <div className="flex gap-2">
                  <button type="button" disabled={pub.isPending} onClick={() => pub.mutate(isFolder ? { name, count: videos, groups: publishGroups, profiles: folderPublish } : { name, count: videos })} className="rounded-lg bg-brand px-3 py-1.5 text-white disabled:opacity-50">{pub.isPending ? 'Đang gửi…' : 'Xác nhận công khai'}</button>
                  <button type="button" onClick={() => setAsk(false)} className="rounded-lg border border-slate-300 px-3 py-1.5">Huỷ</button>
                </div>
              </div>
            ) : (
              <button type="button" disabled={!name || !validCount || publishing || (isFolder && folderPublish.length === 0)} onClick={() => setAsk(true)} className="rounded-lg bg-brand px-4 py-2 text-sm text-white hover:bg-brand-dark disabled:opacity-50">{publishing ? 'Đang công khai…' : 'Công khai ngay'}</button>
            )}
            {pub.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">⚠ {describeError(pub.error).message}</p>}
            {linkFailed.length > 0 && <p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Không đăng được vì chưa lấy được Link Studio: {linkFailed.join(', ')}</p>}
            {job.data?.items.map((i) => <p key={i.name} role="status" className="rounded-lg bg-slate-100 px-3 py-2 text-sm">{publishedToday[i.name] ? '✓ Đã đăng · ' : ''}{i.name}: {i.state === 'running' || i.state === 'queued' ? 'đang đăng…' : `${i.state} (đăng ${i.ok}, lỗi ${i.err}${i.remaining === null ? '' : `, còn ${i.remaining} nháp`})`}{i.message ? ` · ${i.message}` : ''}</p>)}
          </div>
        )}
        {template.direct && <button type="button" disabled={!name || act.isPending || folderAct.isPending} onClick={() => isFolder && folderPicked ? folderAct.mutate({ action: template.direct as ChannelAction, profiles: folderPicked.profiles, machine: machine.key }) : act.mutate({ action: template.direct as ChannelAction, name, machine: machine.key })}
          className="rounded-lg bg-brand px-4 py-2 text-sm text-white hover:bg-brand-dark disabled:opacity-50">
          {act.isPending || folderAct.isPending ? 'Đang chạy…' : `${template.label.replace(' kênh', '')} ngay`}
        </button>}
        {folderAct.data !== undefined && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">Đã gửi lệnh cho {folderAct.data} kênh {allMode ? 'của tất cả thư mục' : `trong thư mục ${folder}`}</p>}
        {folderAct.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">⚠ {describeError(folderAct.error).message}</p>}
        {act.data && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{act.data.name}: {act.data.status === 'RUNNING' ? 'đang mở' : act.data.status === 'STOPPED' ? 'đã đóng' : 'đã gửi lệnh, chưa đọc được trạng thái'}</p>}
        {act.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">⚠ {describeError(act.error).message}</p>}
        </div>
      )}
    </div>
  )
}
