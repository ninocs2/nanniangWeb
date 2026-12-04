<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import {
  CalendarDays,
  KeyRound,
  Mail,
  ShieldCheck,
  UserRoundCog
} from 'lucide-vue-next'
import {
  beginOAuthBinding,
  changeCurrentUserEmail,
  changeCurrentUserPassword,
  fetchOAuthBindings,
  sendEmailChangeCode,
  unbindOAuthAccount,
  type OAuthBinding
} from '@/api/users'
import { isAuthSuccess } from '@/api/auth'
import { alertService } from '@/utils/alertService'
import ConfirmDialog from '@/components/window/ConfirmDialog.vue'
import SettingsNav from '@/components/settings/SettingsNav.vue'

definePageMeta({
  title: '账户-账户信息'
})

const route = useRoute()
const router = useRouter()
const { $api } = useNuxtApp()
const { session, isLoggedIn, accessToken, setSession } = useAuthSession()
const userInfo = computed(() => session.value?.user ?? null)

const bindings = ref<OAuthBinding[]>([])
const bindingLoading = reactive<Record<string, boolean>>({ github: false, google: false })
const pendingUnbind = ref<OAuthBinding | null>(null)
const showUnbindConfirm = ref(false)
const showEmailForm = ref(false)
const showPasswordForm = ref(false)
const emailSaving = ref(false)
const emailCodeLoading = ref(false)
const emailCountdown = ref(0)
const passwordSaving = ref(false)
let emailTimer: ReturnType<typeof setInterval> | undefined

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

const accountStatus = computed(() => {
  if (userInfo.value?.status === 1) return '正常'
  if (userInfo.value?.status === 0) return '未激活'
  return '已停用'
})

const createdAt = computed(() => {
  const value = userInfo.value?.createdAt
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('zh-CN')
})

const redirectToLogin = () => {
  void router.replace('/taffy?login=1')
}

const queryText = (value: unknown) => {
  const current = Array.isArray(value) ? value[0] : value
  return typeof current === 'string' ? current : ''
}

const clearBindingQuery = () => {
  if (route.query.binding === undefined && route.query.binding_error === undefined) return
  const query = { ...route.query }
  delete query.binding
  delete query.binding_error
  void router.replace({ query })
}

const loadBindings = async () => {
  if (!accessToken.value) return
  try {
    const response = await fetchOAuthBindings($api, accessToken.value)
    if (!isAuthSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || '绑定状态加载失败')
    }
    bindings.value = response.data
  } catch {
    // 全局 $api 已展示错误。
  }
}

