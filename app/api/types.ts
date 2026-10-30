export interface ApiResponse<T> {
  code: string | number
  message?: string
  msg?: string
  data: T | null
}
