import { z } from 'zod'

// Tiến độ pipeline KarmaStoryAI (Biên tập → Kiểm duyệt → Dịch → TTS) theo từng truyện. Hợp đồng: KarmaDto.java của BE.
export const KarmaStageSchema = z.enum(['RUN', 'EDIT', 'REVIEW', 'TRANSLATE', 'TTS'])
export const KarmaStatusSchema = z.enum(['RUNNING', 'PASSED', 'NEEDS_FIX', 'FAILED', 'WAITING', 'DONE'])
export type KarmaStage = z.infer<typeof KarmaStageSchema>
export type KarmaStatus = z.infer<typeof KarmaStatusSchema>

/** Trạng thái hiện tại của một bước; key dạng "review/vi", "translate/de". */
export const KarmaStepSchema = z.object({
  key: z.string(),
  stage: KarmaStageSchema,
  lang: z.string().nullish(),
  status: KarmaStatusSchema,
  round: z.number().nullish(),
  score: z.number().nullish(),
  message: z.string().nullish(),
  error: z.string().nullish(),
  at: z.string(),
})
export type KarmaStep = z.infer<typeof KarmaStepSchema>

export const KarmaProjectSchema = z.object({
  projectId: z.string(),
  title: z.string(),
  overall: KarmaStatusSchema,
  currentStep: z.string().nullish(),
  startedAt: z.string().nullish(),
  updatedAt: z.string().nullish(),
  error: z.string().nullish(),
  steps: z.array(KarmaStepSchema),
})
export type KarmaProject = z.infer<typeof KarmaProjectSchema>

/** Một dòng nhật ký của dự án (GET /karma/projects/{id}/events). */
export const KarmaEventSchema = z.object({
  at: z.string(),
  stage: KarmaStageSchema,
  lang: z.string().nullish(),
  status: KarmaStatusSchema,
  round: z.number().nullish(),
  score: z.number().nullish(),
  message: z.string().nullish(),
  error: z.string().nullish(),
})
export type KarmaEvent = z.infer<typeof KarmaEventSchema>

/** Message realtime trên /topic/agents. Không có `id`: sự kiện này không tham gia đồng bộ khoảng trống (realtime/eventSync.ts). */
export const KarmaProgressMessageSchema = z.object({
  type: z.literal('karma.progress'),
  projectId: z.string(),
  title: z.string().nullish(),
  stage: KarmaStageSchema,
  status: KarmaStatusSchema,
  lang: z.string().nullish(),
  round: z.number().nullish(),
  score: z.number().nullish(),
  message: z.string().nullish(),
  error: z.string().nullish(),
  at: z.string(),
})
export type KarmaProgressMessage = z.infer<typeof KarmaProgressMessageSchema>
