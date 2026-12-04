<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { ArrowLeft, KeyRound } from 'lucide-vue-next'
import { resetPassword } from '@/api/auth'
import { alertService } from '@/utils/alertService'

definePageMeta({
  title: '账户-重置密码'
})

const route = useRoute()
const { $api } = useNuxtApp()
const token = computed(() => {
  const value = Array.isArray(route.query.token) ? route.query.token[0] : route.query.token
  return typeof value === 'string' ? value.trim() : ''
})
const form = reactive({
  password: '',
  confirmPassword: ''
})
const loading = ref(false)
const completed = ref(false)

const handleSubmit = async () => {
  if (!token.value) {
    alertService.error('密码重置链接无效或已过期')
    return
  }
  if (!/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8,72}$/.test(form.password)) {
    alertService.warning('密码至少 8 位，仅限字母和数字，且两者均需出现')
    return
  }
  if (form.password !== form.confirmPassword) {
    alertService.warning('两次输入的密码不一致')
    return
  }
  loading.value = true
  try {
    const response = await resetPassword($api, {
      token: token.value,
      password: form.password
    })
    if (!['0', '200'].includes(String(response.code))) {
      throw new Error(response.message || response.msg || '密码重置失败')
    }
    completed.value = true
  } catch {
    alertService.error('密码重置失败，链接可能已失效')
  } finally {
    loading.value = false
  }
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="password-page">
    <section class="password-card">
      <NuxtLink
        to="/taffy?login=1"
        class="back-link"
      >
        <ArrowLeft :size="16" />
        返回登录
      </NuxtLink>

      <div class="key-icon">
        <KeyRound :size="26" />
      </div>

      <template v-if="completed">
        <h1>密码已重置</h1>
        <p>新密码已经生效，请使用新密码登录账户。</p>
        <NuxtLink
          to="/taffy?login=1"
          class="primary-link"
        >
          前往登录
        </NuxtLink>
      </template>

      <template v-else-if="!token">
        <h1>链接无效</h1>
        <p>密码重置链接无效或已过期，请重新申请密码重置。</p>
        <NuxtLink
          to="/auth/forgot-password"
          class="primary-link"
        >
          重新申请
        </NuxtLink>
      </template>

      <template v-else>
        <h1>重置密码</h1>
        <p>请输入新的登录密码。</p>
        <form
          class="password-form"
          @submit.prevent="handleSubmit"
        >
          <label for="reset-password">新密码</label>
          <input
            id="reset-password"
            v-model="form.password"
            type="password"
            class="text-input"
            autocomplete="new-password"
            :disabled="loading"
          >
          <label for="reset-confirm-password">确认新密码</label>
          <input
            id="reset-confirm-password"
            v-model="form.confirmPassword"
            type="password"
            class="text-input"
            autocomplete="new-password"
            :disabled="loading"
          >
          <button
            type="submit"
            :disabled="loading"
          >
            {{ loading ? '重置中…' : '确认重置' }}
          </button>
        </form>
      </template>
    </section>
  </main>
</template>

<style scoped>
.password-page {
  display: grid;
  min-height: 100vh;
  padding: 1.5rem;
  color: var(--nn-text-soft);
  background: var(--nn-canvas);
  place-items: center;
}

.password-card {
  width: min(100%, 430px);
  padding: 2rem;
  text-align: center;
  background: var(--nn-surface);
  border: 1px solid rgb(148 163 184 / 16%);
  border-radius: 18px;
}

.back-link {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  float: left;
  color: var(--nn-text-muted);
  font-size: 0.8rem;
  text-decoration: none;
}

.key-icon {
  display: grid;
  width: 54px;
  height: 54px;
  margin: 1.8rem auto 1rem;
  color: var(--nn-sky);
  background: rgb(91 206 250 / 12%);
  border-radius: 15px;
  place-items: center;
}

h1 {
  margin: 0;
  font-size: 1.55rem;
}

.password-card > p {
  margin: 0.6rem 0 1.4rem;
  color: var(--nn-text-muted);
  font-size: 0.88rem;
  line-height: 1.65;
}

.password-form {
  display: grid;
  gap: 0.55rem;
  text-align: left;
}

.password-form label {
  color: var(--nn-text-soft);
  font-size: 0.8rem;
  font-weight: 600;
}

.text-input {
  width: 100%;
  height: 46px;
  padding: 0 0.9rem;
  color: var(--nn-text);
  font: inherit;
  background: var(--nn-field);
  border: 1px solid var(--nn-line);
  border-radius: 10px;
  outline: none;
}

.text-input:focus {
  border-color: var(--nn-sky);
  box-shadow: 0 0 0 3px rgb(91 206 250 / 24%);
}

.password-form button,
.primary-link {
  display: inline-flex;
  min-height: 46px;
  align-items: center;
  justify-content: center;
  margin-top: 0.5rem;
  color: var(--nn-ink);
  font: inherit;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  background: var(--nn-brand);
  border: 0;
  border-radius: 10px;
}

.password-form button:disabled {
  cursor: wait;
  opacity: 0.6;
}

.primary-link {
  width: 100%;
}
</style>
