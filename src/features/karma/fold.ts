import type { KarmaProgressMessage, KarmaProject, KarmaStage, KarmaStep } from '../../types/karma'

/** Khoá bước, phải khớp KarmaProgressService.fold ở BE: "edit/vi", "review/vi", "translate/de", "tts/en". */
export function stepKey(stage: KarmaStage, lang?: string | null): string {
  return stage.toLowerCase() + (stage === 'TRANSLATE' || stage === 'TTS' || lang ? `/${lang}` : '')
}

/** Bước đang chạy gần nhất; không có thì bước vừa được báo. */
function currentStep(steps: KarmaStep[], fallback: string): string {
  const running = steps.filter((s) => s.status === 'RUNNING')
  if (running.length === 0) return fallback
  return running.reduce((a, b) => (b.at >= a.at ? b : a)).key
}

/**
 * Áp MỘT sự kiện realtime vào danh sách dự án (cùng luật với BE.fold): lượt chạy mới (RUN/RUNNING) xoá kết quả bước cũ,
 * bước cùng khoá thì ghi đè tại chỗ. Không sửa đầu vào; dự án mới cập nhật nhất xếp đầu.
 */
export function applyProgress(list: readonly KarmaProject[], e: KarmaProgressMessage): KarmaProject[] {
  const found = list.find((p) => p.projectId === e.projectId)
  let p: KarmaProject = found ?? { projectId: e.projectId, title: e.projectId, overall: 'RUNNING', steps: [], startedAt: e.at }
  if (e.title) p = { ...p, title: e.title }
  p = { ...p, updatedAt: e.at }
  if (e.stage === 'RUN') {
    if (e.status === 'RUNNING') p = { ...p, steps: [], startedAt: e.at, error: null, currentStep: null }
    p = { ...p, overall: e.status, error: e.status === 'FAILED' ? (e.error ?? null) : p.error }
  } else {
    const step: KarmaStep = { key: stepKey(e.stage, e.lang), stage: e.stage, lang: e.lang, status: e.status, round: e.round, score: e.score, message: e.message, error: e.error, at: e.at }
    const i = p.steps.findIndex((s) => s.key === step.key)
    const steps = i < 0 ? [...p.steps, step] : p.steps.map((s, j) => (j === i ? step : s))
    p = { ...p, steps, currentStep: currentStep(steps, step.key) }
  }
  const rest = list.filter((x) => x.projectId !== e.projectId)
  return [p, ...rest].sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))
}
