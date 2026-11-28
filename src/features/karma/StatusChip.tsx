import { Circle, CircleCheck, CirclePause, CircleX, LoaderCircle, TriangleAlert } from 'lucide-react'
import type { KarmaStatus } from '../../types/karma'
import { STATUS_LABEL } from './labels'

const STYLE: Record<KarmaStatus, { cls: string; icon: typeof Circle }> = {
  RUNNING: { cls: 'bg-blue-100 text-blue-900', icon: LoaderCircle },
  PASSED: { cls: 'bg-green-100 text-green-900', icon: CircleCheck },
  DONE: { cls: 'bg-green-100 text-green-900', icon: CircleCheck },
  NEEDS_FIX: { cls: 'bg-amber-100 text-amber-900', icon: TriangleAlert },
  WAITING: { cls: 'bg-amber-100 text-amber-900', icon: CirclePause },
  FAILED: { cls: 'bg-red-100 text-red-900', icon: CircleX },
}

/** Nhãn trạng thái: luôn có chữ + biểu tượng (không chỉ dựa vào màu). `status` rỗng = bước chưa tới. */
export function StatusChip({ status }: { status?: KarmaStatus }) {
  const s = status ? STYLE[status] : { cls: 'bg-slate-100 text-slate-600', icon: Circle }
  const Icon = s.icon
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${s.cls}`}>
      <Icon size={14} aria-hidden className={status === 'RUNNING' ? 'motion-safe:animate-spin' : undefined} />
      {status ? STATUS_LABEL[status] : 'Chưa tới'}
    </span>
  )
}
