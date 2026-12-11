type ApiRecord = Record<string, unknown>

/**
 * 新接口的拦截码是 COMMUNITY_VERIFICATION_REQUIRED，
 * 旧后端仍可能返回 KYC_REQUIRED，两个都按「需要同好认证」处理。
 */
const VERIFICATION_REQUIRED_CODES = ['COMMUNITY_VERIFICATION_REQUIRED', 'KYC_REQUIRED']

const FALLBACK_MESSAGE = '该功能需要完成同好认证后才能使用，请先提交社区参与证明。'

/** 后端在 403 响应体里给出的附加信息。 */
export interface VerificationRequiredDetail {
  /** 触发拦截的功能标识，例如 PRIVATE_MESSAGE。 */
  feature: string | null
  /** 触发拦截时后端看到的同好认证状态。 */
  verificationStatus: string | null
  /** 后端是否处于开启同好认证的状态。 */
  verificationEnabled: boolean
}

function asRecord(value: unknown): ApiRecord | null {
  return typeof value === 'object' && value !== null ? value as ApiRecord : null
}

function isVerificationRequiredBody(value: unknown): boolean {
  const record = asRecord(value)
  if (!record) return false
  return VERIFICATION_REQUIRED_CODES.includes(String(record.code ?? '').trim().toUpperCase())
}

/**
 * ofetch 抛出的 FetchError 把响应体放在 error.data，
 * 少数场景（例如包装过的错误）只保留 error.response._data，两种都要能读到。
 */
function verificationRequiredBody(error: unknown): ApiRecord | null {
  const record = asRecord(error)
  if (!record) return null
  const candidates = [
    record,
    asRecord(record.data),
    asRecord(asRecord(record.response)?._data)
  ]
  return candidates.find(candidate => isVerificationRequiredBody(candidate)) ?? null
}

/** 只有后端明确返回同好认证拦截码时才成立。 */
export function isVerificationRequiredError(error: unknown): boolean {
  return verificationRequiredBody(error) !== null
}

/** 后端 message 可直接展示，缺失时用调用方传入的已翻译兜底文案。 */
export function verificationRequiredMessage(error: unknown, fallback: string = FALLBACK_MESSAGE): string {
  const body = verificationRequiredBody(error)
  const message = typeof body?.message === 'string' ? body.message.trim() : ''
  return message || fallback
}

export function verificationRequiredDetail(error: unknown): VerificationRequiredDetail | null {
  const body = verificationRequiredBody(error)
  if (!body) return null
  const data = asRecord(body.data)
  // 新字段优先，旧后端只下发 kycStatus / kycEnabled 时仍能读到。
  const status = data?.verificationStatus ?? data?.kycStatus
  const enabled = data?.verificationEnabled ?? data?.kycEnabled
  return {
    feature: typeof data?.feature === 'string' ? data.feature : null,
    verificationStatus: typeof status === 'string' ? status : null,
    verificationEnabled: enabled === true
  }
}
