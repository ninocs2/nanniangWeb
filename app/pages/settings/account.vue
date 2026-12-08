<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import {
  CalendarDays,
  KeyRound,
  Mail,
  ShieldCheck,
  Trash2
} from 'lucide-vue-next'
import {
  beginOAuthBinding,
  changeCurrentUserEmail,
  changeCurrentUserPassword,
  fetchOAuthBindings,
  requestAccountDeletion,
  sendEmailChangeCode,
  sendAccountDeletionCode,
  unbindOAuthAccount,
  type OAuthBinding
} from '@/api/users'
import { isAuthSuccess } from '@/api/auth'
import { alertService } from '@/utils/alertService'
import ConfirmDialog from '@/components/window/ConfirmDialog.vue'
import SettingsNav from '@/components/settings/SettingsNav.vue'
import TotpAuthenticator from '@/components/settings/TotpAuthenticator.vue'
import {
  consumeOAuthNonce,
  onOAuthBrowserFinished,
  resolveOAuthTargetUrl,
  startOAuthBindingFlow
} from '@/utils/oauth'

definePageMeta({
  title: '账户-账户信息'
})

const route = useRoute()
const router = useRouter()
const { $api } = useNuxtApp()
const { session, isLoggedIn, accessToken, setSession, clearSession } = useAuthSession()
const userInfo = computed(() => session.value?.user ?? null)

const bindings = ref<OAuthBinding[]>([])
const bindingsLoading = ref(true)
const bindingsLoadFailed = ref(false)
const oauthProviders = [
  { provider: 'github', label: 'GitHub' },
  { provider: 'google', label: 'Google' },
  { provider: 'telegram', label: 'Telegram' },
  { provider: 'x', label: 'X' }
] as const
const bindingLoading = reactive<Record<string, boolean>>({
  github: false,
  google: false,
  telegram: false,
  x: false
})
const pendingUnbind = ref<OAuthBinding | null>(null)
const showUnbindConfirm = ref(false)
const showEmailForm = ref(false)
const showPasswordForm = ref(false)
const emailSaving = ref(false)
const emailCodeLoading = ref(false)
const emailCountdown = ref(0)
const passwordSaving = ref(false)
const showDeletionForm = ref(false)
const deletionCodeLoading = ref(false)
const deletionSaving = ref(false)
const deletionCountdown = ref(0)
const deletionAcknowledged = ref(false)
let emailTimer: number | undefined
let deletionTimer: number | undefined
let removeOAuthBrowserListener: (() => void) | null = null

const emailForm = reactive({
  email: '',
  currentPassword: '',
  code: ''
})

const passwordForm = reactive({
  currentPassword: '',
  newPassword: '',
  confirmPassword: ''
})

const deletionForm = reactive({
  password: '',
  code: ''
})

const accountStatus = computed(() => {
  if (userInfo.value?.status === 1) return '正常'
  if (userInfo.value?.status === 0) return '未激活'
  if (userInfo.value?.status === 2) return '注销冷静期'
  if (userInfo.value?.status === 3) return '已注销'
  return '已停用'
})

const createdAt = computed(() => {
  const value = userInfo.value?.createdAt
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('zh-CN')
})

const redirectToLogin = () => {
  void router.replace({
    path: '/taffy',
    query: { login: '1', return_to: route.fullPath }
  })
}

const queryText = (value: unknown) => {
  const current = Array.isArray(value) ? value[0] : value
  return typeof current === 'string' ? current : ''
}

const clearBindingQuery = () => {
  if (route.query.binding === undefined
    && route.query.binding_error === undefined
    && route.query.app_nonce === undefined) return
  const query = { ...route.query }
  delete query.binding
  delete query.binding_error
  delete query.app_nonce
  delete query.oauth_checked
  void router.replace({ query })
}

