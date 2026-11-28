import { useQuery } from '@tanstack/react-query'
import { listKarmaEvents, listKarmaProjects } from '../../api/karma'

/** Ảnh chụp tiến độ; sau đó dispatch.ts cập nhật thẳng vào cache này mỗi khi có `karma.progress`. */
export const useKarmaProjects = () => useQuery({ queryKey: ['karma'], queryFn: ({ signal }) => listKarmaProjects(signal) })
export const useKarmaEvents = (projectId: string, enabled: boolean) =>
  useQuery({ queryKey: ['karma-events', projectId], queryFn: ({ signal }) => listKarmaEvents(projectId, signal), enabled })
