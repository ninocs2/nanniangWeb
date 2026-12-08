type ApiRecord = Record<string, unknown>

const AUTH_EXPIRED_MESSAGE = /登录(?:状态)?已失效|未登录或登录已失效|认证失败|请重新登录/

function asRecord(value: unknown): ApiRecord | null {
  return typeof value === 'object' && value !== null ? value as ApiRecord : null
}

function isExpiredRecord(record: ApiRecord | null): boolean {
  if (!record) return false
  const code = String(record.code ?? '').trim()
  const message = String(record.message ?? record.msg ?? '').trim()
  if (code === '401') return true
  return code === '-1' && AUTH_EXPIRED_MESSAGE.test(message)
}

/**
 * 只有后端明确返回认证失效时才成立。
 * code = -1 还必须同时匹配登录失效文案，避免把普通业务失败误判成退出登录。
 */
export function isAuthExpiredPayload(value: unknown): boolean {
  const record = asRecord(value)
  if (!record) return false
  if ('code' in record) return isExpiredRecord(record)
  const response = asRecord(record.response)
  return isExpiredRecord(asRecord(record.data))
    || isExpiredRecord(asRecord(response?._data))
}

export function isAuthExpiredError(error: unknown): boolean {
  return isAuthExpiredPayload(error)
}
