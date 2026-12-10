import type { ApiResponse } from './types'

const AUTH_ENDPOINTS = {
  login: '/api/auth/login',
  loginByCode: '/api/auth/login/code',
  sendLoginCode: '/api/auth/login/code/send',
  forgotPassword: '/api/auth/password/forgot',
  resetPassword: '/api/auth/password/reset',
  register: '/api/auth/register',
  registerAccountAvailability: '/api/auth/register/account-available',
  activate: '/api/auth/activate',
  refresh: '/api/auth/refresh',
  logout: '/api/auth/logout',
  me: '/api/auth/me',
  githubExchange: '/api/auth/oauth/github/exchange',
  googleExchange: '/api/auth/oauth/google/exchange',
  telegramExchange: '/api/auth/oauth/telegram/exchange',
  xExchange: '/api/auth/oauth/x/exchange'
} as const

export interface AuthUser {
  id: string
  account: string
  userName: string
  email: string
  status: number
  avatarUrl: string | null
  defaultUserBannerUrl: string | null
  role: string
  bio: string | null
  birthday: string | null
  sexualOrientation: string | null
  showLikes: boolean
  showFavorites: boolean
  showFollowers: boolean
  showFollowing: boolean
  showLocation: boolean
  showSocialLinks: boolean
  totpEnabled: boolean
  latitude: number | null
  longitude: number | null
  createdAt: string
  updatedAt: string
}

export interface LoginRequest {
  /** 包含 @ 时按邮箱登录，否则按账户登录。 */
  account: string
  password: string
  lot_number: string
  captcha_output: string
  pass_token: string
  gen_time: string
}

export interface LoginCodeLoginRequest {
  email: string
  code: string
}

export interface LoginCodeSendResult {
  expiresIn: number
  resendAfter: number
}

export interface LoginCodeSendRequest {
  email: string
  lot_number: string
  captcha_output: string
  pass_token: string
  gen_time: string
}

export interface RegisterRequest {
  account: string
  /** 旧客户端可继续提交，服务端始终使用 xnn + 邮箱生成用户名。 */
  userName?: string
  password: string
  email: string
  avatarUrl?: string | null
  latitude?: number
  longitude?: number
  ipLocation?: string
  lot_number: string
  captcha_output: string
  pass_token: string
  gen_time: string
}

export interface RegistrationResult {
  email: string
  activationExpiresAt: string
}

export interface RegistrationAccountAvailability {
  available: boolean
}

export interface LoginResult {
  accessToken: string
  refreshToken: string
  tokenType: 'Bearer'
  expiresIn: number
  expiresAt: string
  refreshExpiresIn: number
  refreshExpiresAt: string
  user: AuthUser
  pendingDeletionCancelled?: boolean
}

export interface TotpChallenge {
  totpRequired: true
  totpChallengeToken: string
  totpExpiresIn: number
}

export type AuthLoginResult = LoginResult | TotpChallenge

export interface OAuthRegistrationChallenge {
  registrationToken: string
  provider: 'github' | 'google' | 'telegram' | 'x'
  providerLabel: string
  email: string | null
  suggestedUserName: string
  expiresIn: number
}

export interface OAuthExchangeResult {
  login: AuthLoginResult | null
  registration: OAuthRegistrationChallenge | null
}

export interface OAuthRegistrationRequest {
  registrationToken: string
  account: string
  userName: string
  password: string
  email?: string
  emailCode?: string
  latitude?: number
  longitude?: number
  ipLocation?: string
}

export interface OAuthRegistrationEmailCodeRequest {
  registrationToken: string
  email: string
}

export interface RefreshRequest {
  refreshToken: string
}

export interface GithubExchangeRequest {
  code: string
}

export interface GoogleExchangeRequest {
  code: string
}

export interface XExchangeRequest {
  code: string
}

export interface TelegramExchangeRequest {
  code: string
}

export interface ForgotPasswordRequest {
  email: string
  lot_number: string
  captcha_output: string
  pass_token: string
  gen_time: string
}

export interface ResetPasswordRequest {
  token: string
  password: string
}

export type LoginResponse = ApiResponse<AuthLoginResult>
export type OAuthExchangeResponse = ApiResponse<OAuthExchangeResult>
export type OAuthRegistrationResponse = ApiResponse<LoginResult>
export type LoginCodeSendResponse = ApiResponse<LoginCodeSendResult>
export type RegisterResponse = ApiResponse<RegistrationResult>
export type RefreshResponse = ApiResponse<LoginResult>
export type CurrentUserResponse = ApiResponse<AuthUser>

export function isAuthSuccess(response: Pick<ApiResponse<unknown>, 'code'>) {
  return ['0', '200'].includes(String(response.code))
}

export function isTotpChallenge(
  result: AuthLoginResult | null | undefined
): result is TotpChallenge {
  return Boolean(result && 'totpRequired' in result && result.totpRequired)
}

export function isOAuthRegistrationChallenge(
  result: OAuthExchangeResult | null | undefined
): result is OAuthExchangeResult & { registration: OAuthRegistrationChallenge } {
  return Boolean(result?.registration?.registrationToken)
}

export function login(request: typeof $fetch, body: LoginRequest): Promise<LoginResponse> {
  return request<LoginResponse>(AUTH_ENDPOINTS.login, {
    method: 'POST',
    body,
    retry: 0,
    timeout: 15000
  })
}

export function sendLoginCode(
  request: typeof $fetch,
  email: string,
  captcha: Omit<LoginCodeSendRequest, 'email'>
): Promise<LoginCodeSendResponse> {
  return request<LoginCodeSendResponse>(AUTH_ENDPOINTS.sendLoginCode, {
    method: 'POST',
    body: { email, ...captcha } satisfies LoginCodeSendRequest,
    retry: 0,
    timeout: 15000
  })
}

