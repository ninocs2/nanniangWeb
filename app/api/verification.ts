import type { ApiResponse } from './types'

const VERIFICATION_SUCCESS_CODES = ['0', '200']

/** 证明材料图片的本地校验口径，与后端保持一致。 */
export const PROOF_IMAGE_MAX_BYTES = 8 * 1024 * 1024
export const PROOF_IMAGE_MIME_PATTERN = /^image\/(png|jpeg|webp)$/i

/** 后端配置缺失时的展示兜底，不参与业务判断。 */
const DEFAULT_MAX_IMAGES = 5
const DEFAULT_MAX_LINKS = 5

/** 后端定义的社区（同好）认证状态。前端只做展示，不推断业务状态。 */
export const VERIFICATION_STATUSES = [
  'NOT_SUBMITTED',
  'PENDING',
  'APPROVED',
  'REJECTED',
  'RESUBMISSION_REQUIRED'
] as const

export type VerificationStatus = typeof VERIFICATION_STATUSES[number]

/** 社群类型选项，例如 CROSSDRESSER → 男娘。 */
export interface InterestType {
  code: string
  label: string
}

/** 证明材料类型选项，例如 PROFILE_LINK → 社区个人主页。 */
export interface ProofType {
  code: string
  label: string
  /** 该类型是否可用于图片材料；后端缺省时按可用处理。 */
  appliesToImage?: boolean
  /** 该类型是否可用于链接材料；后端缺省时按可用处理。 */
  appliesToLink?: boolean
}

export interface VerificationConfig {
  enabled: boolean
  consentVersion: string
  interestTypes: InterestType[]
  proofTypes: ProofType[]
  maxImages: number
  maxLinks: number
}

/** 外部链接形式的证明材料，提交人自己填写的公开地址。 */
export interface ProofLink {
  id: number
  url: string
  proofType: string
  proofTypeLabel: string
  createdAt: string | null
}

/**
 * 图片形式的证明材料。后端只返回元数据，
 * 图片本身必须由后端授权后下发短时地址，前端不保存任何图片地址。
 */
export interface ProofImage {
  id: number
  proofType: string
  proofTypeLabel: string
  uploadedAt: string | null
}

export interface VerificationStatusView {
  enabled: boolean
  status: VerificationStatus
  statusLabel: string
  interestTypes: string[]
  interestTypeLabels: string[]
  statement: string
  motivation: string
  links: ProofLink[]
  images: ProofImage[]
  submittedAt: string | null
  reviewedAt: string | null
  reviewerName: string | null
  reviewNote: string | null
  submissionCount: number
  consentVersion: string
  consentedAt: string | null
  showCityIpLocation: boolean
  canSubmit: boolean
  canEdit: boolean
  allowedInterestTypes: InterestType[]
  allowedProofTypes: ProofType[]
  maxImages: number
  maxLinks: number
}

export interface VerificationSubmitRequest {
  interestTypes: string[]
  statement: string
  motivation: string
  consent: boolean
  consentVersion: string
}

export interface ProofLinkRequest {
  url: string
  proofType: string
}

export interface VerificationPrivacyRequest {
  showCityIpLocation: boolean
}

export interface VerificationPrivacyState {
  showCityIpLocation: boolean
}

export type VerificationConfigResponse = ApiResponse<VerificationConfig>
export type VerificationStatusViewResponse = ApiResponse<VerificationStatusView>
export type ProofImageResponse = ApiResponse<ProofImage>
export type ProofLinkResponse = ApiResponse<ProofLink>
export type VerificationPrivacyResponse = ApiResponse<VerificationPrivacyState>

type ApiRecord = Record<string, unknown>

function asRecord(value: unknown): ApiRecord | null {
  return typeof value === 'object' && value !== null ? value as ApiRecord : null
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function asNullableString(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  return text ? text : null
}

function asBoolean(value: unknown): boolean {
  return value === true
}

function asCount(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : fallback
}

function asStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value
    .map(item => asString(item).trim())
    .filter(item => item !== '')
}

/** 代码 + 文案的选项列表，缺字段时返回空数组而不是抛错。 */
function normalizeCodeOptions(value: unknown): Array<{ code: string, label: string }> {
  if (!Array.isArray(value)) return []
  const options: Array<{ code: string, label: string }> = []
  const seen = new Set<string>()
  for (const item of value) {
    const record = asRecord(item)
    const code = asString(record?.code).trim()
    if (!code || seen.has(code)) continue
    seen.add(code)
    const label = asString(record?.label).trim()
    options.push({ code, label: label || code })
  }
  return options
}

