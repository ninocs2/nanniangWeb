<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  CalendarDays,
  Eye,
  EyeOff,
  ExternalLink,
  Link2,
  MapPin,
  MessageCircle,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  X
} from 'lucide-vue-next'
import type { PublicUserProfile } from '@/api/users'

const props = defineProps<{
  profile: PublicUserProfile
  defaultAvatarUrl: string
  followerCount?: number
  following?: boolean
  followLoading?: boolean
  canFollow?: boolean
  blocked?: boolean
  blockLoading?: boolean
  canBlock?: boolean
  canChat?: boolean
  chatPath?: string
  /** 当前登录用户未通过同好认证：私聊按钮改为提示 + 前往认证。 */
  chatRequiresVerification?: boolean
  /** 当前访问者是否为登录用户，决定是否提示「完成同好认证后可见更精确属地」。 */
  viewerLoggedIn?: boolean
  canSwitchView?: boolean
  visitorView?: boolean
}>()

const emit = defineEmits<{
  follow: []
  block: []
  switchView: []
}>()

const { t } = useI18n()
const { formatNumber, formatDateTime } = useLocaleIntl()

const bannerFailed = ref(false)
const avatarFailed = ref(false)
const avatarViewerOpen = ref(false)
const chatVerificationNoticeOpen = ref(false)

watch(() => props.profile.defaultUserBannerUrl, () => {
  bannerFailed.value = false
})
watch(() => props.profile.avatarUrl, () => {
  avatarFailed.value = false
})

const bannerUrl = computed(() => (
  bannerFailed.value ? '' : props.profile.defaultUserBannerUrl?.trim() ?? ''
))
const avatarUrl = computed(() => (
  avatarFailed.value
    ? props.defaultAvatarUrl
    : (props.profile.avatarUrl?.trim() || props.defaultAvatarUrl)
))
const joinedAt = computed(() => formatProfileDate(props.profile.createdAt, {
  year: 'numeric',
  month: 'long'
}))
const birthday = computed(() => formatProfileDate(props.profile.birthday, {
  month: 'long',
  day: 'numeric'
}))
const publicFacts = computed(() => (
  props.profile.sexualOrientation?.trim()
    ? [props.profile.sexualOrientation]
    : []
))
const socialLinks = computed(() => (
  Array.isArray(props.profile.socialLinks)
    ? props.profile.socialLinks.filter(link => (
        link
        && (link.provider === 'github'
          || link.provider === 'telegram'
          || link.provider === 'x')
        && typeof link.url === 'string'
        && link.url.startsWith('https://')
      ))
    : []
))
const displayedFollowerCount = computed(() => (
  props.followerCount ?? props.profile.followerCount
))

/** 属地优先用后端拼好的 location，缺失时回退到省级字段。 */
const locationLabel = computed(() => (
  props.profile.location?.trim()
  || props.profile.ipProvince?.trim()
  || t('space.banner.locationHidden')
))

/**
 * 只有「登录访客 + 后端标记属地因同好认证门槛被隐藏」时才提示补认证；
 * 未登录访客直接只显示省级属地，不做任何引导。
 */
const showProtectedLocationHint = computed(() => (
  props.profile.locationProtected === true
  && Boolean(props.profile.ipProvince?.trim())
  && props.viewerLoggedIn === true
))

const communityVerified = computed(() => props.profile.communityVerified === true)

const handleChatClick = () => {
  chatVerificationNoticeOpen.value = true
}

const closeChatVerificationNotice = () => {
  chatVerificationNoticeOpen.value = false
}

watch(() => props.chatRequiresVerification, (required) => {
  if (required !== true) chatVerificationNoticeOpen.value = false
})

function formatCount(value: number) {
  const count = Number(value ?? 0)
  if (!Number.isFinite(count) || count <= 0) return formatNumber(0)
  return count >= 10000
    ? formatNumber(count, { notation: 'compact', maximumFractionDigits: 1 })
    : formatNumber(count)
}