const loadBindings = async () => {
  if (!accessToken.value) return
  bindingsLoading.value = true
  bindingsLoadFailed.value = false
  try {
    const response = await fetchOAuthBindings($api, accessToken.value)
    if (!isAuthSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || '绑定状态加载失败')
    }
    bindings.value = response.data
  } catch {
    bindingsLoadFailed.value = true
    // 全局 $api 已展示错误。
  } finally {
    bindingsLoading.value = false
  }
}

const oauthProviderLabel = (provider: string) => {
  if (provider === 'github') return 'GitHub'
  if (provider === 'google') return 'Google'
  if (provider === 'telegram') return 'Telegram'
  if (provider === 'x') return 'X'
  return provider
}

const oauthProviderIcon = (provider: string) => {
  if (provider === 'github') return 'i-simple-icons-github'
  if (provider === 'google') return 'i-simple-icons-google'
  if (provider === 'telegram') return 'i-simple-icons-telegram'
  if (provider === 'x') return 'i-simple-icons-x'
  return 'i-lucide-link'
}

const displayBindings = computed<OAuthBinding[]>(() => {
  const current = new Map(bindings.value.map(binding => [binding.provider, binding]))
  return oauthProviders.map(({ provider, label }) => (
    current.get(provider) ?? {
      provider,
      label,
      connected: false,
      email: null,
      updatedAt: null
    }
  ))
})

const bindingStatusText = (binding: OAuthBinding) => {
  if (bindingsLoading.value) return '正在读取绑定状态…'
  if (bindingsLoadFailed.value) return '绑定状态读取失败'
  if (!binding.connected) return '未绑定'
  return binding.provider === 'telegram'
    ? '已绑定 Telegram'
    : binding.email || '已绑定'
}

const bindingActionText = (binding: OAuthBinding) => {
  if (bindingsLoading.value) return '读取中…'
  if (bindingsLoadFailed.value) return '重试'
  return binding.connected ? '解除绑定' : '立即绑定'
}

const bindingActionDisabled = (binding: OAuthBinding) => (
  bindingsLoading.value || bindingLoading[binding.provider]
)

const handleBindingAction = async (binding: OAuthBinding) => {
  if (bindingsLoading.value) return
  if (bindingsLoadFailed.value) {
    await loadBindings()
    return
  }
  await handleBinding(binding)
}

const handleBindingResult = () => {
  const provider = queryText(route.query.binding)
  const error = queryText(route.query.binding_error)
  if (!provider && !error) return
  if (!consumeOAuthNonce(queryText(route.query.app_nonce))) {
    alertService.error('第三方账号绑定请求已失效，请重新发起绑定')
    clearBindingQuery()
    return
  }
  if (provider && !['github', 'google', 'telegram', 'x'].includes(provider)) {
    alertService.error('第三方账号绑定响应无效，请重新发起绑定')
    clearBindingQuery()
    return
  }
  if (provider) alertService.success(`${oauthProviderLabel(provider)} 绑定成功`)
  if (error) alertService.error(error)
  clearBindingQuery()
}

const handleBinding = async (binding: OAuthBinding) => {
  if (binding.connected) {
    pendingUnbind.value = binding
    showUnbindConfirm.value = true
    return
  }
  bindingLoading[binding.provider] = true
  try {
    const response = await beginOAuthBinding($api, accessToken.value, binding.provider)
    if (!isAuthSuccess(response) || !response.data?.authorizeUrl) {
      throw new Error(response.message || response.msg || '无法发起绑定')
    }
    const authorizeUrl = resolveOAuthTargetUrl(response.data.authorizeUrl)
    if (!/^https:\/\//i.test(authorizeUrl)) {
      throw new Error('第三方绑定地址无效')
    }
    await startOAuthBindingFlow(binding.provider, authorizeUrl)
  } catch {
    bindingLoading[binding.provider] = false
    alertService.error('无法发起第三方账号绑定，请稍后重试')
  }
}

