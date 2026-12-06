<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import QRCode from 'qrcode'
import { Check, Copy, KeyRound, ShieldCheck, ShieldOff } from 'lucide-vue-next'
import {
  beginTotpSetup,
  disableTotp,
  enableTotp,
  type TotpSetupResult
} from '@/api/users'
import { isAuthSuccess } from '@/api/auth'
import { alertService } from '@/utils/alertService'

const { $api } = useNuxtApp()
const { session, accessToken, setSession } = useAuthSession()
const enabled = computed(() => session.value?.user.totpEnabled === true)
const setupOpen = ref(false)
const disabling = ref(false)
const busy = ref(false)
const currentPassword = ref('')
const setup = ref<TotpSetupResult | null>(null)
const qrCode = ref('')
const code = ref('')
const disableCode = ref('')

const resetSetup = () => {
  currentPassword.value = ''
  setup.value = null
  qrCode.value = ''
  code.value = ''
}

const beginSetup = async () => {
  if (busy.value || !accessToken.value) return
  if (!currentPassword.value) {
    alertService.warning('请输入当前密码')
    return
  }
  busy.value = true
  try {
    const response = await beginTotpSetup(
      $api, accessToken.value, currentPassword.value
    )
    if (!isAuthSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || '无法生成验证器密钥')
    }
    setup.value = response.data
    qrCode.value = await QRCode.toDataURL(response.data.otpauthUri, {
      width: 220,
      margin: 2,
      errorCorrectionLevel: 'M'
    })
    alertService.success('请用验证器 App 扫描二维码')
  } catch {
    // 全局 $api 已显示服务端错误。
  } finally {
    busy.value = false
  }
}

const confirmEnable = async () => {
  if (busy.value || !accessToken.value || !setup.value) return
  if (!/^\d{6}$/.test(code.value.trim())) {
    alertService.warning('请输入 6 位验证器代码')
    return
  }
  busy.value = true
  try {
    const response = await enableTotp($api, accessToken.value, code.value.trim())
    if (!isAuthSuccess(response)) {
      throw new Error(response.message || response.msg || '验证器启用失败')
    }
    if (session.value) {
      setSession({
        ...session.value,
        user: { ...session.value.user, totpEnabled: true }
      })
    }
    setupOpen.value = false
    resetSetup()
    alertService.success('TOTP 验证器已启用')
  } catch {
    // 全局 $api 已显示服务端错误。
  } finally {
    busy.value = false
  }
}

const confirmDisable = async () => {
  if (busy.value || !accessToken.value) return
  if (!currentPassword.value) {
    alertService.warning('请输入当前密码')
    return
  }
  if (!/^\d{6}$/.test(disableCode.value.trim())) {
    alertService.warning('请输入当前验证器代码')
    return
  }
  busy.value = true
  try {
    const response = await disableTotp(
      $api,
      accessToken.value,
      currentPassword.value,
      disableCode.value.trim()
    )
    if (!isAuthSuccess(response)) {
      throw new Error(response.message || response.msg || '验证器关闭失败')
    }
    if (session.value) {
      setSession({
        ...session.value,
        user: { ...session.value.user, totpEnabled: false }
      })
    }
    disabling.value = false
    currentPassword.value = ''
    disableCode.value = ''
    alertService.success('TOTP 验证器已关闭')
  } catch {
    // 全局 $api 已显示服务端错误。
  } finally {
    busy.value = false
  }
}

