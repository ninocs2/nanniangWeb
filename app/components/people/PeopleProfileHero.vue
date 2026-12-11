<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  CalendarDays,
  ChevronLeft,
  Github,
  Link2,
  Mail,
  MapPin,
  MessageCircle,
  Send,
  Users
} from 'lucide-vue-next'
import type { PeopleProfileDetail } from '@/api/people'

/**
 * 人物详情页顶部：横幅封面 + 独立陈列的圆形头像 + 名称 / 别名 / 简介 / 档案要素 / 标签。
 *
 * 人物信息全部位于封面下方，不覆盖封面图片；移动端自动改为纵向排布。
 */
const props = defineProps<{
  profile: PeopleProfileDetail
}>()

const { t } = useI18n()

const accent = computed(() => props.profile.categoryAccentColor?.trim() || '')
const initial = computed(() => props.profile.name?.trim().slice(0, 1) || t('profile.avatarFallbackGlyph'))
const categoryPath = computed(() => `/people/${encodeURIComponent(props.profile.categorySlug)}`)

const facts = computed(() => [
  { key: 'category', icon: Link2, label: t('profile.hero.facts.category'), value: props.profile.categoryName },
  { key: 'occupation', icon: Users, label: t('profile.hero.facts.occupation'), value: props.profile.occupation },
  { key: 'origin', icon: MapPin, label: t('profile.hero.facts.origin'), value: props.profile.originPlace },
  { key: 'active', icon: CalendarDays, label: t('profile.hero.facts.active'), value: props.profile.activePeriod }
].filter(item => Boolean(item.value?.trim())))

/** 社交链接：X 用品牌图形，其他平台沿用 lucide 图标。 */
const SOCIAL_FALLBACK_ICONS: Record<string, unknown> = {
  QQ: MessageCircle,
  TELEGRAM: Send,
  GITHUB: Github,
  EMAIL: Mail
}

const socialLinks = computed(() => (props.profile.socialLinks ?? [])
  .filter(link => link?.value?.trim())
  .map(link => ({
    ...link,
    fallbackIcon: SOCIAL_FALLBACK_ICONS[link.type] ?? Link2,
    labelText: link.label?.trim() || link.type
  })))

const copiedValue = ref('')

const copyValue = async (value: string) => {
  try {
    await navigator.clipboard.writeText(value)
    copiedValue.value = value
    setTimeout(() => {
      if (copiedValue.value === value) copiedValue.value = ''
    }, 1800)
  } catch {
    copiedValue.value = ''
  }
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes, better-tailwindcss/no-concatenated-classes -->
<template>
  <header
    class="people-profile-hero"
    :style="accent ? { '--people-accent': accent } : undefined"
  >
    <PeopleCover
      variant="hero"
      :src="profile.coverImageUrl"
      :alt="t('profile.hero.coverAlt', { name: profile.name })"
      :initial="initial"
      :accent="accent"
      :scrim="false"
      eager
    />

    <div class="people-profile-hero-head">
      <PeopleAvatar
        class="people-profile-hero-avatar"
        :src="profile.avatarUrl"
        :name="profile.name"
        size="lg"
        eager
      />

      <div class="people-profile-hero-copy">
        <nav
          class="people-crumb"
          :aria-label="t('profile.hero.crumbAria')"
        >
          <NuxtLink to="/people">{{ t('profile.hero.crumbRoot') }}</NuxtLink>
          <span aria-hidden="true">/</span>
          <NuxtLink :to="categoryPath">{{ profile.categoryName }}</NuxtLink>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{{ profile.name }}</span>
        </nav>

        <div class="people-profile-hero-title">
          <h1 class="people-page-title">
            {{ profile.name }}
          </h1>
          <span
            v-if="profile.aliasName"
            class="people-profile-hero-alias"
          >{{ profile.aliasName }}</span>
        </div>

        <p
          v-if="profile.headline"
          class="people-profile-hero-headline"
        >
          {{ profile.headline }}
        </p>
      </div>

      <NuxtLink
        :to="categoryPath"
        class="people-profile-hero-back"
      >
        <ChevronLeft :size="14" />
        {{ t('profile.hero.backToCategory') }}
      </NuxtLink>
    </div>

    <dl
      v-if="facts.length"
      class="people-profile-hero-facts"
    >
      <div
        v-for="fact in facts"
        :key="fact.key"
      >
        <dt>
          <component
            :is="fact.icon"
            :size="13"
            aria-hidden="true"
          />
          {{ fact.label }}
        </dt>
        <dd>{{ fact.value }}</dd>
      </div>
    </dl>

    <ul
      v-if="profile.tags.length"
      class="people-profile-hero-tags"
      :aria-label="t('profile.hero.tagsAria')"
    >
      <li
        v-for="tag in profile.tags"
        :key="tag.id"
      >
        <PeopleTag
          :label="tag.name"
          :color="tag.color"
        />
      </li>
    </ul>

    <ul
      v-if="socialLinks.length"
      class="people-profile-hero-social"
      :aria-label="t('profile.hero.socialAria')"
    >
      <li
        v-for="link in socialLinks"
        :key="`${link.type}-${link.value}`"
      >
        <a
          v-if="link.url"
          class="people-social-chip"
          :href="link.url"
          target="_blank"
          rel="noopener noreferrer nofollow"
          :title="t('profile.hero.socialLabel', { label: link.labelText, value: link.value })"
          :aria-label="t('profile.hero.socialLabel', { label: link.labelText, value: link.value })"
        >
          <svg
            v-if="link.type === 'X'"
            class="people-social-chip-icon"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
          </svg>
          <component
            :is="link.fallbackIcon"
            v-else
            :size="13"
            aria-hidden="true"
          />
          <span class="people-social-chip-value">{{ link.value }}</span>
        </a>
        <button
          v-else
          type="button"
          class="people-social-chip"
          :title="t('profile.hero.socialCopyTitle', { label: link.labelText, value: link.value })"
          :aria-label="t('profile.hero.socialCopyAria', { label: link.labelText, value: link.value })"
          @click="copyValue(link.value)"
        >
          <svg
            v-if="link.type === 'X'"
            class="people-social-chip-icon"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
          </svg>
          <component
            :is="link.fallbackIcon"
            v-else
            :size="13"
            aria-hidden="true"
          />
          <span class="people-social-chip-value">{{ link.value }}</span>
          <span
            v-if="copiedValue === link.value"
            class="people-social-chip-hint"
          >{{ t('profile.hero.copied') }}</span>
        </button>
      </li>
    </ul>
  </header>
</template>

<style scoped>
.people-profile-hero {
  display: flex;
  flex-direction: column;
  gap: var(--people-space-3);
}

.people-profile-hero-head {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: flex-start;
  gap: var(--people-space-4);
}

.people-profile-hero-copy {
  min-width: 0;
  flex: 1 1 auto;
  padding-top: var(--people-space-1);
}

.people-crumb {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.3rem;
  margin-bottom: var(--people-space-1);
  color: var(--people-text-3);
  font-size: var(--people-fs-meta);
}

.people-crumb a {
  color: var(--people-text-2);
  text-decoration: none;
  transition: color 0.16s ease;
}

.people-crumb a:hover {
  color: var(--people-accent);
}

.people-crumb span[aria-current] {
  overflow: hidden;
  max-width: 16rem;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--people-text-3);
}

