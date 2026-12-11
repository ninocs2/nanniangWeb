<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import type { PeopleCategory } from '@/api/people'

/**
 * 首页分类卡片：封面（16:9）+ 重叠的分类标识 + 名称 / 副标题 / 简介 / 标签。
 *
 * 整卡可点击；卡片内部只用一块封面做视觉分区，其余全部是文字层级，
 * 保证 5 个分类排在一起时尺寸与节奏一致。
 */
const props = defineProps<{
  category: PeopleCategory
}>()

const { t } = useI18n()
const { formatNumber } = useLocaleIntl()

const accent = computed(() => props.category.accentColor?.trim() || '')
const initial = computed(() => props.category.name?.trim().slice(0, 1) || t('category.coverFallbackGlyph'))
const emblem = computed(() => peopleEmblemIcon(props.category.emblem))
const tags = computed(() => props.category.tags.slice(0, 3))
const to = computed(() => `/people/${encodeURIComponent(props.category.slug)}`)

function formatCount(value: number) {
  if (!Number.isFinite(value) || value <= 0) return '0'
  return formatNumber(value, { notation: 'compact', maximumFractionDigits: 1 })
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes, better-tailwindcss/no-concatenated-classes -->
<template>
  <NuxtLink
    :to="to"
    class="people-cat-card"
    :style="accent ? { '--people-accent': accent } : undefined"
    :aria-label="t('category.card.openAria', { name: category.name })"
  >
    <PeopleCover
      variant="card"
      :src="category.coverImageUrl"
      :alt="t('category.coverAlt', { name: category.name })"
      :initial="initial"
      :accent="accent"
      :preview="false"
    >
      <span class="people-cat-count">
        <strong>{{ formatCount(category.personCount) }}</strong>
        {{ t('category.card.personCount') }}
      </span>
    </PeopleCover>

    <div class="people-cat-body">
      <span class="people-cat-emblem">
        <component
          :is="emblem"
          :size="20"
          aria-hidden="true"
        />
      </span>

      <h3 class="people-cat-name">
        {{ category.name }}
      </h3>
      <p
        v-if="category.subtitle"
        class="people-cat-subtitle"
      >
        {{ category.subtitle }}
      </p>
      <p class="people-cat-summary">
        {{ category.summary || t('category.card.emptySummary') }}
      </p>

      <ul
        v-if="tags.length"
        class="people-cat-tags"
        :aria-label="t('category.card.tagsAria')"
      >
        <li
          v-for="tag in tags"
          :key="tag.id"
        >
          <PeopleTag
            :label="tag.name"
            :color="tag.color"
          />
        </li>
      </ul>
    </div>
  </NuxtLink>
</template>

<style scoped>
.people-cat-card {
  position: relative;
  display: flex;
  min-width: 0;
  flex-direction: column;
  overflow: hidden;
  color: var(--people-text);
  text-decoration: none;
  background: var(--people-card);
  border: 1px solid var(--people-line);
  border-radius: var(--people-r-md);
  box-shadow: var(--people-shadow-card);
  transition:
    transform 0.2s var(--people-ease),
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.people-cat-card:hover,
.people-cat-card:focus-visible {
  border-color: var(--people-accent-line);
  box-shadow: var(--people-shadow-lift);
  transform: translateY(-2px);
}

.people-cat-card :deep(.people-cover-image) {
  transition: transform 0.36s var(--people-ease);
}

.people-cat-card:hover :deep(.people-cover-image) {
  transform: scale(1.02);
}

.people-cat-count {
  position: absolute;
  right: var(--people-space-3);
  bottom: var(--people-space-3);
  display: inline-flex;
  align-items: baseline;
  gap: 0.2rem;
  padding: 0.14rem 0.5rem;
  color: rgb(255 255 255 / 78%);
  font-size: 0.7rem;
  background: rgb(6 10 20 / 46%);
  border: 1px solid rgb(255 255 255 / 14%);
  border-radius: var(--people-r-pill);
  backdrop-filter: blur(6px);
}

.people-cat-count strong {
  color: #fff;
  font-size: 0.82rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.people-cat-body {
  position: relative;
  z-index: 1;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--people-space-1);
  padding: 0 var(--people-space-4) var(--people-space-4);
}

.people-cat-emblem {
  display: grid;
  width: 40px;
  height: 40px;
  place-items: center;
  margin-top: calc(var(--people-space-5) * -1);
  margin-bottom: var(--people-space-1);
  color: var(--people-accent);
  background: var(--people-surface);
  border: 2px solid var(--people-bg);
  border-radius: 50%;
}

.people-cat-name {
  margin: 0;
  color: var(--people-text);
  font-size: var(--people-fs-card-title);
  font-weight: 650;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.people-cat-subtitle {
  margin: 0;
  color: var(--people-text-3);
  font-size: var(--people-fs-meta);
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.people-cat-summary {
  display: -webkit-box;
  overflow: hidden;
  margin: var(--people-space-1) 0 0;
  color: var(--people-text-2);
  font-size: 0.845rem;
  line-height: 1.7;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.people-cat-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  padding: 0;
  margin: auto 0 0;
  padding-top: var(--people-space-3);
  list-style: none;
}

.people-cat-tags li {
  min-width: 0;
}
</style>
