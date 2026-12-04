<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  CalendarDays,
  Link2,
  MapPin,
  UserPlus,
  Users
} from 'lucide-vue-next'
import type { PublicUserProfile } from '@/api/users'

const props = defineProps<{
  profile: PublicUserProfile
  defaultAvatarUrl: string
}>()

const bannerFailed = ref(false)
const avatarFailed = ref(false)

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

function formatCount(value: number) {
  if (!Number.isFinite(value) || value <= 0) return '0'
  if (value >= 10000) {
    return new Intl.NumberFormat('zh-CN', {
      notation: 'compact',
      maximumFractionDigits: 1
    }).format(value)
  }
  return new Intl.NumberFormat('zh-CN').format(value)
}

function formatProfileDate(value: string | null, options: Intl.DateTimeFormatOptions) {
  if (!value) return ''
  const date = new Date(value.length === 10 ? `${value}T00:00:00+08:00` : value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('zh-CN', {
    ...options,
    timeZone: 'Asia/Shanghai'
  }).format(date)
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <header class="space-banner">
    <img
      v-if="bannerUrl"
      :src="bannerUrl"
      :alt="`${profile.userName}的空间横幅`"
      class="space-banner-image"
      fetchpriority="high"
      @error="bannerFailed = true"
    >
    <div
      v-else
      class="space-banner-fallback"
      role="img"
      :aria-label="`${profile.userName}的默认空间横幅`"
    />
    <div class="space-banner-shade" />

    <div class="space-banner-content">
      <div class="space-identity">
        <img
          :src="avatarUrl"
          :alt="`${profile.userName}的头像`"
          class="space-avatar"
          @error="avatarFailed = true"
        >
        <div class="space-identity-copy">
          <p class="space-kicker">
            <Link2 :size="14" />
            公开空间
          </p>
          <h1>{{ profile.userName }}</h1>
          <p class="space-account">
            @{{ profile.account }}
          </p>
        </div>
      </div>

      <p class="space-bio">
        {{ profile.bio?.trim() || '这个用户还没有填写个人简介。' }}
      </p>

      <div class="space-facts">
        <span class="space-fact space-location">
          <MapPin :size="15" />
          {{ profile.ipLocation || '未知' }}
        </span>
        <span class="space-stat">
          <Users :size="15" />
          <strong>{{ formatCount(profile.followingCount) }}</strong>
          关注
        </span>
        <span class="space-stat">
          <UserPlus :size="15" />
          <strong>{{ formatCount(profile.followerCount) }}</strong>
          粉丝
        </span>
        <span
          v-if="joinedAt"
          class="space-fact"
        >
          <CalendarDays :size="15" />
          {{ joinedAt }}加入
        </span>
        <span
          v-if="birthday"
          class="space-fact"
        >
          生日 {{ birthday }}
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
  </header>
</template>

<style scoped>
.space-banner {
  position: relative;
  min-height: clamp(300px, 38vh, 430px);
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
  min-height: inherit;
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

@media (max-width: 720px) {
  .space-banner {
    min-height: 340px;
  }

  .space-banner-content {
    min-height: 340px;
    gap: 0.9rem;
    padding: 4.75rem 1rem 1.25rem;
  }

  .space-identity {
    align-items: center;
    gap: 0.8rem;
  }

  .space-avatar {
    width: 80px;
    height: 80px;
    border-width: 3px;
  }

  .space-kicker {
    margin-bottom: 0.25rem;
    font-size: 0.66rem;
  }

  .space-identity h1 {
    font-size: clamp(1.55rem, 8vw, 2rem);
    line-height: 1.12;
    letter-spacing: -0.025em;
  }

  .space-account {
    margin-top: 0.25rem;
    font-size: 0.82rem;
  }

  .space-bio {
    font-size: 0.9rem;
    line-height: 1.7;
  }

  .space-facts {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.45rem;
  }

  .space-fact,
  .space-stat {
    min-width: 0;
    min-height: 38px;
    justify-content: flex-start;
    padding: 0.48rem 0.62rem;
    overflow: hidden;
    font-size: 0.72rem;
    line-height: 1.35;
    border-radius: 11px;
  }

  .space-location {
    grid-column: 1 / -1;
  }
}

@media (max-width: 380px) {
  .space-banner-content {
    padding-inline: 0.8rem;
  }

  .space-avatar {
    width: 72px;
    height: 72px;
  }

  .space-facts {
    gap: 0.35rem;
  }
}
</style>