function formatProfileDate(value: string | null, options: Intl.DateTimeFormatOptions) {
  if (!value) return ''
  const date = new Date(value.length === 10 ? `${value}T00:00:00+08:00` : value)
  if (Number.isNaN(date.getTime())) return ''
  return formatDateTime(date, {
    ...options,
    timeZone: 'Asia/Shanghai'
  })
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <header class="space-banner">
    <img
      v-if="bannerUrl"
      :src="bannerUrl"
      :alt="t('space.banner.bannerAlt', { name: profile.userName })"
      class="space-banner-image"
      fetchpriority="high"
      @error="bannerFailed = true"
    >
    <div
      v-else
      class="space-banner-fallback"
      role="img"
      :aria-label="t('space.banner.bannerFallbackAlt', { name: profile.userName })"
    />
    <div class="space-banner-shade" />

    <div class="space-banner-content">
      <div class="space-identity">
        <button
          type="button"
          class="space-avatar-trigger"
          :aria-label="t('space.banner.avatarZoom', { name: profile.userName })"
          @click="avatarViewerOpen = true"
        >
          <img
            :src="avatarUrl"
            :alt="t('space.banner.avatarAlt', { name: profile.userName })"
            class="space-avatar"
            @error="avatarFailed = true"
          >
        </button>
        <div class="space-identity-copy">
          <p class="space-kicker">
            <Link2 :size="14" />
            {{ t('space.banner.kicker') }}
          </p>
          <h1>
            {{ profile.userName }}
            <span
              v-if="communityVerified"
              class="space-verified-badge"
              role="img"
              :aria-label="t('space.banner.verifiedLabel')"
              :title="t('space.banner.verifiedLabel')"
            >
              <ShieldCheck :size="15" />
              {{ t('space.banner.verified') }}
            </span>
          </h1>
          <p class="space-account">
            @{{ profile.account }}
          </p>
        </div>
        <div
          v-if="canChat || canFollow || canBlock || canSwitchView"
          class="space-banner-actions"
        >
          <button
            v-if="canSwitchView"
            type="button"
            class="space-view-button"
            :class="{ active: visitorView }"
            :aria-pressed="visitorView"
            @click="emit('switchView')"
          >
            <EyeOff
              v-if="visitorView"
              :size="16"
            />
            <Eye
              v-else
              :size="16"
            />
            {{ visitorView ? t('space.banner.ownerView') : t('space.banner.visitorView') }}
          </button>
          <button
            v-if="canChat && chatRequiresVerification"
            type="button"
            class="space-chat-button"
            :title="t('space.banner.chatNeedsVerification')"
            @click="handleChatClick"
          >
            <MessageCircle :size="16" />
            {{ t('space.banner.chat') }}
          </button>
          <NuxtLink
            v-else-if="canChat && chatPath"
            :to="chatPath"
            class="space-chat-button"
          >
            <MessageCircle :size="16" />
            {{ t('space.banner.chat') }}
          </NuxtLink>
          <button
            v-if="canFollow"
            type="button"
            class="space-follow-button"
            :class="{ active: following }"
            :disabled="followLoading"
            @click="emit('follow')"
          >
            <UserCheck
              v-if="following"
              :size="16"
            />
            <UserPlus
              v-else
              :size="16"
            />
            {{ followLoading
              ? t('space.processing')
              : (following ? t('space.banner.unfollow') : t('space.banner.follow')) }}
          </button>
          <button
            v-if="canBlock"
            type="button"
            class="space-block-button"
            :class="{ active: blocked }"
            :disabled="blockLoading"
            @click="emit('block')"
          >
            <UserX :size="16" />
            {{ blockLoading
              ? t('space.processing')
              : (blocked ? t('space.banner.unblock') : t('space.banner.block')) }}
          </button>
        </div>
      </div>

      <div
        v-if="canChat && chatRequiresVerification && chatVerificationNoticeOpen"
        class="space-verification-notice"
        role="status"
      >
        <ShieldAlert :size="16" />
        <span>{{ t('space.banner.chatNeedsVerificationNotice') }}</span>
        <NuxtLink
          to="/settings/verification"
          class="space-verification-notice-link"
        >
          {{ t('space.banner.goVerify') }}
        </NuxtLink>
        <button
          type="button"
          class="space-verification-notice-close"
          :aria-label="t('space.banner.closeVerificationNotice')"
          @click="closeChatVerificationNotice"
        >
          <X :size="14" />
        </button>
      </div>

      <p class="space-bio">
        {{ profile.bio?.trim() || t('space.banner.bioEmpty') }}
      </p>

      <div
        v-if="socialLinks.length"
        class="space-social-links"
        :aria-label="t('space.banner.socialLabel')"
      >
        <NuxtLink
          v-for="link in socialLinks"
          :key="link.provider"
          :to="link.url"
          target="_blank"
          rel="noopener noreferrer"
          class="space-social-link"
          :aria-label="t('space.banner.socialLinkLabel', { name: link.label || link.provider })"
        >
          <UIcon
            :name="link.provider === 'github'
              ? 'i-simple-icons-github'
              : link.provider === 'telegram'
                ? 'i-simple-icons-telegram'
                : 'i-simple-icons-x'"
            class="space-social-icon"
          />
          <span>{{ link.label || link.provider }}</span>
          <ExternalLink :size="13" />
        </NuxtLink>
      </div>

      <div class="space-facts">
        <div class="space-location-group">
          <span class="space-fact space-location">
            <MapPin :size="15" />
            {{ locationLabel }}
          </span>
          <small
            v-if="showProtectedLocationHint"
            class="space-location-hint"
          >
            {{ t('space.banner.locationHint') }}
          </small>
        </div>
        <span class="space-stat">
          <Users :size="15" />
          <strong>{{ formatCount(profile.followingCount) }}</strong>
          {{ t('space.banner.statFollowing') }}
        </span>
        <span class="space-stat">
          <UserPlus :size="15" />
          <strong>{{ formatCount(displayedFollowerCount) }}</strong>
          {{ t('space.banner.statFollowers') }}
        </span>
        <span
          v-if="joinedAt"
          class="space-fact"
        >
          <CalendarDays :size="15" />
          {{ t('space.banner.joined', { date: joinedAt }) }}
        </span>
        <span
          v-if="birthday"
          class="space-fact"
        >
          {{ t('space.banner.birthday', { date: birthday }) }}
        </span>
        <span
          v-for="fact in publicFacts"
          :key="fact"
          class="space-fact"
        >
          {{ fact }}
        </span>
      </div>
    </div>

    <MediaLightbox
      v-model:show="avatarViewerOpen"
      :src="avatarUrl"
      media-type="IMAGE"
      :alt="t('space.banner.avatarAlt', { name: profile.userName })"
    />
  </header>
</template>

<style scoped>
.space-banner {
  --space-banner-min-height: clamp(300px, 38vh, 430px);

  position: relative;
  min-height: var(--space-banner-min-height);
  overflow: hidden;
  isolation: isolate;
  background: var(--nn-well);
  border-bottom: 1px solid rgb(148 163 184 / 16%);
}

.space-banner-image,
.space-banner-fallback,
.space-banner-shade {
  position: absolute;
  inset: 0;
}

.space-banner-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.space-banner-fallback {
  background:
    radial-gradient(circle at 18% 18%, rgb(91 206 250 / 34%), transparent 34%),
    radial-gradient(circle at 82% 20%, rgb(245 169 184 / 28%), transparent 30%),
    var(--nn-canvas);
}

.space-banner-shade {
  background:
    linear-gradient(180deg, rgb(3 7 18 / 10%) 0%, rgb(3 7 18 / 38%) 46%, rgb(3 7 18 / 94%) 100%),
    linear-gradient(90deg, rgb(3 7 18 / 52%), transparent 72%);
}

.space-banner-content {
  position: relative;
  z-index: 1;
  display: flex;
  width: min(100%, 1180px);
  min-height: var(--space-banner-min-height);
  flex-direction: column;
  justify-content: flex-end;
  gap: 1rem;
  margin: 0 auto;
  padding: clamp(4.5rem, 10vh, 7rem) clamp(1.2rem, 5vw, 4rem) clamp(1.5rem, 3vh, 2.2rem);
  color: var(--nn-on-media);
}

.space-identity {
  display: flex;
  align-items: center;
  gap: 1.2rem;
}

.space-avatar-trigger {
  display: block;
  flex: 0 0 auto;
  padding: 0;
  cursor: zoom-in;
  background: transparent;
  border: 0;
  border-radius: 50%;
}

.space-avatar-trigger:focus-visible {
  outline: 3px solid var(--nn-sky);
  outline-offset: 3px;
}

.space-avatar {
  width: clamp(92px, 11vw, 128px);
  height: clamp(92px, 11vw, 128px);
  flex: 0 0 auto;
  object-fit: cover;
  border: 2px solid transparent;
  border-radius: 50%;
  background-image: linear-gradient(var(--nn-canvas), var(--nn-canvas)), var(--nn-brand);
  background-origin: border-box;
  background-clip: padding-box, border-box;
  box-shadow: 0 18px 46px rgb(0 0 0 / 42%);
}

.space-identity-copy {
  min-width: 0;
}

.space-banner-actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.45rem;
  margin-left: auto;
}

