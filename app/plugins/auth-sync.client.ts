import { isAuthSuccess, refreshAuth } from '@/api/auth'
import { fetchCurrentUserSpace } from '@/api/users'
import {
  isAccessTokenValid,
  useAuthSession
} from '@/composables/useAuthSession'

const TOKEN_REFRESH_THRESHOLD_MS = 5 * 60 * 1000

const isUnauthorizedError = (error: unknown) => {
  if (typeof error !== 'object' || error === null || !('response' in error)) {
    return false
  }
  const response = (error as { response?: { status?: number } }).response
  return response?.status === 401
}

export default defineNuxtPlugin({
  name: 'auth-sync',
  dependsOn: ['alert'],
  setup(nuxtApp) {
    const { session, setSession, clearSession } = useAuthSession()
    let syncPromise: Promise<void> | null = null

    const syncAuthSession = async () => {
      if (syncPromise) return syncPromise

      syncPromise = (async () => {
        const currentSession = session.value
        if (!currentSession) return

        const expiresAt = Date.parse(currentSession.expiresAt)
        const remaining = expiresAt - Date.now()

        try {
          if (!isAccessTokenValid(currentSession)
            || (Number.isFinite(expiresAt) && remaining <= TOKEN_REFRESH_THRESHOLD_MS)) {
            const refreshed = await refreshAuth(nuxtApp.$api, currentSession.refreshToken)
            if (isAuthSuccess(refreshed) && refreshed.data) {
              setSession(refreshed.data)
            } else {
              throw new Error(refreshed.message || refreshed.msg || '登录续期失败')
            }
            return
          }

          try {
            const response = await fetchCurrentUserSpace(
              nuxtApp.$api,
              currentSession.accessToken
            )
            if (!isAuthSuccess(response) || !response.data) {
              throw new Error(response.message || response.msg || '用户信息同步失败')
            }

            setSession({
              ...currentSession,
              user: response.data
            })
          } catch (error) {
            if (!isUnauthorizedError(error)) throw error

            const refreshed = await refreshAuth(nuxtApp.$api, currentSession.refreshToken)
            if (!isAuthSuccess(refreshed) || !refreshed.data) {
              throw new Error(refreshed.message || refreshed.msg || '登录续期失败', { cause: error })
            }
            setSession(refreshed.data)
          }
        } catch (error) {
          if (isUnauthorizedError(error)) clearSession()
        }
      })().finally(() => {
        syncPromise = null
      })

      return syncPromise
    }

    nuxtApp.hook('app:mounted', () => {
      void syncAuthSession()
    })
    nuxtApp.hook('page:finish', () => {
      void syncAuthSession()
    })
  }
})