const copySecret = async () => {
  if (!setup.value?.secret) return
  try {
    await navigator.clipboard.writeText(setup.value.secret)
    alertService.success('密钥已复制')
  } catch {
    alertService.warning('复制失败，请手动选择密钥')
  }
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <section class="settings-section totp-section">
    <div class="section-heading action-heading">
      <div>
        <h2>TOTP 验证器</h2>
        <p>使用验证器 App 为密码、邮箱验证码和第三方登录增加第二重验证。</p>
      </div>
      <span
        class="totp-status"
        :class="{ active: enabled }"
      >
        <ShieldCheck :size="15" />
        {{ enabled ? '已启用' : '未启用' }}
      </span>
    </div>

    <div
      v-if="!setupOpen && !disabling"
      class="totp-summary"
    >
      <div class="totp-summary-icon">
        <KeyRound :size="20" />
      </div>
      <p>
        {{ enabled
          ? '登录时还需要输入验证器中每 30 秒变化的 6 位代码。'
          : '启用后，即使密码或第三方账号泄露，也需要验证器代码才能登录。' }}
      </p>
      <button
        type="button"
        class="primary-btn"
        @click="enabled ? (disabling = true) : (setupOpen = true)"
      >
        {{ enabled ? '关闭验证器' : '开始设置' }}
      </button>
    </div>

    <form
      v-else-if="setupOpen"
      class="security-form totp-form"
      @submit.prevent="setup ? confirmEnable() : beginSetup()"
    >
      <template v-if="!setup">
        <label class="form-field">
          <span>当前密码</span>
          <input
            v-model="currentPassword"
            type="password"
            class="text-input"
            autocomplete="current-password"
            :disabled="busy"
          >
        </label>
        <div class="totp-form-actions">
          <button
            type="button"
            class="secondary-btn"
            :disabled="busy"
            @click="setupOpen = false; resetSetup()"
          >
            取消
          </button>
          <button
            type="submit"
            class="primary-btn"
            :disabled="busy"
          >
            {{ busy ? '生成中…' : '生成验证器密钥' }}
          </button>
        </div>
      </template>

      <template v-else>
        <div class="totp-setup">
          <img
            :src="qrCode"
            alt="TOTP 验证器二维码"
            class="totp-qr"
          >
          <div>
            <h3>扫描二维码</h3>
            <p>使用 Google Authenticator、Microsoft Authenticator 或其他 TOTP App 扫描。</p>
            <div class="totp-secret">
              <code>{{ setup.secret }}</code>
              <button
                type="button"
                aria-label="复制验证器密钥"
                @click="copySecret"
              >
                <Copy :size="15" />
              </button>
            </div>
          </div>
        </div>
        <label class="form-field">
          <span>验证器代码</span>
          <input
            v-model="code"
            type="text"
            class="text-input"
            inputmode="numeric"
            maxlength="6"
            autocomplete="one-time-code"
            placeholder="输入 6 位数字"
            :disabled="busy"
          >
        </label>
        <div class="totp-form-actions">
          <button
            type="button"
            class="secondary-btn"
            :disabled="busy"
            @click="setupOpen = false; resetSetup()"
          >
            取消
          </button>
          <button
            type="submit"
            class="primary-btn"
            :disabled="busy"
          >
            <Check :size="16" />
            {{ busy ? '验证中…' : '验证并启用' }}
          </button>
        </div>
      </template>
    </form>

    <form
      v-else
      class="security-form totp-form"
      @submit.prevent="confirmDisable"
    >
      <div class="totp-disable-warning">
        <ShieldOff :size="18" />
        关闭后，登录将不再要求验证器代码。
      </div>
      <label class="form-field">
        <span>当前密码</span>
        <input
          v-model="currentPassword"
          type="password"
          class="text-input"
          autocomplete="current-password"
          :disabled="busy"
        >
      </label>
      <label class="form-field">
        <span>当前验证器代码</span>
        <input
          v-model="disableCode"
          type="text"
          class="text-input"
          inputmode="numeric"
          maxlength="6"
          autocomplete="one-time-code"
          :disabled="busy"
        >
      </label>
      <div class="totp-form-actions">
        <button
          type="button"
          class="secondary-btn"
          :disabled="busy"
          @click="disabling = false; currentPassword = ''; disableCode = ''"
        >
          取消
        </button>
        <button
          type="submit"
          class="danger-btn"
          :disabled="busy"
        >
          {{ busy ? '关闭中…' : '确认关闭验证器' }}
        </button>
      </div>
    </form>
  </section>
</template>

<style scoped>
.settings-section {
  padding: 1.4rem;
  margin-top: 1.2rem;
  background: var(--nn-well);
  border: 1px solid var(--nn-line);
  border-radius: 16px;
}

.action-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.section-heading h2 {
  margin: 0;
  color: var(--nn-text);
  font-size: 1.05rem;
}

.section-heading p {
  margin: 0.3rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
}

.totp-section {
  border-color: rgb(91 206 250 / 24%);
}

.totp-status {
  display: inline-flex;
  min-height: 30px;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.35rem;
  padding: 0 0.65rem;
  color: var(--nn-text-muted);
  font-size: 0.74rem;
  font-weight: 650;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: 999px;
}

.totp-status.active {
  color: #86efac;
  background: rgb(22 101 52 / 18%);
  border-color: rgb(74 222 128 / 26%);
}

.totp-summary {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  margin-top: 1rem;
}

.totp-summary-icon {
  display: grid;
  width: 40px;
  height: 40px;
  flex: 0 0 auto;
  color: var(--nn-sky);
  background: rgb(91 206 250 / 10%);
  border-radius: 11px;
  place-items: center;
}

.totp-summary p {
  min-width: 0;
  flex: 1;
  margin: 0;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
  line-height: 1.55;
}

.totp-form {
  display: grid;
  gap: 0.8rem;
  max-width: 640px;
  margin-top: 1rem;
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
  border: 1px solid var(--nn-line);
  border-radius: 9px;
  outline: none;
}

.text-input:focus {
  border-color: var(--nn-sky);
  box-shadow: 0 0 0 3px rgb(91 206 250 / 20%);
}

.primary-btn,
.secondary-btn,
.danger-btn {
  display: inline-flex;
  min-height: 38px;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 0 0.85rem;
  font: inherit;
  font-size: 0.8rem;
  font-weight: 650;
  cursor: pointer;
  border-radius: 9px;
}

.primary-btn {
  color: var(--nn-ink);
  background: var(--nn-brand);
  border: 0;
}

.secondary-btn {
  color: var(--nn-sky);
  background: rgb(91 206 250 / 12%);
  border: 1px solid rgb(91 206 250 / 24%);
}

.danger-btn {
  color: #fff;
  background: #b91c1c;
  border: 1px solid #ef4444;
}

.primary-btn:disabled,
.secondary-btn:disabled,
.danger-btn:disabled {
  cursor: wait;
  opacity: 0.55;
}

.totp-form-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.55rem;
}