const confirmUnbind = async () => {
  const binding = pendingUnbind.value
  if (!binding) return
  bindingLoading[binding.provider] = true
  try {
    const response = await unbindOAuthAccount($api, accessToken.value, binding.provider)
    if (!isAuthSuccess(response)) {
      throw new Error(response.message || response.msg || '解除绑定失败')
    }
    alertService.success(`${binding.label} 已解除绑定`)
    await loadBindings()
  } catch {
    // 全局 $api 已展示错误。
  } finally {
    bindingLoading[binding.provider] = false
    pendingUnbind.value = null
  }
}

const startEmailCountdown = (seconds: number) => {
  if (emailTimer !== undefined) window.clearInterval(emailTimer)
  emailCountdown.value = Math.max(0, seconds)
  if (emailCountdown.value === 0) return
  emailTimer = window.setInterval(() => {
    emailCountdown.value = Math.max(0, emailCountdown.value - 1)
    if (emailCountdown.value === 0 && emailTimer !== undefined) {
      window.clearInterval(emailTimer)
      emailTimer = undefined
    }
  }, 1000)
}

const startDeletionCountdown = (seconds: number) => {
  if (deletionTimer !== undefined) window.clearInterval(deletionTimer)
  deletionCountdown.value = Math.max(0, seconds)
  if (deletionCountdown.value === 0) return
  deletionTimer = window.setInterval(() => {
    deletionCountdown.value = Math.max(0, deletionCountdown.value - 1)
    if (deletionCountdown.value === 0 && deletionTimer !== undefined) {
      window.clearInterval(deletionTimer)
      deletionTimer = undefined
    }
  }, 1000)
}

const handleSendEmailCode = async () => {
  const email = emailForm.email.trim()
  if (emailCodeLoading.value || emailCountdown.value > 0) return
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    alertService.warning('请输入正确的新邮箱')
    return
  }
  if (!emailForm.currentPassword) {
    alertService.warning('请输入当前密码')
    return
  }
  emailCodeLoading.value = true
  try {
    const response = await sendEmailChangeCode($api, accessToken.value, {
      email,
      currentPassword: emailForm.currentPassword
    })
    if (!isAuthSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || '验证码发送失败')
    }
    startEmailCountdown(Number(response.data.resendAfter) || 60)
    alertService.success('验证码已发送到新邮箱')
  } catch {
    // 全局 $api 已展示错误。
  } finally {
    emailCodeLoading.value = false
  }
}

const submitEmailChange = async () => {
  const email = emailForm.email.trim()
  if (!/^\d{6}$/.test(emailForm.code.trim())) {
    alertService.warning('请输入 6 位数字验证码')
    return
  }
  if (!emailForm.currentPassword) {
    alertService.warning('请输入当前密码')
    return
  }
  emailSaving.value = true
  try {
    const response = await changeCurrentUserEmail($api, accessToken.value, {
      email,
      currentPassword: emailForm.currentPassword,
      code: emailForm.code.trim()
    })
    if (!isAuthSuccess(response) || !response.data || !session.value) {
      throw new Error(response.message || response.msg || '邮箱更换失败')
    }
    setSession({ ...session.value, user: response.data })
    emailForm.email = ''
    emailForm.currentPassword = ''
    emailForm.code = ''
    showEmailForm.value = false
    alertService.success('邮箱已更换')
  } catch {
    // 全局 $api 已展示错误。
  } finally {
    emailSaving.value = false
  }
}

const submitPasswordChange = async () => {
  if (!passwordForm.currentPassword) {
    alertService.warning('请输入当前密码')
    return
  }
  if (!/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8,72}$/.test(passwordForm.newPassword)) {
    alertService.warning('新密码至少 8 位，只能包含字母和数字，且两者均需出现')
    return
  }
  if (passwordForm.newPassword !== passwordForm.confirmPassword) {
    alertService.warning('两次输入的新密码不一致')
    return
  }
  passwordSaving.value = true
  try {
    const response = await changeCurrentUserPassword($api, accessToken.value, {
      currentPassword: passwordForm.currentPassword,
      newPassword: passwordForm.newPassword
    })
    if (!isAuthSuccess(response)) {
      throw new Error(response.message || response.msg || '密码修改失败')
    }
    passwordForm.currentPassword = ''
    passwordForm.newPassword = ''
    passwordForm.confirmPassword = ''
    alertService.success('密码已修改')
  } catch {
    // 全局 $api 已展示错误。
  } finally {
    passwordSaving.value = false
  }
}

