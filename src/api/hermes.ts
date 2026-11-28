import { request } from './http'
import { AutoPublishSchema, ChromeFolderListSchema, FolderLinkSchema, ChannelActionResultSchema, ChannelCheckSchema, ChannelOverviewSchema, PublishJobSchema, HermesScheduleSchema, ScheduleActionResultSchema, HermesAgentListSchema, HermesAgentSchema, HermesBotSchema, HermesChannelListSchema, HermesSkillDetailSchema, HermesSkillListSchema, HermesStatusSchema, SetSkillsResultSchema, SyncAllResultSchema, UpdateBotResultSchema, UpdateSkillResultSchema } from '../types/hermes'

// Không có mock: cần BE thật (VITE_USE_MOCK=false). Chỗ duy nhất để gắn xác thực sau này (xem api/settingsAi.ts).
export const getHermesStatus = () => request('GET', '/hermes/status', HermesStatusSchema)
export const listHermesAgents = () => request('GET', '/hermes/agents', HermesAgentListSchema)
export const syncAllHermes = () => request('POST', '/hermes/sync-all', SyncAllResultSchema, undefined, undefined, false, { timeoutMs: 180_000 })
export const syncHermesAgent = (agentId: string) => request('POST', `/agents/${encodeURIComponent(agentId)}/hermes/sync`, HermesAgentSchema, undefined, undefined, false, { timeoutMs: 120_000 })
export const restartHermesBot = (agentId: string) => request('POST', `/agents/${encodeURIComponent(agentId)}/hermes/restart`, HermesAgentSchema, undefined, undefined, false, { timeoutMs: 180_000 })

// Skill của bot Hermes theo agent. BE đổi agent -> bot; agent chưa có bot trả 409 "hãy đồng bộ trước".
const skillsPath = (agentId: string) => `/agents/${encodeURIComponent(agentId)}/hermes/skills`
export const listAgentSkills = (agentId: string) => request('GET', skillsPath(agentId), HermesSkillListSchema)
export const getAgentSkill = (agentId: string, skill: string) => request('GET', `${skillsPath(agentId)}/${encodeURIComponent(skill)}`, HermesSkillDetailSchema)
export const setAgentSkillsEnabled = (agentId: string, enabled: Record<string, boolean>) => request('PUT', skillsPath(agentId), SetSkillsResultSchema, { enabled })
export const updateAgentSkill = (agentId: string, skill: string, body: { enabled?: boolean; content?: string }) =>
  request('PUT', `${skillsPath(agentId)}/${encodeURIComponent(skill)}`, UpdateSkillResultSchema, body)

// Cấu hình bot Hermes của agent. Chỉ sửa model/provider/baseUrl/contextLength; SOUL và mô tả theo hồ sơ agent.
export const getAgentBot = (agentId: string) => request('GET', `/agents/${encodeURIComponent(agentId)}/hermes/bot`, HermesBotSchema)
export const updateAgentBot = (agentId: string, body: { model?: string; provider?: string; baseUrl?: string; contextLength?: number }) =>
  request('PUT', `/agents/${encodeURIComponent(agentId)}/hermes/bot`, UpdateBotResultSchema, body)

// Kênh YouTube của bot: đi thẳng qua plugin ytb, không qua AI. Không có đăng video.
export type ChannelAction = 'open' | 'close'
const channelsPath = (agentId: string) => `/agents/${encodeURIComponent(agentId)}/hermes/channels`
export const listAgentChannels = (agentId: string) => request('GET', channelsPath(agentId), HermesChannelListSchema)
export const agentChannelAction = (agentId: string, action: ChannelAction, name: string, machine: string) =>
  request('POST', `${channelsPath(agentId)}/${action}`, ChannelActionResultSchema, { name, machine })

// Lịch tự động: gọi thẳng lenlich, không qua AI. Không có đăng ngay và lệnh hàng loạt.
export type ScheduleAction = 'on' | 'off' | 'pause' | 'resume' | 'set-count' | 'skip-today'
export type ScheduleBody = { channel?: string; days?: number; count?: number }
const schedulePath = (agentId: string) => `/agents/${encodeURIComponent(agentId)}/hermes/schedule`
export const getAgentSchedule = (agentId: string) => request('GET', schedulePath(agentId), HermesScheduleSchema)
export const agentScheduleAction = (agentId: string, action: ScheduleAction, body: ScheduleBody) =>
  request('POST', `${schedulePath(agentId)}/${action}`, ScheduleActionResultSchema, body)

// Công khai video: BE gửi sang app Profile YTB trên máy Windows (app áp ô tích AI công khai, Đổi thumbnail/title,
// chống spam 60 phút), không qua AI. Theo dõi bằng getPublishJob.
export const publishChannels = (agentId: string, names: string[], count: number) =>
  request('POST', `${channelsPath(agentId)}/publish`, PublishJobSchema, { names, count })
export const getPublishJob = () => request('GET', '/hermes/publish', PublishJobSchema)

// Thư mục Chrome trên máy Windows (app Profile YTB): công khai cả thư mục, app tự bỏ qua profile chưa tích "AI công khai".
export const listChromeFolders = () => request('GET', '/hermes/folders', ChromeFolderListSchema)
export const linkFolder = (group: string) => request('POST', '/hermes/folders/link', FolderLinkSchema, { group }, undefined, false, { timeoutMs: 600_000 })

// Tự động đăng máy Windows: bật thì từ ngày startDate, BE tự chọn ngẫu nhiên kênh đã tích "AI công khai" và đăng trong 00:00-23:59.
export const getAutoPublish = () => request('GET', '/hermes/auto-publish', AutoPublishSchema)
export const setAutoPublish = (on: boolean, body: { count: number; startDate: string } = { count: 1, startDate: '' }) =>
  request('POST', `/hermes/auto-publish/${on ? 'on' : 'off'}`, AutoPublishSchema, on ? body : {})

// Trang Kênh: tình trạng mọi Profile riêng. Kiểm tra chỉ đọc số nháp, không đăng.
export const getChannelOverview = () => request('GET', '/hermes/channels/overview', ChannelOverviewSchema)
export const startChannelCheck = () => request('POST', '/hermes/channels/check', ChannelCheckSchema, {})
