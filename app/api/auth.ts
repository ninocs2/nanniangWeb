import type { ApiResponse } from './types'

const AUTH_ENDPOINTS = {
  login: '/api/auth/login',
  register: '/api/auth/register',
  refresh: '/api/auth/refresh',
  me: '/api/auth/me'
} as const

export interface AuthUser {
  id: string
  account: string
  userName: string
  email: string
  status: number
  avatarUrl: string | null
  role: string
  bio: string | null
  birthday: string | null
  gender: string | null
  sexualOrientation: string | null
  createdAt: string
  updatedAt: string
}

export interface LoginRequest {
  account: string
  password: string
  turnstileToken: string
}

export interface RegisterRequest {
  account: string
  userName: string
  password: string
  email: string
  avatarUrl?: string | null
  turnstileToken: string
}

export interface LoginResult {
  accessToken: string
  tokenType: 'Bearer'
  expiresIn: number
  expiresAt: string
  user: AuthUser
}

export type LoginResponse = ApiResponse<LoginResult>
export type RegisterResponse = ApiResponse<AuthUser>
export type RefreshResponse = LoginResponse
export type CurrentUserResponse = ApiResponse<AuthUser>

export function isAuthSuccess(response: Pick<ApiResponse<unknown>, 'code'>) {
  return ['0', '200'].includes(String(response.code))
}

export function login(request: typeof $fetch, body: LoginRequest): Promise<LoginResponse> {
  return request<LoginResponse>(AUTH_ENDPOINTS.login, {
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

export function refreshAuth(request: typeof $fetch, accessToken: string): Promise<RefreshResponse> {
  return request<RefreshResponse>(AUTH_ENDPOINTS.refresh, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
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