export function loginByCode(
  request: typeof $fetch,
  body: LoginCodeLoginRequest
): Promise<LoginResponse> {
  return request<LoginResponse>(AUTH_ENDPOINTS.loginByCode, {
    method: 'POST',
    body,
    retry: 0,
    timeout: 15000
  })
}

export function register(request: typeof $fetch, body: RegisterRequest): Promise<RegisterResponse> {
  return request<RegisterResponse>(AUTH_ENDPOINTS.register, {
    method: 'POST',
    body,
    retry: 0,
    timeout: 15000
  })
}

export function checkRegistrationAccountAvailability(
  request: typeof $fetch,
  account: string
): Promise<ApiResponse<RegistrationAccountAvailability>> {
  return request<ApiResponse<RegistrationAccountAvailability>>(
    AUTH_ENDPOINTS.registerAccountAvailability,
    {
      method: 'POST',
      body: { account },
      retry: 0,
      timeout: 8000
    }
  )
}

export function activateAccount(request: typeof $fetch, token: string): Promise<CurrentUserResponse> {
  return request<CurrentUserResponse>(AUTH_ENDPOINTS.activate, {
    method: 'POST',
    body: { token },
    retry: 0,
    timeout: 15000
  })
}

export function refreshAuth(request: typeof $fetch, refreshToken: string): Promise<RefreshResponse> {
  return request<RefreshResponse>(AUTH_ENDPOINTS.refresh, {
    method: 'POST',
    body: { refreshToken } satisfies RefreshRequest,
    retry: 0,
    timeout: 15000
  })
}

export function logout(
  request: typeof $fetch,
  accessToken: string
): Promise<ApiResponse<null>> {
  return request<ApiResponse<null>>(AUTH_ENDPOINTS.logout, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    retry: 0,
    timeout: 10000
  })
}

export function verifyTotpLogin(
  request: typeof $fetch,
  challengeToken: string,
  code: string
): Promise<LoginResponse> {
  return request<LoginResponse>('/api/auth/totp/verify', {
    method: 'POST',
    body: { challengeToken, code },
    retry: 0,
    timeout: 15000
  })
}

export function requestPasswordReset(
  request: typeof $fetch,
  email: string,
  captcha: Omit<ForgotPasswordRequest, 'email'>
): Promise<ApiResponse<{ message: string }>> {
  return request<ApiResponse<{ message: string }>>(AUTH_ENDPOINTS.forgotPassword, {
    method: 'POST',
    body: { email, ...captcha } satisfies ForgotPasswordRequest,
    retry: 0,
    timeout: 15000
  })
}

export function resetPassword(
  request: typeof $fetch,
  body: ResetPasswordRequest
): Promise<ApiResponse<null>> {
  return request<ApiResponse<null>>(AUTH_ENDPOINTS.resetPassword, {
    method: 'POST',
    body,
    retry: 0,
    timeout: 15000
  })
}

export function fetchCurrentUser(request: typeof $fetch, accessToken: string): Promise<CurrentUserResponse> {
  return request<CurrentUserResponse>(AUTH_ENDPOINTS.me, {
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    retry: 0,
    timeout: 15000
  })
}

export function exchangeGithubCode(
  request: typeof $fetch,
  code: string
): Promise<OAuthExchangeResponse> {
  return request<OAuthExchangeResponse>(AUTH_ENDPOINTS.githubExchange, {
    method: 'POST',
    body: { code } satisfies GithubExchangeRequest,
    retry: 0,
    timeout: 15000
  })
}

export function exchangeGoogleCode(
  request: typeof $fetch,
  code: string
): Promise<OAuthExchangeResponse> {
  return request<OAuthExchangeResponse>(AUTH_ENDPOINTS.googleExchange, {
    method: 'POST',
    body: { code } satisfies GoogleExchangeRequest,
    retry: 0,
    timeout: 15000
  })
}

export function exchangeTelegramCode(
  request: typeof $fetch,
  code: string
): Promise<OAuthExchangeResponse> {
  return request<OAuthExchangeResponse>(AUTH_ENDPOINTS.telegramExchange, {
    method: 'POST',
    body: { code } satisfies TelegramExchangeRequest,
    retry: 0,
    timeout: 15000
  })
}

export function exchangeXCode(
  request: typeof $fetch,
  code: string
): Promise<OAuthExchangeResponse> {
  return request<OAuthExchangeResponse>(AUTH_ENDPOINTS.xExchange, {
    method: 'POST',
    body: { code } satisfies XExchangeRequest,
    retry: 0,
    timeout: 15000
  })
}

export function completeOAuthRegistration(
  request: typeof $fetch,
  provider: OAuthRegistrationChallenge['provider'],
  body: OAuthRegistrationRequest
): Promise<OAuthRegistrationResponse> {
  return request<OAuthRegistrationResponse>(
    `/api/auth/oauth/${encodeURIComponent(provider)}/register`,
    {
      method: 'POST',
      body,
      retry: 0,
      timeout: 15000
    }
  )
}

export function sendOAuthRegistrationEmailCode(
  request: typeof $fetch,
  provider: OAuthRegistrationChallenge['provider'],
  body: OAuthRegistrationEmailCodeRequest
): Promise<ApiResponse<LoginCodeSendResult>> {
  return request<ApiResponse<LoginCodeSendResult>>(
    `/api/auth/oauth/${encodeURIComponent(provider)}/register/email-code`,
    {
      method: 'POST',
      body,
      retry: 0,
      timeout: 15000
    }
  )
}
