import type { KarmaStage, KarmaStatus, KarmaStep } from '../../types/karma'

export const LANG_NAME: Record<string, string> = { vi: 'tiếng Việt', de: 'tiếng Đức', en: 'tiếng Anh', es: 'tiếng Tây Ban Nha' }
export const TARGET_LANGS = ['de', 'en', 'es'] as const

export const STAGE_NAME: Record<KarmaStage, string> = { RUN: 'Cả lượt chạy', EDIT: 'Biên tập', REVIEW: 'Kiểm duyệt', TRANSLATE: 'Dịch thuật', TTS: 'Chuẩn bị TTS' }

export const STATUS_LABEL: Record<KarmaStatus, string> = {
  RUNNING: 'Đang chạy', PASSED: 'Đạt', NEEDS_FIX: 'Chưa đạt, đang sửa', FAILED: 'Lỗi', WAITING: 'Chờ bạn', DONE: 'Hoàn tất',
}

/** Tên bước cho người đọc: "Dịch thuật · tiếng Đức". */
export function stepName(step: Pick<KarmaStep, 'stage' | 'lang'>): string {
  return STAGE_NAME[step.stage] + (step.lang ? ` · ${LANG_NAME[step.lang] ?? step.lang}` : '')
}

/** Một dòng mô tả kết quả bước: "vòng 2 · 7.25 điểm". */
export function stepDetail(s: Pick<KarmaStep, 'round' | 'score'>): string {
  return [s.round != null ? `vòng ${s.round}` : '', s.score != null ? `${s.score.toFixed(2)} điểm` : ''].filter(Boolean).join(' · ')
}

/** Bước lỗi hoặc dừng chờ người, để hiện hộp báo "dừng ở đâu, vì sao". */
export function problems(steps: readonly KarmaStep[]): KarmaStep[] {
  return steps.filter((s) => s.status === 'FAILED' || s.status === 'WAITING')
}
