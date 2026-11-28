import { useToastStore } from '../../store/toastStore'
import type { KarmaProgressMessage } from '../../types/karma'

/** Toast CHỈ khi cả lượt chạy kết thúc hoặc dừng (không báo từng bước, tránh ngập). Cùng truyện + cùng trạng thái thì gộp "x2". */
export function notifyKarma(m: KarmaProgressMessage) {
  if (m.stage !== 'RUN') return
  const title = m.title ?? `Truyện ${m.projectId}`
  const key = `karma|${m.projectId}|${m.status}`
  if (m.status === 'DONE') useToastStore.getState().push({ level: 'SUCCESS', title: `${title}: hoàn tất`, body: m.message ?? undefined, key })
  else if (m.status === 'FAILED') useToastStore.getState().push({ level: 'CRITICAL', title: `${title}: bị lỗi`, body: m.error ?? m.message ?? undefined, key })
  else if (m.status === 'WAITING') useToastStore.getState().push({ level: 'WARNING', title: `${title}: cần bạn xử lý`, body: m.message ?? undefined, key })
}