const handleBindingResult = () => {
  const provider = queryText(route.query.binding)
  const error = queryText(route.query.binding_error)
  if (provider) alertService.success(`${provider === 'github' ? 'GitHub' : 'Google'} 绑定成功`)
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
    window.location.assign(response.data.authorizeUrl)
  } catch {
    bindingLoading[binding.provider] = false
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

onMounted(() => {
  if (!isLoggedIn.value) {
    redirectToLogin()
    return
  }
  handleBindingResult()
  void loadBindings()
})

onUnmounted(() => {
  if (emailTimer !== undefined) window.clearInterval(emailTimer)
})

watch(isLoggedIn, (loggedIn) => {
  if (!loggedIn) redirectToLogin()
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="account-page">
    <div class="settings-with-nav">
      <SettingsNav />

      <section class="account-card">
        <header class="account-header">
          <div class="account-icon">
            <UserRoundCog :size="25" />
          </div>
          <div>
            <h1>账户</h1>
            <p>管理登录账户、第三方绑定和安全设置</p>
          </div>
        </header>

        <section class="account-details">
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

        <section class="settings-section">
          <div class="section-heading">
            <h2>第三方账号</h2>
            <p>绑定后可使用对应平台登录当前账户</p>
          </div>

          <div class="binding-list">
            <div
              v-for="binding in bindings"
              :key="binding.provider"
              class="binding-row"
            >
              <div class="binding-main">
                <UIcon
                  :name="binding.provider === 'github'
                    ? 'i-simple-icons-github'
                    : 'i-simple-icons-google'"
                  :size="20"
                  class="binding-provider-icon"
                />
                <div>
                  <strong>{{ binding.label }}</strong>
                  <span>{{ binding.connected ? binding.email || '已绑定' : '未绑定' }}</span>
                </div>
              </div>
              <button
                type="button"
                class="secondary-btn"
                :class="{ danger: binding.connected }"
                :disabled="bindingLoading[binding.provider]"
                @click="handleBinding(binding)"
              >
                {{ binding.connected ? '解除绑定' : '立即绑定' }}
              </button>
            </div>
          </div>
        </section>

        <section class="settings-section">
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

        <section class="settings-section">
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
      </section>
    </div>

    <ConfirmDialog
      v-model:show="showUnbindConfirm"
      title="解除第三方绑定"
      :message="pendingUnbind ? `确定解除 ${pendingUnbind.label} 绑定吗？` : ''"
      confirm-text="解除绑定"
      cancel-text="取消"
      danger
      @confirm="confirmUnbind"
    />
  </main>
</template>

<style scoped>
.account-page {
  min-height: 100vh;
  padding: 2rem;
  color: var(--nn-text-soft);
  background: var(--nn-canvas);
}

.account-card {
  width: 100%;
  margin: 0;
  padding: 0;
  background: transparent;
  border: 0;
  border-radius: 0;
  box-shadow: none;
}

.settings-with-nav {
  display: grid;
  width: min(100%, 1200px);
  grid-template-columns: 240px minmax(0, 1fr);
  align-items: start;
  gap: 1.4rem;
  margin: 0 auto;
}

.account-header {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding-bottom: 1.4rem;
  border-bottom: 1px solid rgb(148 163 184 / 14%);
}

.account-icon {
  display: grid;
  width: 50px;
  height: 50px;
  place-items: center;
  color: var(--nn-sky);
  background: rgb(91 206 250 / 12%);
  border: 1px solid rgb(91 206 250 / 20%);
  border-radius: 14px;
}

.account-header h1 {
  margin: 0;
  font-size: 1.55rem;
}

.account-header p {
  margin: 0.3rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.9rem;
}

.account-details,
.settings-section {
  margin-top: 1.2rem;
  padding: 1.4rem;
  background: var(--nn-well);
  border: 1px solid rgb(148 163 184 / 14%);
  border-radius: 16px;
}

.account-card {
  min-width: 0;
}

.section-heading h2 {
  margin: 0;
  font-size: 1.05rem;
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
  background: var(--nn-surface);
  border: 1px solid rgb(148 163 184 / 10%);
  border-radius: 10px;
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
  color: #fca5a5;
  background: #3b1219;
  border-radius: 999px;
}

.status-badge.active {
  color: #86efac;
  background: #123225;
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
  height: 42px;
  padding: 0 0.8rem;
  color: var(--nn-text);
  font: inherit;
  font-size: 0.88rem;
  background: var(--nn-surface);
  border: 1px solid rgb(148 163 184 / 18%);
  border-radius: 9px;
  outline: none;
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
.secondary-btn {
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

.primary-btn {
  width: fit-content;
  min-width: 120px;
  color: var(--nn-ink);
  background: var(--nn-brand);
  border: 1px solid transparent;
}

.secondary-btn {
  color: var(--nn-sky);
  background: rgb(91 206 250 / 12%);
  border: 1px solid rgb(91 206 250 / 24%);
}

.secondary-btn.danger {
  color: #fca5a5;
  background: #3b1219;
  border-color: rgb(248 113 113 / 20%);
}

.code-btn {
  min-height: 42px;
}

.primary-btn:disabled,
.secondary-btn:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

@media (max-width: 720px) {
  .account-page {
    padding: 1rem;
  }

  .account-card {
    padding: 0;
  }

  .action-heading {
    flex-direction: column;
  }

  .settings-with-nav {
    grid-template-columns: 1fr;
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
</style>