export function normalizeInterestTypes(value: unknown): InterestType[] {
  return normalizeCodeOptions(value)
}

export function normalizeProofTypes(value: unknown): ProofType[] {
  const items = Array.isArray(value) ? value : []
  return normalizeCodeOptions(value).map((option, index) => {
    const record = asRecord(items[index])
    const image = record?.appliesToImage
    const link = record?.appliesToLink
    return {
      ...option,
      appliesToImage: typeof image === 'boolean' ? image : true,
      appliesToLink: typeof link === 'boolean' ? link : true
    }
  })
}

export function isVerificationSuccess(response: Pick<ApiResponse<unknown>, 'code'>): boolean {
  return VERIFICATION_SUCCESS_CODES.includes(String(response.code))
}

/** 配置请求失败或后端未提供配置时的安全默认值：按「未开启」处理。 */
export function emptyVerificationConfig(): VerificationConfig {
  return {
    enabled: false,
    consentVersion: '',
    interestTypes: [],
    proofTypes: [],
    maxImages: DEFAULT_MAX_IMAGES,
    maxLinks: DEFAULT_MAX_LINKS
  }
}

export function normalizeVerificationConfig(value: unknown): VerificationConfig {
  const record = asRecord(value)
  return {
    enabled: asBoolean(record?.enabled),
    consentVersion: asString(record?.consentVersion).trim(),
    interestTypes: normalizeInterestTypes(record?.interestTypes),
    proofTypes: normalizeProofTypes(record?.proofTypes),
    maxImages: asCount(record?.maxImages, DEFAULT_MAX_IMAGES),
    maxLinks: asCount(record?.maxLinks, DEFAULT_MAX_LINKS)
  }
}

/** 单条图片证明材料；缺少 id 时视为无效记录直接丢弃。 */
export function normalizeProofImage(value: unknown): ProofImage | null {
  const record = asRecord(value)
  if (!record) return null
  const id = asCount(record.id, 0)
  if (!id) return null
  return {
    id,
    proofType: asString(record.proofType).trim(),
    proofTypeLabel: asString(record.proofTypeLabel).trim(),
    uploadedAt: asNullableString(record.uploadedAt)
  }
}

/** 单条链接证明材料；缺少 id 或 url 时视为无效记录直接丢弃。 */
export function normalizeProofLink(value: unknown): ProofLink | null {
  const record = asRecord(value)
  if (!record) return null
  const id = asCount(record.id, 0)
  const url = asString(record.url).trim()
  if (!id || !url) return null
  return {
    id,
    url,
    proofType: asString(record.proofType).trim(),
    proofTypeLabel: asString(record.proofTypeLabel).trim(),
    createdAt: asNullableString(record.createdAt)
  }
}

export function normalizeProofImages(value: unknown): ProofImage[] {
  if (!Array.isArray(value)) return []
  return value
    .map(item => normalizeProofImage(item))
    .filter((item): item is ProofImage => item !== null)
}

export function normalizeProofLinks(value: unknown): ProofLink[] {
  if (!Array.isArray(value)) return []
  return value
    .map(item => normalizeProofLink(item))
    .filter((item): item is ProofLink => item !== null)
}

/** 状态、文案、证明材料全部以后端字段为准，缺失时降级为安全空值。 */
export function normalizeVerificationStatusView(value: unknown): VerificationStatusView {
  const record = asRecord(value)
  return {
    enabled: asBoolean(record?.enabled),
    status: asString(record?.status).trim().toUpperCase() as VerificationStatus,
    statusLabel: asString(record?.statusLabel).trim(),
    interestTypes: asStringList(record?.interestTypes),
    interestTypeLabels: asStringList(record?.interestTypeLabels),
    statement: asString(record?.statement),
    motivation: asString(record?.motivation),
    links: normalizeProofLinks(record?.links),
    images: normalizeProofImages(record?.images),
    submittedAt: asNullableString(record?.submittedAt),
    reviewedAt: asNullableString(record?.reviewedAt),
    reviewerName: asNullableString(record?.reviewerName),
    reviewNote: asNullableString(record?.reviewNote),
    submissionCount: asCount(record?.submissionCount),
    consentVersion: asString(record?.consentVersion).trim(),
    consentedAt: asNullableString(record?.consentedAt),
    showCityIpLocation: asBoolean(record?.showCityIpLocation),
    canSubmit: asBoolean(record?.canSubmit),
    canEdit: asBoolean(record?.canEdit),
    allowedInterestTypes: normalizeInterestTypes(record?.allowedInterestTypes),
    allowedProofTypes: normalizeProofTypes(record?.allowedProofTypes),
    maxImages: asCount(record?.maxImages, DEFAULT_MAX_IMAGES),
    maxLinks: asCount(record?.maxLinks, DEFAULT_MAX_LINKS)
  }
}

