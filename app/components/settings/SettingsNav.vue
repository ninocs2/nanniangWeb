<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { computed, inject } from 'vue'
import { KeyRound, LockKeyhole, ShieldCheck, UserRoundCog } from 'lucide-vue-next'
import { useVerificationConfig } from '@/api/verification'
import { useSystemConfig } from '@/api/system'
import { settingsProfilePreviewKey } from '@/components/settings/profile-preview'

const { t } = useI18n()
const { session } = useAuthSession()
const { data: systemConfig } = useSystemConfig()
const { data: verificationConfig } = useVerificationConfig()
// 同好认证未开启或配置读取失败时，导航项不展示。
const verificationEnabled = computed(() => verificationConfig.value?.enabled === true)
const draft = inject(settingsProfilePreviewKey, null)
const savedUser = computed(() => session.value?.user ?? null)
const defaultAvatar = computed(() => systemConfig.value?.defaultAvatarUrl || '/yuban.png')

const preview = computed(() => {
  if (draft?.value) return draft.value
  const user = savedUser.value
  if (!user) return null
  return {
    userName: user.userName ?? '',
    account: user.account ?? '',
    email: user.email ?? '',
    avatarUrl: user.avatarUrl ?? '',
    bannerUrl: user.defaultUserBannerUrl ?? '',
    bio: user.bio ?? '',
    birthday: user.birthday ?? '',
    sexualOrientation: user.sexualOrientation ?? ''
  }
})

const avatarPreview = computed(() => preview.value?.avatarUrl.trim() || defaultAvatar.value)
const bannerPreview = computed(() => preview.value?.bannerUrl.trim() || '')
</script>

<template>
  <!-- eslint-disable better-tailwindcss/no-unknown-classes -->
  <aside class="settings-side">
    <section
      v-if="preview"
      class="profile-preview"
      :aria-label="t('settings.preview.ariaLabel')"
    >
      <div class="profile-head">
        <div class="profile-banner">
          <img
            v-if="bannerPreview"
            :src="bannerPreview"
            :alt="t('settings.preview.bannerAlt')"
          >
          <span v-else>{{ t('settings.preview.bannerEmpty') }}</span>
        </div>
        <img
          :src="avatarPreview"
          :alt="preview.userName || t('settings.preview.avatarAlt')"
          class="profile-avatar nn-ring"
        >
      </div>
      <div class="profile-identity">
        <h2>{{ preview.userName.trim() || t('settings.preview.nameEmpty') }}</h2>
        <p class="profile-account">
          @{{ preview.account || '—' }}
        </p>
      </div>
      <p class="profile-bio">
        {{ preview.bio.trim() || t('settings.preview.bioEmpty') }}
      </p>
      <dl class="profile-details">
        <div>
          <dt>{{ t('settings.preview.email') }}</dt>
          <dd>{{ preview.email || '—' }}</dd>
        </div>
        <div>
          <dt>{{ t('settings.preview.birthday') }}</dt>
          <dd>{{ preview.birthday || t('settings.preview.notSet') }}</dd>
        </div>
        <div>
          <dt>{{ t('settings.preview.orientation') }}</dt>
          <dd>{{ preview.sexualOrientation || t('settings.preview.notSet') }}</dd>
        </div>
      </dl>
    </section>

    <nav
      class="settings-nav"
      :aria-label="t('settings.nav.ariaLabel')"
    >
      <NuxtLink
        to="/settings/public-profile"
        class="settings-nav-link"
        active-class="active"
      >
        <UserRoundCog :size="18" />
        <span>{{ t('settings.nav.publicProfile') }}</span>
      </NuxtLink>
      <NuxtLink
        to="/settings/account"
        class="settings-nav-link"
        active-class="active"
      >
        <KeyRound :size="18" />
        <span>{{ t('settings.nav.account') }}</span>
      </NuxtLink>
      <NuxtLink
        to="/settings/privacy"
        class="settings-nav-link"
        active-class="active"
      >
        <LockKeyhole :size="18" />
        <span>{{ t('settings.nav.privacy') }}</span>
      </NuxtLink>
      <NuxtLink
        v-if="verificationEnabled"
        to="/settings/verification"
        class="settings-nav-link"
        active-class="active"
      >
        <ShieldCheck :size="18" />
        <span>{{ t('settings.nav.verification') }}</span>
      </NuxtLink>
    </nav>
  </aside>
