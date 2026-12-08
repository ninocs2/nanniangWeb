import { isAuthSuccess, refreshAuth } from '@/api/auth'
import { fetchCurrentUserSpace } from '@/api/users'
import {
  isAccessTokenValid,
  useAuthSession
} from '@/composables/auth/useAuthSession'
import {
  isAuthExpiredError,
  isAuthExpiredPayload
} from '@/utils/authError'

const TOKEN_REFRESH_THRESHOLD_MS = 5 * 60 * 1000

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

    const refreshCurrentSession = async (
      currentSession: NonNullable<typeof session.value>
    ): Promise<boolean> => {
      try {
        const refreshed = await refreshAuth($apiRaw, currentSession.refreshToken)
        if (isAuthExpiredPayload(refreshed)) {
          clearSession()
          return false
        }
        if (!isAuthSuccess(refreshed) || !refreshed.data) {
          throw new Error(
            refreshed.message || refreshed.msg || '登录续期失败'
          )
        }
        setSession(refreshed.data)
        return true
      } catch (error) {
        if (!isAuthExpiredError(error)) throw error
        clearSession()
        return false
      }
    }

    const syncAuthSession = async (forceRefresh = false): Promise<boolean> => {
      if (syncPromise) return syncPromise

      syncPromise = (async () => {
        const currentSession = session.value
        if (!currentSession) return false

        const expiresAt = Date.parse(currentSession.expiresAt)
        const remaining = expiresAt - Date.now()

        if (forceRefresh
          || !isAccessTokenValid(currentSession)
          || (Number.isFinite(expiresAt) && remaining <= TOKEN_REFRESH_THRESHOLD_MS)) {
          return refreshCurrentSession(currentSession)
        }

        try {
          const response = await fetchCurrentUserSpace(
            $apiRaw,
            currentSession.accessToken
          )
          if (isAuthExpiredPayload(response)) {
            return refreshCurrentSession(currentSession)
          }
          if (!isAuthSuccess(response) || !response.data) {
            throw new Error(response.message || response.msg || '用户信息同步失败')
          }

          setSession({
            ...currentSession,
            user: response.data
          })
          return true
        } catch (error) {
          if (isAuthExpiredError(error)) {
            return refreshCurrentSession(currentSession)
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