const handleSendDeletionCode = async () => {
  if (deletionCodeLoading.value || deletionCountdown.value > 0 || deletionSaving.value) return
  if (!deletionForm.password) {
    alertService.warning('请输入当前密码')
    return
  }
  deletionCodeLoading.value = true
  try {
    const response = await sendAccountDeletionCode($api, accessToken.value, {
      password: deletionForm.password
    })
    if (!isAuthSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || '验证码发送失败')
    }
    startDeletionCountdown(Number(response.data.resendAfter) || 60)
    alertService.success(`验证码已发送至 ${userInfo.value?.email || '当前绑定邮箱'}`)
  } catch {
    // 全局 $api 已展示错误。
  } finally {
    deletionCodeLoading.value = false
  }
}

const submitAccountDeletion = async () => {
  if (!deletionForm.password) {
    alertService.warning('请输入当前密码')
    return
  }
  if (!/^\d{6}$/.test(deletionForm.code.trim())) {
    alertService.warning('请输入 6 位数字验证码')
    return
  }
  if (!deletionAcknowledged.value) {
    alertService.warning('请确认已了解注销冷静期规则')
    return
  }

  deletionSaving.value = true
  try {
    const response = await requestAccountDeletion($api, accessToken.value, {
      password: deletionForm.password,
      code: deletionForm.code.trim()
    })
    if (!isAuthSuccess(response) || !response.data?.scheduledAt) {
      throw new Error(response.message || response.msg || '注销申请提交失败')
    }
    const scheduledAt = new Date(response.data.scheduledAt)
    const scheduledText = Number.isNaN(scheduledAt.getTime())
      ? ''
      : `，预计于 ${scheduledAt.toLocaleString('zh-CN')} 注销`
    deletionForm.password = ''
    deletionForm.code = ''
    deletionAcknowledged.value = false
    showDeletionForm.value = false
    deletionSaving.value = false
    clearSession()
    alertService.success(`注销申请已提交${scheduledText}。冷静期内使用正确凭据登录将撤销申请。`)
  } catch {
    // 全局 $api 已展示错误。
  } finally {
    deletionSaving.value = false
  }
}

onMounted(() => {
  if (!isLoggedIn.value) {
    redirectToLogin()
    return
  }
  handleBindingResult()
  void loadBindings()
  void onOAuthBrowserFinished(() => {
    for (const provider of Object.keys(bindingLoading)) {
      bindingLoading[provider] = false
    }
  }).then((remove) => {
    removeOAuthBrowserListener = remove
  })
})

onUnmounted(() => {
  if (emailTimer !== undefined) window.clearInterval(emailTimer)
  if (deletionTimer !== undefined) window.clearInterval(deletionTimer)
  removeOAuthBrowserListener?.()
  removeOAuthBrowserListener = null
})

watch(isLoggedIn, (loggedIn) => {
  if (!loggedIn) redirectToLogin()
})

