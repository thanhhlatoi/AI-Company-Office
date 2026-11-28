import type { KarmaEvent, KarmaProject } from '../types/karma'

const at = (m: number) => new Date(Date.now() - m * 60_000).toISOString()

// Dữ liệu mẫu cho chế độ mock: một truyện đang dịch, một truyện dừng vì lỗi.
const PROJECTS: KarmaProject[] = [
  {
    projectId: '015', title: 'MA ĐI TRÊN MÁI NHÀ ｜ Những Lần Gặp Ma Khi Đi Làm Ở Nhật', overall: 'RUNNING', currentStep: 'translate/de', startedAt: at(40), updatedAt: at(1), steps: [
      { key: 'edit/vi', stage: 'EDIT', lang: 'vi', status: 'PASSED', round: 3, message: 'vi.round3.md', at: at(30) },
      { key: 'review/vi', stage: 'REVIEW', lang: 'vi', status: 'PASSED', round: 2, score: 7.25, message: 'Chấp nhận vòng 2 (7.25 < 8.0) theo quyết định người dùng', at: at(20) },
      { key: 'translate/de', stage: 'TRANSLATE', lang: 'de', status: 'RUNNING', message: 'Dịch từng chương và review', at: at(1) },
    ],
  },
  {
    projectId: '016', title: 'MỤ HỔ THÀNH TINH', overall: 'FAILED', error: 'Không tìm thấy lệnh claude.', currentStep: 'review/vi', startedAt: at(300), updatedAt: at(290), steps: [
      { key: 'edit/vi', stage: 'EDIT', lang: 'vi', status: 'PASSED', round: 1, at: at(295) },
      { key: 'review/vi', stage: 'REVIEW', lang: 'vi', status: 'FAILED', round: 1, error: 'Không tìm thấy lệnh claude.', at: at(290) },
    ],
  },
]

const EVENTS: KarmaEvent[] = [
  { at: at(40), stage: 'RUN', status: 'RUNNING', message: 'Bắt đầu chạy' },
  { at: at(30), stage: 'EDIT', lang: 'vi', status: 'PASSED', round: 3 },
  { at: at(20), stage: 'REVIEW', lang: 'vi', status: 'PASSED', round: 2, score: 7.25 },
  { at: at(1), stage: 'TRANSLATE', lang: 'de', status: 'RUNNING', message: 'Dịch từng chương và review' },
]

/** Endpoint đọc tiến độ Karma trong chế độ mock; không phải đường karma ghi thì trả undefined. */
export function karmaRequest(method: string, path: string): unknown {
  if (method !== 'GET') return undefined
  if (path === '/karma/projects') return PROJECTS
  if (/^\/karma\/projects\/[^/]+\/events$/.test(path)) return EVENTS
  return undefined
}
