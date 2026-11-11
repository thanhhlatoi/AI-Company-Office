import { ApiError } from '../../api/http'

/** Lỗi 404/405 = BE chưa có endpoint phòng ban; lỗi khác hiện message của BE nếu có. */
export function departmentErrorText(err: unknown, fallback: string) {
  if (err instanceof ApiError) return err.status === 404 || err.status === 405 ? 'Backend chưa hỗ trợ tạo/sửa/xoá phòng ban (xem docs/MISSING_API.md, mục A1b)' : err.serverMessage ?? fallback
  return fallback
}
