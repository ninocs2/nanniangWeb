<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import type { PeopleCategory } from '@/api/people'

/**
 * 分类页顶部：横幅封面 + 压在下沿的分类头像 + 名称 / 简介 / 统计 / 标签。
 *
 * 头像只通过负 margin 上移压住封面，文字区完全在封面下沿之下，
 * 因此任何尺寸下都不会出现「名称被封面盖住」的问题。
 */
const props = defineProps<{
  category: PeopleCategory
}>()

const { t } = useI18n()
const { formatNumber } = useLocaleIntl()

const accent = computed(() => props.category.accentColor?.trim() || '')
const initial = computed(() => props.category.name?.trim().slice(0, 1) || t('category.coverFallbackGlyph'))
const emblem = computed(() => peopleEmblemIcon(props.category.emblem))
const description = computed(() => props.category.description?.trim() || props.category.summary?.trim() || '')

const stats = computed(() => [
  { label: t('category.hero.stats.persons'), value: props.category.personCount },
  { label: t('category.hero.stats.events'), value: props.category.eventCount },
  { label: t('category.hero.stats.tags'), value: props.category.tags.length }
])

function formatCount(value: number) {
  if (!Number.isFinite(value) || value <= 0) return '0'
  return formatNumber(value)
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes, better-tailwindcss/no-concatenated-classes -->
<template>
  <header
    class="people-cat-hero"
    :style="accent ? { '--people-accent': accent } : undefined"
  >
    <PeopleCover
      variant="hero"
      :src="category.coverImageUrl"
      :alt="t('category.coverAlt', { name: category.name })"
      :initial="initial"
      :accent="accent"
      :preview="false"
      eager
    />

    <div class="people-cat-hero-head">
      <PeopleAvatar
        class="people-cat-hero-avatar"
        :src="category.avatarImageUrl"
        :icon="emblem"
        :name="category.name"
        size="lg"
        :preview="false"
        eager
      />

      <div class="people-cat-hero-copy">
        <nav
          class="people-crumb"
          :aria-label="t('category.breadcrumb.aria')"
        >
          <NuxtLink to="/people">{{ t('category.breadcrumb.root') }}</NuxtLink>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{{ category.name }}</span>
        </nav>

        <h1 class="people-page-title">
          {{ category.name }}
        </h1>

        <p
          v-if="category.subtitle"
          class="people-cat-hero-subtitle"
        >
          {{ category.subtitle }}
        </p>

        <dl class="people-cat-hero-stats">
          <div
            v-for="item in stats"
            :key="item.label"
          >
            <dt>{{ item.label }}</dt>
            <dd>{{ formatCount(item.value) }}</dd>
          </div>
        </dl>
      </div>
    </div>

    <p
      v-if="description"
      class="people-cat-hero-desc"
    >
      {{ description }}
    </p>

    <ul
      v-if="category.tags.length"
      class="people-cat-hero-tags"
      :aria-label="t('category.hero.tagsAria')"
    >
      <li
        v-for="tag in category.tags"
        :key="tag.id"
      >
        <PeopleTag
          :label="tag.name"
          :count="tag.personCount"
          :color="tag.color"
        />
      </li>
    </ul>
  </header>
</template>

<style scoped>
.people-cat-hero {
  display: flex;
  flex-direction: column;
  gap: var(--people-space-3);
}

.people-cat-hero-head {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: flex-start;
  gap: var(--people-space-4);
}

.people-cat-hero-avatar {
  margin-top: calc(var(--people-avatar-lg) / -2);
}

.people-cat-hero-copy {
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
  max-width: 18rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.people-cat-hero-copy .people-page-title {
  font-size: var(--people-fs-hero-title);
}

.people-cat-hero-subtitle {
  margin: var(--people-space-1) 0 0;
  color: var(--people-text-2);
  font-size: var(--people-fs-body);
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.people-cat-hero-stats {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.3rem var(--people-space-4);
  margin: var(--people-space-2) 0 0;
  padding: 0;
}

.people-cat-hero-stats > div {
  display: flex;
  align-items: baseline;
  gap: 0.3rem;
}

.people-cat-hero-stats dt {
  color: var(--people-text-3);
  font-size: 0.72rem;
  letter-spacing: 0.02em;
  white-space: nowrap;
}

.people-cat-hero-stats dd {
  margin: 0;
  color: var(--people-text);
  font-size: 0.88rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
}

.people-cat-hero-desc {
  max-width: 68ch;
  margin: 0;
  color: var(--people-text-2);
  font-size: var(--people-fs-body);
  line-height: 1.85;
  overflow-wrap: anywhere;
}

.people-cat-hero-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  padding: 0;
  margin: 0;
  list-style: none;
}

.people-cat-hero-tags li {
  min-width: 0;
}

@media (max-width: 900px) {
  .people-cat-hero-head {
    flex-wrap: wrap;
    gap: var(--people-space-3);
  }
}
</style>