/** 同好认证开关与可选项（免登录）。 */
export function fetchVerificationConfig(
  request: typeof $fetch,
  signal?: AbortSignal
): Promise<VerificationConfigResponse> {
  return request<VerificationConfigResponse>('/api/community-verification/config', {
    signal,
    timeout: 5000,
    retry: 0
  })
}

/** 当前登录用户的同好认证资料、证明材料与状态。 */
export function fetchMyVerification(
  request: typeof $fetch,
  accessToken: string,
  signal?: AbortSignal
): Promise<VerificationStatusViewResponse> {
  return request<VerificationStatusViewResponse>('/api/community-verification/me', {
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    signal,
    timeout: 10000,
    retry: 0
  })
}

/** 上传图片形式的证明材料；后端只返回元数据，不下发图片地址。 */
export function uploadProofImage(
  request: typeof $fetch,
  accessToken: string,
  proofType: string,
  file: File
): Promise<ProofImageResponse> {
  const form = new FormData()
  form.append('file', file)
  return request<ProofImageResponse>('/api/community-verification/me/proofs/images', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    query: { proofType },
    body: form,
    retry: 0,
    timeout: 30000
  })
}

export function deleteProofImage(
  request: typeof $fetch,
  accessToken: string,
  imageId: number
): Promise<ApiResponse<null>> {
  return request<ApiResponse<null>>(
    `/api/community-verification/me/proofs/images/${imageId}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`
      },
      retry: 0,
      timeout: 15000
    }
  )
}

export function addProofLink(
  request: typeof $fetch,
  accessToken: string,
  body: ProofLinkRequest
): Promise<ProofLinkResponse> {
  return request<ProofLinkResponse>('/api/community-verification/me/proofs/links', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    body,
    retry: 0,
    timeout: 15000
  })
}

export function deleteProofLink(
  request: typeof $fetch,
  accessToken: string,
  linkId: number
): Promise<ApiResponse<null>> {
  return request<ApiResponse<null>>(
    `/api/community-verification/me/proofs/links/${linkId}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`
      },
      retry: 0,
      timeout: 15000
    }
  )
}

/** 提交或重新提交同好认证，返回最新的状态视图。 */
export function submitVerification(
  request: typeof $fetch,
  accessToken: string,
  body: VerificationSubmitRequest
): Promise<VerificationStatusViewResponse> {
  return request<VerificationStatusViewResponse>('/api/community-verification/me/submit', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    body,
    retry: 0,
    timeout: 20000
  })
}

/** 保存市级 IP 属地展示开关。 */
export function updateVerificationPrivacy(
  request: typeof $fetch,
  accessToken: string,
  body: VerificationPrivacyRequest
): Promise<VerificationPrivacyResponse> {
  return request<VerificationPrivacyResponse>('/api/community-verification/me/privacy', {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    body,
    retry: 0,
    timeout: 15000
  })
}

/**
 * 同好认证属于可选增强项：请求失败时一律按「未开启」处理，
 * 入口不展示，也不会让页面升级成 502。
 * `lazy` 用于公开页面，避免配置请求阻塞首屏渲染。
 */
export function useVerificationConfig(options: { lazy?: boolean } = {}) {
  const { $api } = useNuxtApp()
  return useAsyncData('community-verification-config', async (): Promise<VerificationConfig> => {
    try {
      const response = await fetchVerificationConfig($api)
      if (!isVerificationSuccess(response) || !response.data) {
        return emptyVerificationConfig()
      }
      return normalizeVerificationConfig(response.data)
    } catch {
      return emptyVerificationConfig()
    }
  }, {
    default: emptyVerificationConfig,
    immediate: true,
    server: true,
    lazy: options.lazy === true
  })
}
