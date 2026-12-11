import {
  checkRegistrationAccountAvailability,
  isAuthSuccess
} from '@/api/auth'

export type RegistrationAccountStatus = 'idle' | 'checking' | 'available' | 'taken' | 'error'

/**
 * 注册时的登录账户可用性检查。
 *
 * 状态提示文案走 i18n（`auth.validation.*`），因此本组合式函数必须在
 * 组件 setup 上下文中调用（与 Nuxt 其它组合式函数一致）。
 */
export function useRegistrationAccountAvailability() {
  const { $api } = useNuxtApp()
  const { t } = useI18n()
  const status = ref<RegistrationAccountStatus>('idle')
  const checkedAccount = ref('')
  let requestVersion = 0
  let pendingRequest: {
    account: string
    version: number
    promise: Promise<boolean | null>
  } | null = null

  const statusMessage = computed(() => {
    if (status.value === 'taken') return t('auth.validation.accountTaken')
    if (status.value === 'error') {
      return t('auth.validation.accountCheckFailed')
    }
    return ''
  })

  const reset = () => {
    requestVersion += 1
    status.value = 'idle'
    checkedAccount.value = ''
    pendingRequest = null
  }

  const check = (value: string) => {
    const account = value.trim().toLowerCase()
    if (!/^[a-z0-9_-]{4,32}$/.test(account)) {
      reset()
      return Promise.resolve(null)
    }
    if (checkedAccount.value === account
      && (status.value === 'available' || status.value === 'taken')) {
      return Promise.resolve(status.value === 'available')
    }
    if (pendingRequest?.account === account) return pendingRequest.promise

    const version = ++requestVersion
    checkedAccount.value = ''
    status.value = 'checking'
    const promise = checkRegistrationAccountAvailability($api, account)
      .then((response) => {
        if (version !== requestVersion) return null
        if (!isAuthSuccess(response) || !response.data) {
          status.value = 'error'
          return null
        }
        checkedAccount.value = account
        status.value = response.data.available ? 'available' : 'taken'
        return response.data.available
      })
      .catch(() => {
        if (version === requestVersion) status.value = 'error'
        return null
      })
      .finally(() => {
        if (pendingRequest?.account === account
          && pendingRequest.version === version) {
          pendingRequest = null
        }
      })
    pendingRequest = { account, version, promise }
    return promise
  }

  return {
    status: readonly(status),
    statusMessage,
    check,
    reset
  }
}