</template>

<style scoped>
.settings-side {
  display: grid;
  position: sticky;
  top: calc(1.5rem + var(--nn-announcement-height, 0px));
  z-index: 4;
  width: 100%;
  max-width: 280px;
  max-height: calc(100dvh - 3rem - var(--nn-announcement-height, 0px));
  align-self: start;
  align-content: start;
  gap: 0.7rem;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}

.profile-preview {
  padding: 0.9rem;
  overflow: hidden;
  text-align: center;
  background: var(--nn-card);
  border: 1px solid var(--nn-line);
  border-radius: var(--nn-radius-md);
}

.profile-head {
  position: relative;
  margin: -0.9rem -0.9rem 0;
}

.profile-banner {
  display: grid;
  height: 96px;
  overflow: hidden;
  color: var(--nn-text-muted);
  font-size: 0.75rem;
  background: var(--nn-surface);
  border-radius: 16px 16px 0 0;
  place-items: center;
}

.profile-banner img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.profile-banner span {
  padding-bottom: 1.4rem;
}

.profile-avatar {
  position: absolute;
  bottom: 0;
  left: 50%;
  z-index: 1;
  width: 72px;
  height: 72px;
  object-fit: cover;
  border-radius: 50%;
  transform: translate(-50%, 50%);
}

.profile-identity {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 0.4rem;
  min-width: 0;
  margin-top: 2.7rem;
}

.profile-preview h2 {
  min-width: 0;
  margin: 0;
  overflow: hidden;
  color: var(--nn-text);
  font-size: 1rem;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.profile-account {
  flex: none;
  max-width: 46%;
  margin: 0;
  overflow: hidden;
  color: var(--nn-sky);
  font-size: 0.78rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.profile-bio {
  display: -webkit-box;
  margin: 0.75rem 0 0;
  overflow: hidden;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
  line-height: 1.5;
  white-space: pre-wrap;
  -webkit-box-orient: vertical;
  line-clamp: 4;
  -webkit-line-clamp: 4;
}

.profile-details {
  display: grid;
  gap: 0.45rem;
  margin: 0.75rem 0 0;
  padding-top: 0.7rem;
  text-align: left;
  border-top: 1px solid var(--nn-line);
}

.profile-details div {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.6rem;
  min-width: 0;
}

.profile-details dt {
  flex: none;
  color: var(--nn-text-muted);
  font-size: 0.7rem;
  text-align: left;
  white-space: nowrap;
}

.profile-details dd {
  min-width: 0;
  margin: 0;
  overflow: hidden;
  color: var(--nn-text);
  font-size: 0.78rem;
  text-align: right;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.settings-nav {
  display: grid;
  width: 100%;
  align-content: start;
  gap: 0.3rem;
  padding: 0.35rem;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: var(--nn-radius-md);
}

.settings-nav-link {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  justify-content: flex-start;
  gap: 0.55rem;
  padding: 0 1rem;
  color: var(--nn-text-muted);
  font-size: 0.9rem;
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
  border-radius: 10px;
  transition:
    color 0.16s ease,
    background-color 0.16s ease,
    box-shadow 0.16s ease;
}

.settings-nav-link:hover {
  color: var(--nn-text);
  background: var(--nn-surface-hover);
}

.settings-nav-link:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

.settings-nav-link.active {
  color: var(--nn-text);
  background: rgb(91 206 250 / 14%);
  box-shadow: inset 0 0 0 1px var(--nn-line-sky);
}

@media (max-width: 900px) {
  .settings-side {
    display: contents;
    position: static;
    max-width: none;
    height: auto;
    overflow: visible;
  }

  .settings-nav {
    position: sticky;
    top: var(--nn-sticky-top);
    z-index: 4;
    display: flex;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .settings-nav::-webkit-scrollbar {
    display: none;
  }

  .settings-nav-link {
    flex: 1 1 0;
    justify-content: center;
    padding: 0 0.75rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .settings-nav-link {
    transition: none;
  }
}
</style>