watch(
  () => [route.query.binding, route.query.binding_error].map(queryText).join('|'),
  () => {
    if (!isLoggedIn.value) return
    handleBindingResult()
    void loadBindings()
  }
)
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="settings-shell">
    <div class="settings-shell-layout">
      <SettingsNav />
      <div class="account-view settings-shell-content">
        <section class="account-card">
          <header class="account-header">
            <p>Account</p>
            <h1>账户</h1>
            <span>管理登录账户、第三方绑定和安全设置</span>
          </header>

          <section
            class="account-details"
            style="--row-index: 0"
          >
            <div class="section-heading">
              <h2>账户信息</h2>
              <p>以下信息用于登录和账户识别</p>
            </div>

            <dl>
              <div>
                <dt><KeyRound :size="16" />登录账户</dt>
                <dd>{{ userInfo?.account || '—' }}</dd>
              </div>
              <div>
                <dt><Mail :size="16" />绑定邮箱</dt>
                <dd>{{ userInfo?.email || '—' }}</dd>
              </div>
              <div>
                <dt><ShieldCheck :size="16" />账户状态</dt>
                <dd>
                  <span
                    class="status-badge"
                    :class="{ active: userInfo?.status === 1 }"
                  >
                    {{ accountStatus }}
                  </span>
                </dd>
              </div>
              <div>
                <dt><CalendarDays :size="16" />注册时间</dt>
                <dd>{{ createdAt }}</dd>
              </div>
            </dl>
          </section>

          <section
            class="settings-section"
            style="--row-index: 1"
          >
            <div class="section-heading">
              <h2>第三方账号</h2>
              <p>绑定后可使用对应平台登录当前账户</p>
            </div>

            <div class="binding-list">
              <div
                v-for="binding in displayBindings"
                :key="binding.provider"
                class="binding-row"
                :class="{
                  'is-loading': bindingsLoading,
                  'is-error': bindingsLoadFailed
                }"
              >
                <div class="binding-main">
                  <UIcon
                    :name="oauthProviderIcon(binding.provider)"
                    :size="20"
                    class="binding-provider-icon"
                  />
                  <div>
                    <strong>{{ binding.label }}</strong>
                    <span>{{ bindingStatusText(binding) }}</span>
                  </div>
                </div>
                <button
                  type="button"
                  class="secondary-btn"
                  :class="{ danger: binding.connected }"
                  :disabled="bindingActionDisabled(binding)"
                  @click="handleBindingAction(binding)"
                >
                  {{ bindingActionText(binding) }}
                </button>
              </div>
            </div>
          </section>

          <TotpAuthenticator />

          <section
            class="settings-section"
            style="--row-index: 2"
          >
            <div class="section-heading action-heading">
              <div>
                <h2>更换邮箱</h2>
                <p>新邮箱需要验证码确认，修改时需要输入当前密码</p>
              </div>
              <button
                type="button"
                class="secondary-btn"
                @click="showEmailForm = !showEmailForm"
              >
                {{ showEmailForm ? '取消' : '更换邮箱' }}
              </button>
            </div>

            <form
              v-if="showEmailForm"
              class="security-form"
              @submit.prevent="submitEmailChange"
            >
              <label class="form-field">
                <span>新邮箱</span>
                <input
                  v-model="emailForm.email"
                  type="email"
                  class="text-input"
                  autocomplete="email"
                  :disabled="emailSaving"
                >
              </label>
              <label class="form-field">
                <span>当前密码</span>
                <input
                  v-model="emailForm.currentPassword"
                  type="password"
                  class="text-input"
                  autocomplete="current-password"
                  :disabled="emailSaving"
                >
              </label>
              <label class="form-field">
                <span>邮箱验证码</span>
                <div class="code-row">
                  <input
                    v-model="emailForm.code"
                    type="text"
                    class="text-input"
                    inputmode="numeric"
                    maxlength="6"
                    autocomplete="one-time-code"
                    :disabled="emailSaving"
                  >
                  <button
                    type="button"
                    class="secondary-btn code-btn"
                    :disabled="emailCodeLoading || emailCountdown > 0 || emailSaving"
                    @click="handleSendEmailCode"
                  >
                    {{ emailCodeLoading ? '发送中…' : emailCountdown > 0 ? `${emailCountdown}s` : '发送验证码' }}
                  </button>
                </div>
              </label>
              <button
                type="submit"
                class="primary-btn"
                :disabled="emailSaving"
              >
                {{ emailSaving ? '保存中…' : '确认更换' }}
              </button>
            </form>
          </section>

          <section
            class="settings-section"
            style="--row-index: 3"
          >
            <div class="section-heading action-heading">
              <div>
                <h2>修改密码</h2>
                <p>密码至少 8 位，仅限字母和数字，且两者均需出现</p>
              </div>
              <button
                type="button"
                class="secondary-btn"
                @click="showPasswordForm = !showPasswordForm"
              >
                {{ showPasswordForm ? '取消' : '修改密码' }}
              </button>
            </div>

            <form
              v-if="showPasswordForm"
              class="security-form"
              @submit.prevent="submitPasswordChange"
            >
              <label class="form-field">
                <span>当前密码</span>
                <input
                  v-model="passwordForm.currentPassword"
                  type="password"
                  class="text-input"
                  autocomplete="current-password"
                  :disabled="passwordSaving"
                >
              </label>
              <div class="two-column-grid">
                <label class="form-field">
                  <span>新密码</span>
                  <input
                    v-model="passwordForm.newPassword"
                    type="password"
                    class="text-input"
                    autocomplete="new-password"
                    :disabled="passwordSaving"
                  >
                </label>
                <label class="form-field">
                  <span>确认新密码</span>
                  <input
                    v-model="passwordForm.confirmPassword"
                    type="password"
                    class="text-input"
                    autocomplete="new-password"
                    :disabled="passwordSaving"
                  >
                </label>
              </div>
              <button
                type="submit"
                class="primary-btn"
                :disabled="passwordSaving"
              >
                {{ passwordSaving ? '保存中…' : '修改密码' }}
              </button>
            </form>
          </section>

          <section
            class="settings-section deletion-section"
            style="--row-index: 4"
          >
            <div class="section-heading action-heading">
              <div>
                <h2>注销账户</h2>
                <p>验证当前密码和绑定邮箱后，账户将进入 7 天注销冷静期</p>
              </div>
              <button
                type="button"
                class="secondary-btn danger"
                :disabled="deletionSaving"
                @click="showDeletionForm = !showDeletionForm"
              >
                {{ showDeletionForm ? '取消' : '申请注销' }}
              </button>
            </div>

            <form
              v-if="showDeletionForm"
              class="security-form"
              @submit.prevent="submitAccountDeletion"
            >
              <div class="deletion-warning">
                <Trash2 :size="20" />
                <div>
                  <strong>提交后账户将无法正常使用</strong>
                  <p>7 天内使用正确密码、邮箱验证码或已绑定的第三方账号成功登录，会立即撤销注销申请并恢复账户。错误密码或无效验证码不会撤销申请。</p>
                  <p>7 天后账户将自动注销：登录信息、邮箱、昵称、头像和个人资料会被清除，已发布内容将以“已注销用户”保留，避免破坏其他用户的关联记录。</p>
                </div>
              </div>

              <div class="deletion-target">
                <Mail :size="16" />
                <span>验证码将发送至</span>
                <strong>{{ userInfo?.email || '—' }}</strong>
              </div>

              <label class="form-field">
                <span>当前密码</span>
                <input
                  v-model="deletionForm.password"
                  type="password"
                  class="text-input"
                  autocomplete="current-password"
                  :disabled="deletionSaving"
                >
              </label>

              <label class="form-field">
                <span>邮箱验证码</span>
                <div class="code-row">
                  <input
                    v-model="deletionForm.code"
                    type="text"
                    class="text-input"
                    inputmode="numeric"
                    maxlength="6"
                    autocomplete="one-time-code"
                    :disabled="deletionSaving"
                  >
                  <button
                    type="button"
                    class="secondary-btn code-btn"
                    :disabled="deletionCodeLoading || deletionCountdown > 0 || deletionSaving"
                    @click="handleSendDeletionCode"
                  >
                    {{ deletionCodeLoading ? '发送中…' : deletionCountdown > 0 ? `${deletionCountdown}s` : '发送验证码' }}
                  </button>
                </div>
              </label>

              <label class="deletion-confirm">
                <input
                  v-model="deletionAcknowledged"
                  type="checkbox"
                  :disabled="deletionSaving"
                >
                <span>我已了解注销冷静期规则，并确认需要注销当前账户</span>
              </label>

              <button
                type="submit"
                class="danger-btn"
                :disabled="deletionSaving"
              >
                {{ deletionSaving ? '提交中…' : '确认提交注销申请' }}
              </button>
            </form>
          </section>
        </section>

        <ConfirmDialog
          v-model:show="showUnbindConfirm"
          title="解除第三方绑定"
          :message="pendingUnbind ? `确定解除 ${pendingUnbind.label} 绑定吗？` : ''"
          confirm-text="解除绑定"
          cancel-text="取消"
          danger
          @confirm="confirmUnbind"
        />
      </div>
    </div>
  </main>
