import { ErrorBanner } from '../components/ErrorBanner'
import { KarmaCard } from '../features/karma/KarmaCard'
import { useKarmaProjects } from '../features/karma/hooks'

/** /karma — tiến độ từng truyện qua pipeline Biên tập → Kiểm duyệt → Dịch thuật → TTS (cập nhật realtime qua `karma.progress`). */
export default function KarmaPage() {
  const q = useKarmaProjects()
  const list = q.data ?? []
  return (
    <div className="mx-auto h-full max-w-6xl space-y-4 overflow-y-auto p-4 pb-24 sm:p-6 sm:pb-24">
      <header>
        <h1 className="text-2xl font-bold">Truyện</h1>
        <p className="text-sm text-slate-600">Mỗi truyện đang ở bước nào, điểm từng bước và lỗi (nếu có). Tự cập nhật, không cần tải lại.</p>
      </header>
      {q.isError && <ErrorBanner message="Không tải được tiến độ truyện." onRetry={() => void q.refetch()} />}
      {q.isLoading && <div className="space-y-4" aria-busy="true">{[0, 1].map((i) => <div key={i} className="h-64 animate-pulse rounded-card bg-slate-200" />)}</div>}
      {!q.isLoading && !q.isError && list.length === 0 && (
        <p className="rounded-card border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
          Chưa có truyện nào báo tiến độ. Chạy <code className="rounded bg-slate-100 px-1">python3 -m karma run &lt;mã&gt;</code> trên máy KarmaStoryAI (đã đặt KARMA_PROGRESS_URL) để thấy ở đây.
        </p>
      )}
      <ul className="space-y-4">{list.map((p) => <KarmaCard key={p.projectId} p={p} />)}</ul>
    </div>
  )
}