.space-view-button {
  display: inline-flex;
  min-height: 38px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 0 0.85rem;
  color: var(--nn-text-soft);
  font: inherit;
  font-size: 0.78rem;
  font-weight: 650;
  cursor: pointer;
  background: rgb(15 23 42 / 58%);
  border: 1px solid rgb(255 255 255 / 20%);
  border-radius: 999px;
  backdrop-filter: blur(10px);
}

.space-view-button:hover,
.space-view-button.active {
  color: var(--nn-text);
  background: rgb(91 206 250 / 20%);
  border-color: var(--nn-line-sky);
}

.space-view-button:focus-visible {
  outline: 3px solid var(--nn-sky);
  outline-offset: 3px;
}

.space-chat-button {
  display: inline-flex;
  min-height: 38px;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 0 0.8rem;
  color: var(--nn-sky);
  font-size: 0.78rem;
  font-weight: 650;
  text-decoration: none;
  background: rgb(91 206 250 / 10%);
  border: 1px solid var(--nn-line-sky);
  border-radius: 999px;
}

.space-chat-button:hover {
  color: var(--nn-text);
  background: rgb(91 206 250 / 16%);
}

.space-follow-button {
  display: inline-flex;
  min-height: 38px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 0 0.85rem;
  color: var(--nn-ink);
  font: inherit;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
  background: var(--nn-brand);
  border: 1px solid transparent;
  border-radius: 999px;
  box-shadow: 0 10px 28px rgb(0 0 0 / 28%);
}