</template>

<style scoped>
.account-card {
  width: 100%;
  margin: 0;
  padding: 0;
  background: transparent;
  border: 0;
  border-radius: 0;
  box-shadow: none;
}

.account-header {
  padding-bottom: 1.25rem;
  border-bottom: 1px solid var(--nn-line);
}

.account-header p {
  margin: 0 0 0.35rem;
  color: var(--nn-sky);
  font-size: 12px;
  font-weight: 650;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.account-header h1 {
  margin: 0;
  color: var(--nn-text);
  font-size: clamp(1.75rem, 3vw, 2rem);
  font-weight: 650;
  line-height: 1.2;
}

.account-header span {
  display: block;
  margin-top: 0.35rem;
  color: var(--nn-text-muted);
  font-size: 0.94rem;
  line-height: 1.65;
}

.account-details,
.settings-section {
  margin-top: 0.75rem;
  padding: 1.25rem;
  background: var(--nn-card);
  border: 1px solid var(--nn-line);
  border-radius: var(--nn-radius-md);
}

.account-card {
  min-width: 0;
}

.section-heading h2 {
  margin: 0;
  color: var(--nn-text);
  font-size: 1rem;
  font-weight: 600;
}

.section-heading p {
  margin: 0.3rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
}

.action-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  text-align: left;
}

