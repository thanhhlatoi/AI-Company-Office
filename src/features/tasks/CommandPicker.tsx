import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { agentChannelAction, getPublishJob, listAgentChannels, publishChannels, type ChannelAction } from '../../api/hermes'
import { describeError } from '../settingsAi/errors'

type Filled = { title: string; input: string }
type Template = {
  key: string
  label: string
  /** Chỉ máy có lịch tự động (lenlich) mới có mẫu này. */
  scheduleOnly?: boolean
  /** Chạy thẳng như /bat, không tạo task cho AI: mở/đóng không có gì để AI suy luận mà lại mất hơn 1 phút. */
  direct?: ChannelAction
  /** Công khai video ngay, chạy thẳng bằng lenlich. Chỉ máy Windows có đường này. */
  publish?: boolean
  fill?: (machine: string) => Filled
}

/** Máy có hệ thống lịch tự động. Windows không có nên không hiện các mẫu lịch. */
const SCHEDULE_MACHINE = 'ubu'
const PUBLISH_MACHINE = 'win'

/** Không có bật/tắt lịch ở đây: việc đó ở tab Lịch. */
const TEMPLATES: readonly Template[] = [
  { key: 'schedule', label: 'Xem lịch tự động', scheduleOnly: true, fill: () => ({ title: 'Xem lịch tự động', input: 'Lịch tự động đang bật hay tắt? Hôm nay có kênh nào lỗi không? Chỉ xem, không thay đổi gì.' }) },
  { key: 'plan', label: 'Xem giờ đăng hôm nay', scheduleOnly: true, fill: () => ({ title: 'Xem giờ đăng hôm nay', input: 'Lịch hôm nay: giờ chạy của từng kênh. Chỉ xem, không thay đổi gì.' }) },
  { key: 'drafts', label: 'Kiểm tra số nháp', scheduleOnly: true, fill: () => ({ title: 'Kiểm tra số nháp', input: 'Những kênh nào sắp hết nháp? Liệt kê tên kênh và số nháp còn lại.' }) },
  { key: 'list', label: 'Liệt kê kênh', fill: (m) => ({ title: `Liệt kê kênh trên ${m}`, input: `Liệt kê profile trên máy ${m}. Chỉ xem, không mở hay đóng gì.` }) },
  { key: 'open', label: 'Mở Chrome kênh', direct: 'open' },
  { key: 'close', label: 'Đóng Chrome kênh', direct: 'close' },
  { key: 'publish', label: 'Công khai video kênh', publish: true },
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
  const [count, setCount] = useState('2')
  const [ask, setAsk] = useState(false)
  const job = useQuery({ queryKey: ['hermes', 'publish'], queryFn: getPublishJob, retry: false, refetchInterval: (s) => (s.state.data?.state === 'running' ? 3000 : false) })
  const pub = useMutation({
    gcTime: 0,
    mutationFn: (v: { name: string; count: number }) => publishChannels(agentId, [v.name], v.count),
    onSuccess: (j) => qc.setQueryData(['hermes', 'publish'], j),
    onSettled: () => setAsk(false),
  })
  if (!q.data) return null

  const { machines, channels } = q.data
  const [machineKey, templateKey] = selected.split('/')
  const machine = machines.find((m) => m.key === machineKey)
  const template = TEMPLATES.find((t) => t.key === templateKey)
  const options = channels.filter((c) => c.machine === machineKey && !c.imported && (!template?.publish || c.hasLink))
  const names = options.map((c) => c.name)
  const picked = options.find((c) => c.name === channel.trim())

  const choose = (value: string) => {
    const [mk, tk] = value.split('/')
    const m = machines.find((x) => x.key === mk)
    const t = TEMPLATES.find((x) => x.key === tk)
    setSelected(value)
    setChannel('')   // kênh của máy trước không dùng được cho máy này
    act.reset()
    pub.reset()
    setAsk(false)
    if (m && t?.fill) { const f = t.fill(m.label); onPick(f.title, f.input) }
    else onPick('', '')   // mẫu chạy thẳng không dùng Tiêu đề, Nội dung: xoá để khỏi giao nhầm cho AI
  }
  const name = channel.trim()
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
              {TEMPLATES.filter((t) => (!t.scheduleOnly || m.key === SCHEDULE_MACHINE) && (!t.publish || m.key === PUBLISH_MACHINE)).map((t) => (
                <option key={t.key} value={`${m.key}/${t.key}`}>{t.label} ({m.label})</option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      {(template?.direct || template?.publish) && machine && (
        <div className="space-y-2">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Kênh trên máy {machine.label}</span>
          <input className={box} list="command-channels" value={channel} placeholder="Chọn hoặc gõ tên kênh" onChange={(e) => setChannel(e.target.value)} />
          <datalist id="command-channels">{options.map((c) => <option key={c.name} value={c.name} label={[c.channelName, c.email].filter(Boolean).join(' · ') || undefined} />)}</datalist>
          {picked && (picked.channelName || picked.email) && <span className="mt-1 block text-xs text-slate-700">{[picked.channelName, picked.email].filter(Boolean).join(' · ')}{picked.autoPublish ? ` · đang tự đăng ${picked.videosPerDay ?? '?'}/ngày` : ''}</span>}
          {names.length === 0 && <span className="mt-1 block text-xs text-slate-600">Chưa lấy được danh sách kênh của máy này, có thể máy đang tắt. Bạn vẫn gõ tay được.</span>}
        </label>
        {template.publish && (
          <div className="space-y-2">
            <label className="flex items-center gap-1 text-sm">Số video <input type="number" min={1} max={20} value={count} onChange={(e) => { setCount(e.target.value); setAsk(false) }} className="w-16 rounded border border-slate-300 px-1 py-0.5" /></label>
            {ask ? (
              <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-2 text-sm text-amber-950">
                <p>Công khai <strong>{videos} video</strong> trên kênh <strong>{name}</strong>. Video công khai ngay, không thu hồi trọn vẹn được.</p>
                <div className="flex gap-2">
                  <button type="button" disabled={pub.isPending} onClick={() => pub.mutate({ name, count: videos })} className="rounded-lg bg-brand px-3 py-1.5 text-white disabled:opacity-50">{pub.isPending ? 'Đang gửi…' : 'Xác nhận công khai'}</button>
                  <button type="button" onClick={() => setAsk(false)} className="rounded-lg border border-slate-300 px-3 py-1.5">Huỷ</button>
                </div>
              </div>
            ) : (
              <button type="button" disabled={!name || !validCount || publishing} onClick={() => setAsk(true)} className="rounded-lg bg-brand px-4 py-2 text-sm text-white hover:bg-brand-dark disabled:opacity-50">{publishing ? 'Đang công khai…' : 'Công khai ngay'}</button>
            )}
            {pub.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">⚠ {describeError(pub.error).message}</p>}
            {job.data?.items.map((i) => <p key={i.name} role="status" className="rounded-lg bg-slate-100 px-3 py-2 text-sm">{i.name}: {i.state === 'running' || i.state === 'queued' ? 'đang đăng…' : `${i.state} (đăng ${i.ok}, lỗi ${i.err}${i.remaining === null ? '' : `, còn ${i.remaining} nháp`})`}{i.message ? ` · ${i.message}` : ''}</p>)}
          </div>
        )}
        {template.direct && <button type="button" disabled={!name || act.isPending} onClick={() => act.mutate({ action: template.direct as ChannelAction, name, machine: machine.key })}
          className="rounded-lg bg-brand px-4 py-2 text-sm text-white hover:bg-brand-dark disabled:opacity-50">
          {act.isPending ? 'Đang chạy…' : `${template.label.replace(' kênh', '')} ngay`}
        </button>}
        {act.data && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{act.data.name}: {act.data.status === 'RUNNING' ? 'đang mở' : act.data.status === 'STOPPED' ? 'đã đóng' : 'đã gửi lệnh, chưa đọc được trạng thái'}</p>}
        {act.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">⚠ {describeError(act.error).message}</p>}
        </div>
      )}
    </div>
  )
}