.space-follow-button.active {
  color: var(--nn-text);
  background: var(--nn-panel);
  border-color: var(--nn-line-sky);
}

.space-follow-button:disabled {
  cursor: wait;
  opacity: 0.62;
}

.space-follow-button:focus-visible {
  outline: 3px solid var(--nn-sky);
  outline-offset: 3px;
}

.space-block-button {
  display: inline-flex;
  min-height: 38px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 0 0.75rem;
  color: #fca5a5;
  font: inherit;
  font-size: 0.76rem;
  font-weight: 650;
  cursor: pointer;
  background: rgb(239 68 68 / 10%);
  border: 1px solid rgb(248 113 113 / 22%);
  border-radius: 999px;
}

.space-block-button.active {
  color: #fecaca;
  background: rgb(239 68 68 / 18%);
  border-color: rgb(248 113 113 / 36%);
}

.space-block-button:disabled {
  cursor: wait;
  opacity: 0.62;
}

.space-block-button:focus-visible {
  outline: 3px solid #fb7185;
  outline-offset: 3px;
}

.space-kicker {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  margin: 0 0 0.35rem;
  color: var(--nn-sky);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.12em;
}

.space-identity h1 {
  margin: 0;
  font-size: clamp(1.8rem, 4vw, 3.4rem);
  font-weight: 750;
  line-height: 1.05;
  letter-spacing: -0.04em;
  overflow-wrap: anywhere;
  text-wrap: balance;
  text-shadow: 0 3px 24px rgb(0 0 0 / 44%);
}