.action-heading > .secondary-btn {
  flex: 0 0 auto;
}

.account-details dl,
.binding-list,
.security-form {
  display: grid;
  gap: 0.75rem;
  margin-top: 1.2rem;
}

.account-details dl > div,
.binding-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.85rem 0.9rem;
  background: var(--nn-well);
  border: 1px solid var(--nn-line);
  border-radius: var(--nn-radius-sm);
  transition: border-color 0.16s ease;
}

.binding-row.is-loading .binding-provider-icon {
  opacity: 0.55;
}

.binding-row.is-error {
  border-color: rgb(248 113 113 / 32%);
}

.account-details dt {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  color: var(--nn-text-muted);
  font-size: 0.8rem;
}

.account-details dd {
  margin: 0;
  overflow: hidden;
  color: var(--nn-text);
  font-size: 0.86rem;
  text-align: right;
  text-overflow: ellipsis;
}

.status-badge {
  display: inline-flex;
  padding: 0.2rem 0.55rem;
  color: #fecaca;
  background: rgb(248 113 113 / 12%);
  border: 1px solid rgb(248 113 113 / 42%);
  border-radius: 999px;
}

.status-badge.active {
  color: #bbf7d0;
  background: rgb(22 101 52 / 35%);
  border-color: rgb(134 239 172 / 42%);
}

.binding-main {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.7rem;
}

.binding-main > div {
  display: grid;
  min-width: 0;
  gap: 0.2rem;
}

.binding-provider-icon {
  flex: 0 0 auto;
  color: var(--nn-text-soft);
}

.binding-main strong {
  font-size: 0.88rem;
}

.binding-main span {
  overflow: hidden;
  color: var(--nn-text-muted);
  font-size: 0.76rem;
  text-overflow: ellipsis;
}

.security-form {
  max-width: 640px;
  animation: settings-form-in 0.18s ease;
}

.two-column-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
}

