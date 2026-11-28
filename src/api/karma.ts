import { z } from 'zod'
import { KarmaEventSchema, KarmaProjectSchema } from '../types/karma'
import { request } from './http'

// Tiến độ pipeline KarmaStoryAI. Realtime đến qua message `karma.progress` (realtime/dispatch.ts); hai hàm này lấy ảnh chụp lúc mở trang.
export const listKarmaProjects = (signal?: AbortSignal) => request('GET', '/karma/projects', z.array(KarmaProjectSchema), undefined, signal)
export const listKarmaEvents = (projectId: string, signal?: AbortSignal) =>
  request('GET', `/karma/projects/${encodeURIComponent(projectId)}/events`, z.array(KarmaEventSchema), undefined, signal)