.space-account {
  margin: 0.45rem 0 0;
  color: rgb(226 232 240 / 84%);
  font-size: clamp(0.92rem, 1.6vw, 1.15rem);
}

.space-verified-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.3rem;
  margin-left: 0.45rem;
  padding: 0.18rem 0.55rem;
  color: var(--nn-sky);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  vertical-align: middle;
  background: rgb(91 206 250 / 16%);
  border: 1px solid var(--nn-line-sky);
  border-radius: 999px;
  filter: drop-shadow(0 2px 10px rgb(0 0 0 / 42%));
}

.space-verification-notice {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0.7rem;
  color: var(--nn-text-soft);
  font-size: 0.78rem;
  background: rgb(91 206 250 / 12%);
  border: 1px solid var(--nn-line-sky);
  border-radius: var(--nn-radius-md);
  backdrop-filter: blur(10px);
}

.space-verification-notice > svg {
  flex: 0 0 auto;
  color: var(--nn-sky);
}

.space-verification-notice-link {
  color: var(--nn-sky);
  font-weight: 650;
  text-decoration: none;
  border-bottom: 1px solid var(--nn-line-sky);
}

.space-verification-notice-link:hover {
  color: var(--nn-text);
}

.space-verification-notice-close {
  display: inline-flex;
  width: 24px;
  height: 24px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  padding: 0;
  margin-left: auto;
  color: var(--nn-text-muted);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 50%;
}

.space-verification-notice-close:hover {
  color: var(--nn-text);
  background: rgb(255 255 255 / 10%);
}

.space-bio {
  max-width: 780px;
  margin: 0;
  color: rgb(248 250 252 / 92%);
  font-size: clamp(0.96rem, 1.6vw, 1.12rem);
  line-height: 1.8;
  overflow-wrap: anywhere;
  white-space: pre-line;
  text-shadow: 0 2px 12px rgb(0 0 0 / 46%);
}