.totp-setup {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  gap: 1rem;
  padding: 1rem;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: 12px;
}

.totp-qr {
  width: 220px;
  height: 220px;
  padding: 0.35rem;
  background: #fff;
  border-radius: 10px;
}

.totp-setup h3 {
  margin: 0;
  color: var(--nn-text);
  font-size: 0.92rem;
}

.totp-setup p {
  margin: 0.45rem 0 0.8rem;
  color: var(--nn-text-muted);
  font-size: 0.76rem;
  line-height: 1.55;
}

.totp-secret {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.55rem 0.65rem;
  background: var(--nn-field);
  border: 1px solid var(--nn-line);
  border-radius: 9px;
}

.totp-secret code {
  min-width: 0;
  flex: 1;
  overflow-wrap: anywhere;
  color: var(--nn-text);
  font-size: 0.74rem;
}

.totp-secret button {
  display: inline-flex;
  width: 28px;
  height: 28px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  color: var(--nn-sky);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 7px;
}

.totp-secret button:hover {
  background: rgb(91 206 250 / 14%);
}

.totp-disable-warning {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.65rem 0.75rem;
  color: #fca5a5;
  font-size: 0.77rem;
  background: rgb(127 29 29 / 18%);
  border: 1px solid rgb(248 113 113 / 20%);
  border-radius: 9px;
}

@media (max-width: 720px) {
  .totp-summary {
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .totp-summary .primary-btn {
    width: 100%;
  }

  .totp-setup {
    grid-template-columns: 1fr;
  }

  .totp-qr {
    width: min(100%, 220px);
    height: auto;
    margin: 0 auto;
  }
}
</style>
