import { Client, ReconnectionTimeMode } from '@stomp/stompjs'
import type { QueryClient } from '@tanstack/react-query'
import { API_KEY, STOMP_AGENTS_TOPIC, USE_MOCK, WS_URL } from '../lib/config'
import { useRealtimeStore } from '../store/realtimeStore'
import { dispatch } from './dispatch'
import { catchUp } from './eventSync'

interface SharedConnection {
  refs: number
  stop: () => void
  cleanup: ReturnType<typeof setTimeout> | null
}

let shared: SharedConnection | null = null

/**
 * Dùng chung một kết nối cho mọi effect. Cleanup trễ một tick để vòng setup-cleanup-setup của StrictMode
 * nhận lại kết nối cũ, không tạo socket/subscription thứ hai trong lúc socket đầu đang deactivate.
 */
export function connectRealtime(qc: QueryClient): () => void {
  if (shared) {
    shared.refs++
    if (shared.cleanup) { clearTimeout(shared.cleanup); shared.cleanup = null }
  } else {
    shared = { refs: 1, stop: openRealtime(qc), cleanup: null }
  }
  let released = false
  return () => {
    if (released || !shared) return
    released = true
    shared.refs--
    if (shared.refs > 0 || shared.cleanup) return
    const current = shared
    current.cleanup = setTimeout(() => {
      if (shared !== current || current.refs > 0) return
      current.stop()
      shared = null
    }, 0)
  }
}

/** Mở kết nối realtime (mock hoặc STOMP thật). */
function openRealtime(qc: QueryClient): () => void {
  const { setConnection } = useRealtimeStore.getState()
  const onMessage = (raw: unknown) => dispatch(raw, qc)

  if (USE_MOCK) {
    setConnection('connected')
    let cancelled = false
    let stop: (() => void) | null = null
    void import('../mocks/simulator').then(({ startSimulator }) => {
      if (cancelled) return
      stop = startSimulator(onMessage, () => void catchUp())
    })
    return () => { cancelled = true; stop?.(); setConnection('disconnected') }
  }

  let hasConnected = false
  const client = new Client({
    // WebSocket của trình duyệt không đặt được header nên khoá đi trên URL
    brokerURL: API_KEY ? `${WS_URL}?access_token=${encodeURIComponent(API_KEY)}` : WS_URL,
    // Tự nối lại với khoảng chờ tăng dần 1s, 2s, 4s... tối đa 30s
    reconnectDelay: 1000,
    reconnectTimeMode: ReconnectionTimeMode.EXPONENTIAL,
    maxReconnectDelay: 30000,
    onConnect: () => {
      setConnection('connected')
      client.subscribe(STOMP_AGENTS_TOPIC, (frame) => {
        try {
          onMessage(JSON.parse(frame.body))
        } catch {
          console.error('[Realtime] body không phải JSON:', frame.body)
        }
      })
      // Nối lại sau khi mất kết nối (hoặc lần đầu mà API từng lỗi): có thể đã lỡ event -> tải lại để đồng bộ
      if (hasConnected || qc.getQueryState(['agents'])?.status === 'error') {
        void qc.invalidateQueries({ queryKey: ['agents'] })
        void qc.invalidateQueries({ queryKey: ['devices'] })
        void qc.invalidateQueries({ queryKey: ['network'] })
        void qc.invalidateQueries({ queryKey: ['karma'] })
        void catchUp() // bù sự kiện giao việc đã lỡ trong lúc mất kết nối
      }
      hasConnected = true
    },
    onWebSocketClose: () => setConnection('connecting'),
    onStompError: (f) => console.error('[Realtime] STOMP error:', f.headers['message'], f.body),
  })
  setConnection('connecting')
  client.activate()
  return () => { void client.deactivate(); setConnection('disconnected') }
}