.space-social-links {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.space-social-link {
  display: inline-flex;
  min-height: 34px;
  align-items: center;
  gap: 0.4rem;
  padding: 0 0.7rem;
  color: var(--nn-text-soft);
  font-size: 0.76rem;
  font-weight: 650;
  text-decoration: none;
  background: rgb(255 255 255 / 8%);
  border: 1px solid rgb(255 255 255 / 16%);
  border-radius: 999px;
  backdrop-filter: blur(10px);
  transition:
    color 0.16s ease,
    background-color 0.16s ease,
    border-color 0.16s ease;
}

.space-social-link:hover {
  color: var(--nn-text);
  background: rgb(255 255 255 / 14%);
  border-color: rgb(255 255 255 / 26%);
}

.space-social-icon {
  width: 16px;
  height: 16px;
}

.space-facts {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
}

.space-fact,
.space-stat {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.42rem 0.7rem;
  color: var(--nn-text-soft);
  font-size: 0.78rem;
  background: var(--nn-panel);
  border: 1px solid var(--nn-line);
  border-radius: 999px;
  backdrop-filter: blur(10px);
}

.space-stat {
  color: var(--nn-sky);
}

.space-stat strong {
  color: var(--nn-text);
  font-size: 0.86rem;
}

.space-location {
  color: var(--nn-sky);
}

.space-location-group {
  display: grid;
  justify-items: start;
  gap: 0.28rem;
}

.space-location-hint {
  padding-left: 0.15rem;
  color: var(--nn-text-muted);
  font-size: 0.7rem;
  line-height: 1.4;
  text-shadow: 0 1px 8px rgb(0 0 0 / 46%);
}

@media (max-width: 720px) {
  .space-banner {
    --space-banner-min-height: 300px;
  }

  .space-banner-content {
    gap: 0.75rem;
    padding:
      clamp(2.5rem, 6vh, 3.5rem)
      max(1rem, env(safe-area-inset-left))
      1.15rem
      max(1rem, env(safe-area-inset-right));
  }

  .space-identity {
    align-items: center;
    flex-wrap: wrap;
    gap: 0.7rem;
  }

  .space-avatar {
    width: clamp(72px, 13vw, 88px);
    height: clamp(72px, 13vw, 88px);
    border-width: 3px;
    box-shadow: 0 10px 26px rgb(0 0 0 / 38%);
  }

  .space-identity-copy {
    display: flex;
    flex: 1 1 0;
    flex-wrap: wrap;
    align-items: baseline;
    column-gap: 0.4rem;
    row-gap: 0.28rem;
  }

  .space-identity h1 {
    order: -1;
    flex: 0 0 100%;
    font-size: clamp(1.35rem, 6.4vw, 1.75rem);
    line-height: 1.15;
    letter-spacing: -0.02em;
  }

  .space-kicker {
    margin: 0;
    font-size: 0.7rem;
    letter-spacing: 0.05em;
  }

  .space-account {
    min-width: 0;
    margin: 0;
    font-size: 0.8rem;
    overflow-wrap: anywhere;
  }

  .space-verified-badge {
    margin-left: 0.35rem;
  }

  .space-verification-notice {
    flex-wrap: wrap;
    gap: 0.35rem 0.5rem;
    font-size: 0.74rem;
  }

  .space-location-group {
    max-width: 100%;
  }

  .space-location-hint {
    font-size: 0.68rem;
  }

  .space-banner-actions {
    width: 100%;
    flex-wrap: wrap;
    gap: 0.4rem;
    margin-left: 0;
  }

  .space-view-button,
  .space-chat-button,
  .space-follow-button,
  .space-block-button {
    min-height: 44px;
    padding-inline: 0.8rem;
    font-size: 0.78rem;
    white-space: nowrap;
  }

  .space-block-button {
    margin-left: auto;
  }

  .space-bio {
    font-size: 0.88rem;
    line-height: 1.65;
  }

  .space-social-links {
    gap: 0.4rem;
  }

  .space-social-link {
    min-height: 36px;
    padding-inline: 0.62rem;
    font-size: 0.72rem;
  }

  .space-social-icon {
    width: 14px;
    height: 14px;
  }

  .space-facts {
    align-items: flex-start;
    gap: 0.35rem;
  }

  .space-fact,
  .space-stat {
    min-height: 30px;
    max-width: 100%;
    gap: 0.3rem;
    padding: 0.28rem 0.6rem;
    overflow-wrap: break-word;
    font-size: 0.72rem;
    line-height: 1.35;
    border-radius: 999px;
  }

  .space-facts svg {
    width: 13px;
    height: 13px;
    flex: 0 0 auto;
  }

  .space-stat strong {
    font-size: 0.78rem;
  }
}

@media (max-width: 380px) {
  .space-banner-content {
    padding-inline: 0.85rem;
  }

  .space-avatar {
    width: 64px;
    height: 64px;
  }

  .space-identity h1 {
    font-size: clamp(1.2rem, 7vw, 1.5rem);
  }

  .space-account {
    font-size: 0.76rem;
  }

  .space-view-button,
  .space-chat-button,
  .space-follow-button,
  .space-block-button {
    padding-inline: 0.62rem;
    font-size: 0.72rem;
  }

  .space-facts {
    gap: 0.3rem;
  }
}
</style>
