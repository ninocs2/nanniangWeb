<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { KeyRound, LockKeyhole, ShieldCheck, UserRoundCog } from 'lucide-vue-next'
import { useVerificationConfig } from '@/api/verification'
import SettingsNav from '@/components/settings/SettingsNav.vue'

definePageMeta({
  titleKey: 'settings.pageTitle',
  middleware: 'require-auth'
})

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { isLoggedIn } = useAuthSession()
const { data: verificationConfig } = await useVerificationConfig()
// 同好认证属于可选功能：开关未开启或配置请求失败时都不展示入口。
const verificationEnabled = computed(() => verificationConfig.value?.enabled === true)

const redirectToLogin = () => {
  void router.replace({
    path: '/taffy',
    query: { login: '1', return_to: route.fullPath }
  })
}

onMounted(() => {
  if (!isLoggedIn.value) redirectToLogin()
})

watch(isLoggedIn, (loggedIn) => {
  if (!loggedIn) redirectToLogin()
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="settings-shell">
    <div class="settings-shell-layout">
      <SettingsNav />
      <section class="settings-home-content settings-shell-content">
        <header class="settings-home-header">
          <p>Settings</p>
          <h1>{{ t('settings.title') }}</h1>
          <span>{{ t('settings.lead') }}</span>
        </header>

        <div class="settings-entry-grid">
          <NuxtLink
            to="/settings/public-profile"
            class="settings-entry"
          >
            <div class="entry-icon">
              <UserRoundCog :size="22" />
            </div>
            <div>
              <h2>{{ t('settings.nav.publicProfile') }}</h2>
              <p>{{ t('settings.entries.publicProfile') }}</p>
            </div>
          </NuxtLink>

          <NuxtLink
            to="/settings/account"
            class="settings-entry"
          >
            <div class="entry-icon">
              <KeyRound :size="22" />
            </div>
            <div>
              <h2>{{ t('settings.nav.account') }}</h2>
              <p>{{ t('settings.entries.account') }}</p>
            </div>
          </NuxtLink>

          <NuxtLink
            to="/settings/privacy"
            class="settings-entry"
          >
            <div class="entry-icon">
              <LockKeyhole :size="22" />
            </div>
            <div>
              <h2>{{ t('settings.nav.privacy') }}</h2>
              <p>{{ t('settings.entries.privacy') }}</p>
            </div>
          </NuxtLink>

          <NuxtLink
            v-if="verificationEnabled"
            to="/settings/verification"
            class="settings-entry"
          >
            <div class="entry-icon">
              <ShieldCheck :size="22" />
            </div>
            <div>
              <h2>{{ t('settings.nav.verification') }}</h2>
              <p>{{ t('settings.entries.verification') }}</p>
            </div>
          </NuxtLink>
        </div>
      </section>
    </div>
  </main>
</template>

<style scoped>
.settings-home-content {
  min-width: 0;
}

.settings-home-header {
  margin-bottom: 1.25rem;
  padding-bottom: 1.25rem;
  border-bottom: 1px solid var(--nn-line);
}

.settings-home-header p {
  margin: 0 0 0.35rem;
  color: var(--nn-sky);
  font-size: 12px;
  font-weight: 650;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.settings-home-header h1 {
  margin: 0;
  color: var(--nn-text);
  font-size: clamp(1.75rem, 3vw, 2rem);
  font-weight: 650;
  line-height: 1.2;
}

.settings-home-header span {
  display: block;
  margin-top: 0.35rem;
  color: var(--nn-text-muted);
  font-size: 0.94rem;
  line-height: 1.65;
}

.settings-entry-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
}

.settings-entry {
  display: flex;
  align-items: flex-start;
  gap: 0.9rem;
  padding: 1.15rem;
  color: var(--nn-text-soft);
  text-decoration: none;
  background: var(--nn-card);
  border: 1px solid var(--nn-line);
  border-radius: var(--nn-radius-md);
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease;
}

.settings-entry:hover {
  background: var(--nn-card-hover);
  border-color: var(--nn-line-sky);
}

.settings-entry:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

.entry-icon {
  display: grid;
  width: 42px;
  height: 42px;
  flex: 0 0 auto;
  place-items: center;
  color: var(--nn-sky);
  background: rgb(91 206 250 / 12%);
  border-radius: 11px;
}

.settings-entry h2 {
  margin: 0;
  color: var(--nn-text);
  font-size: 1rem;
  font-weight: 600;
}

.settings-entry p {
  margin: 0.35rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.8rem;
  line-height: 1.6;
}

@media (max-width: 900px) {
  .settings-entry-grid {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  .settings-entry {
    transition: none;
  }
}
</style>