.people-profile-hero-title {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.2rem var(--people-space-3);
}

.people-profile-hero-title .people-page-title {
  font-size: var(--people-fs-hero-title);
}

.people-profile-hero-alias {
  color: var(--people-text-3);
  font-size: var(--people-fs-meta);
}

.people-profile-hero-headline {
  margin: var(--people-space-1) 0 0;
  color: var(--people-text-2);
  font-size: var(--people-fs-body);
  line-height: 1.7;
  overflow-wrap: anywhere;
}

.people-profile-hero-back {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.15rem;
  padding: 0.28rem 0.6rem;
  margin-left: auto;
  color: var(--people-text-2);
  font-size: var(--people-fs-meta);
  text-decoration: none;
  border: 1px solid var(--people-line);
  border-radius: var(--people-r-pill);
  transition:
    color 0.16s ease,
    background-color 0.16s ease,
    border-color 0.16s ease;
}

.people-profile-hero-back:hover {
  color: var(--people-text);
  background: var(--people-tag-bg);
  border-color: var(--people-line-2);
}

.people-profile-hero-facts {
  display: flex;
  flex-wrap: wrap;
  gap: var(--people-space-2) var(--people-space-5);
  margin: 0;
}

.people-profile-hero-facts > div {
  display: flex;
  min-width: 0;
  align-items: baseline;
  gap: 0.35rem;
}

.people-profile-hero-facts dt {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  color: var(--people-text-3);
  font-size: 0.72rem;
  white-space: nowrap;
}

.people-profile-hero-facts dd {
  overflow: hidden;
  margin: 0;
  color: var(--people-text-2);
  font-size: 0.8rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.people-profile-hero-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  padding: 0;
  margin: 0;
  list-style: none;
}

.people-profile-hero-tags li {
  min-width: 0;
}

/* ---------- 社交账号 ---------- */

.people-profile-hero-social {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  padding: 0;
  margin: 0;
  list-style: none;
}

.people-social-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.28rem 0.6rem;
  color: var(--people-text-2);
  font: inherit;
  font-size: 0.76rem;
  line-height: 1.4;
  text-decoration: none;
  cursor: pointer;
  background: var(--people-tag-bg);
  border: 1px solid var(--people-line);
  border-radius: var(--people-r-pill);
  transition: color 0.16s ease, border-color 0.16s ease, background 0.16s ease;
}

.people-social-chip:hover {
  color: var(--people-text);
  background: var(--people-accent-soft);
  border-color: var(--people-accent-line);
}

.people-social-chip-value {
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}

.people-social-chip-icon {
  flex: none;
  width: 0.85rem;
  height: 0.85rem;
  color: var(--people-text-3);
}

.people-social-chip:hover .people-social-chip-icon {
  color: var(--people-accent);
}

.people-social-chip-hint {
  color: var(--people-ok);
  font-size: 0.68rem;
}

@media (max-width: 900px) {
  .people-profile-hero-head {
    flex-wrap: wrap;
    gap: var(--people-space-3);
  }

  .people-profile-hero-back {
    order: 3;
  }
}

@media (max-width: 640px) {
  .people-profile-hero-head {
    align-items: flex-start;
  }

  .people-profile-hero-copy {
    flex: 1 1 12rem;
  }

  .people-profile-hero-back {
    position: absolute;
    top: 0;
    right: 0;
    margin-left: 0;
  }

  .people-profile-hero-title {
    gap: 0.15rem var(--people-space-2);
  }
}
</style>
