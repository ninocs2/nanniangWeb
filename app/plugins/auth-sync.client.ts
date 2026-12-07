import { isAuthSuccess, refreshAuth } from '@/api/auth'
import { fetchCurrentUserSpace } from '@/api/users'
import {
  isAccessTokenValid,
  useAuthSession
} from '@/composables/auth/useAuthSession'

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
    /* 用不自动续期的客户端：syncAuthSession 自己处理 401。
       否则 $api 会回调 $refreshAuthSession，而它返回的正是这里的 syncPromise，
       形成自等待，续期会永远挂起。 */
    const { $apiRaw } = useNuxtApp()
    const { session, setSession, clearSession } = useAuthSession()
    let syncPromise: Promise<boolean> | null = null

    const syncAuthSession = async (forceRefresh = false): Promise<boolean> => {
      if (syncPromise) return syncPromise

      syncPromise = (async () => {
        const currentSession = session.value
        if (!currentSession) return false

        const expiresAt = Date.parse(currentSession.expiresAt)
        const remaining = expiresAt - Date.now()

        try {
          if (forceRefresh
            || !isAccessTokenValid(currentSession)
            || (Number.isFinite(expiresAt) && remaining <= TOKEN_REFRESH_THRESHOLD_MS)) {
            try {
              const refreshed = await refreshAuth($apiRaw, currentSession.refreshToken)
              if (!isAuthSuccess(refreshed) || !refreshed.data) {
                throw new Error(
                  refreshed.message || refreshed.msg || '登录续期失败'
                )
              }
              setSession(refreshed.data)
              return true
            } catch (error) {
              if (!isUnauthorizedError(error)) throw error
              clearSession()
              return false
            }
          }

          try {
            const response = await fetchCurrentUserSpace(
              $apiRaw,
              currentSession.accessToken
            )
            if (!isAuthSuccess(response) || !response.data) {
              throw new Error(response.message || response.msg || '用户信息同步失败')
            }

            setSession({
              ...currentSession,
              user: response.data
            })
            return true
          } catch (error) {
            if (!isUnauthorizedError(error)) throw error

            try {
              const refreshed = await refreshAuth($apiRaw, currentSession.refreshToken)
              if (!isAuthSuccess(refreshed) || !refreshed.data) {
                throw new Error(
                  refreshed.message || refreshed.msg || '登录续期失败',
                  { cause: error }
                )
              }
              setSession(refreshed.data)
              return true
            } catch (refreshError) {
              if (!isUnauthorizedError(refreshError)) {
                throw new Error('登录续期失败', { cause: refreshError })
              }
              clearSession()
              return false
            }
          }
        } catch (error) {
          if (isUnauthorizedError(error)) {
            clearSession()
            return false
          }
          throw error
        }
      })().finally(() => {
        syncPromise = null
      })

      return syncPromise
    }

    nuxtApp.hook('app:mounted', () => {
      void syncAuthSession().catch(() => undefined)
    })
    nuxtApp.hook('page:finish', () => {
      void syncAuthSession().catch(() => undefined)
    })

    return {
      provide: {
        refreshAuthSession: (force = false) => syncAuthSession(force)
      }
    }
  }
})