.form-field {
  display: grid;
  gap: 0.4rem;
}

.form-field > span {
  color: var(--nn-text-soft);
  font-size: 0.8rem;
  font-weight: 600;
}

.text-input {
  width: 100%;
  height: 46px;
  padding: 0 0.8rem;
  color: var(--nn-text);
  font: inherit;
  font-size: 0.88rem;
  background: var(--nn-field);
  border: 1px solid var(--nn-line);
  border-radius: var(--nn-radius-sm);
  outline: none;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease;
}

.text-input:focus {
  border-color: var(--nn-sky);
  box-shadow: 0 0 0 3px rgb(91 206 250 / 24%);
}

.code-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 0.55rem;
}

.primary-btn,
.secondary-btn,
.danger-btn {
  display: inline-flex;
  min-height: 36px;
  align-items: center;
  justify-content: center;
  padding: 0 0.85rem;
  font: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  border-radius: 9px;
}

.primary-btn,
.secondary-btn,
.danger-btn {
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease;
}

.primary-btn:focus-visible,
.secondary-btn:focus-visible,
.danger-btn:focus-visible,
.text-input:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

.primary-btn {
  width: fit-content;
  min-width: 120px;
  color: var(--nn-ink);
  background: var(--nn-brand);
  border: 1px solid transparent;
}

.secondary-btn {
  color: var(--nn-sky);
  background: transparent;
  border: 1px solid var(--nn-line-sky);
}

.secondary-btn:hover:not(:disabled) {
  background: rgb(91 206 250 / 12%);
}

.secondary-btn.danger {
  color: #fecaca;
  background: rgb(248 113 113 / 12%);
  border-color: rgb(248 113 113 / 42%);
}

.deletion-section {
  border-color: rgb(248 113 113 / 42%);
}

.deletion-warning {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 0.9rem;
  color: #fecaca;
  background: rgb(248 113 113 / 12%);
  border: 1px solid rgb(248 113 113 / 42%);
  border-radius: var(--nn-radius-sm);
}

.deletion-warning > svg {
  flex: 0 0 auto;
  margin-top: 0.1rem;
  color: #f87171;
}

.deletion-warning strong {
  display: block;
  color: #fee2e2;
  font-size: 0.84rem;
}

.deletion-warning p {
  margin: 0.35rem 0 0;
  font-size: 0.76rem;
  line-height: 1.6;
}

.deletion-target {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.7rem 0.8rem;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
  background: var(--nn-well);
  border-radius: var(--nn-radius-sm);
}

.deletion-target strong {
  min-width: 0;
  overflow: hidden;
  color: var(--nn-text);
  text-overflow: ellipsis;
}

.deletion-confirm {
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  color: #fecaca;
  font-size: 0.78rem;
  line-height: 1.55;
  cursor: pointer;
}

.deletion-confirm input {
  margin: 0.15rem 0 0;
  accent-color: #ef4444;
}

.danger-btn {
  width: fit-content;
  min-width: 160px;
  color: #fecaca;
  background: rgb(248 113 113 / 12%);
  border: 1px solid rgb(248 113 113 / 42%);
}

.danger-btn:hover:not(:disabled) {
  background: rgb(248 113 113 / 20%);
}

.code-btn {
  min-height: 46px;
}

.primary-btn:disabled,
.secondary-btn:disabled,
.danger-btn:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

@keyframes settings-form-in {
  from {
    opacity: 0;
    transform: translateY(4px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (max-width: 900px) {
  .action-heading {
    flex-direction: column;
  }

  .account-details dl > div,
  .binding-row {
    align-items: flex-start;
    flex-direction: column;
  }

  .account-details dd {
    text-align: left;
  }

  .two-column-grid {
    grid-template-columns: 1fr;
  }

  .secondary-btn {
    width: 100%;
  }

  .code-row {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  .security-form,
  .primary-btn,
  .secondary-btn,
  .danger-btn,
  .text-input {
    animation: none;
    transition: none;
  }
}
</style>
