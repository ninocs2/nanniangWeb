<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import type { PeoplePersonCard } from '@/api/people'

/**
 * 分类页人物卡片。
 *
 * 结构固定为「16:9 封面 + 独立陈列的头像 + 名称 / 简介 / 标签 / 收录时间」，
 * 所有卡片高度一致，长文本按行数截断，不会撑破网格。
 */
const props = withDefaults(defineProps<{
  person: PeoplePersonCard
  priority?: boolean
}>(), {
  priority: false
})

const { t } = useI18n()
const { formatDate } = useLocaleIntl()

const accent = computed(() => props.person.categoryAccentColor?.trim() || '')
const initial = computed(() => props.person.name?.trim().slice(0, 1) || t('profile.avatarFallbackGlyph'))
const to = computed(() => (
  `/people/${encodeURIComponent(props.person.categorySlug)}/${encodeURIComponent(props.person.slug)}`
))
const tags = computed(() => props.person.tags.slice(0, 2))
/** 收录日期按当前语言渲染，后端只给 ISO 日期，不参与翻译。 */
const publishedLabel = computed(() => {
  const value = props.person.publishedAt
  if (!value) return ''
  const date = new Date(value.length === 10 ? `${value}T00:00:00+08:00` : value)
  if (Number.isNaN(date.getTime())) return ''
  return formatDate(date, {
    year: 'numeric',
    month: '2-digit',
    timeZone: 'Asia/Shanghai'
  })
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes, better-tailwindcss/no-concatenated-classes -->
<template>
  <NuxtLink
    :to="to"
    class="people-card"
    :style="accent ? { '--people-accent': accent } : undefined"
    :aria-label="t('profile.card.openAria', { name: person.name })"
  >
    <PeopleCover
      variant="card"
      :src="person.coverImageUrl"
      :alt="t('profile.card.coverAlt', { name: person.name })"
      :initial="initial"
      :accent="accent"
      :scrim="false"
      :preview="false"
    >
      <span
        v-if="person.featured"
        class="people-card-flag"
      >{{ t('profile.card.featured') }}</span>
    </PeopleCover>

    <div class="people-card-body">
      <div class="people-card-head">
        <PeopleAvatar
          class="people-card-avatar"
          :src="person.avatarUrl"
          :name="person.name"
          :eager="priority"
          size="sm"
        />
        <div class="people-card-names">
          <h3 :title="person.name">
            {{ person.name }}
          </h3>
          <p v-if="person.aliasName">
            {{ person.aliasName }}
          </p>
        </div>
      </div>

      <p
        v-if="person.headline"
        class="people-card-headline"
      >
        {{ person.headline }}
      </p>

      <ul
        v-if="tags.length"
        class="people-card-tags"
        :aria-label="t('profile.card.tagsAria')"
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

      <footer class="people-card-meta">
        <span class="people-card-occupation">{{ person.occupation || person.categoryName }}</span>
        <span
          v-if="publishedLabel"
          class="people-card-date"
        >{{ t('profile.card.collectedOn', { date: publishedLabel }) }}</span>
      </footer>
    </div>
  </NuxtLink>
</template>

<style scoped>
.people-card {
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

.people-card:hover,
.people-card:focus-visible {
  border-color: var(--people-accent-line);
  box-shadow: var(--people-shadow-lift);
  transform: translateY(-2px);
}

.people-card :deep(.people-cover-image) {
  transition: transform 0.36s var(--people-ease);
}

.people-card:hover :deep(.people-cover-image) {
  transform: scale(1.02);
}

.people-card-flag {
  position: absolute;
  top: var(--people-space-2);
  right: var(--people-space-2);
  padding: 0.1rem 0.45rem;
  color: var(--people-accent-ink);
  font-size: 0.68rem;
  font-weight: 700;
  background: var(--people-accent);
  border-radius: var(--people-r-pill);
}

.people-card-body {
  position: relative;
  z-index: 1;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--people-space-2);
  padding: var(--people-space-3) var(--people-space-4);
}

.people-card-head {
  display: flex;
  align-items: center;
  gap: var(--people-space-3);
}

.people-card-names {
  min-width: 0;
  padding-bottom: 0.2rem;
}

.people-card-names h3 {
  overflow: hidden;
  margin: 0;
  color: var(--people-text);
  font-size: var(--people-fs-card-title);
  font-weight: 650;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.people-card-names p {
  overflow: hidden;
  margin: 0.1rem 0 0;
  color: var(--people-text-3);
  font-size: 0.72rem;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.people-card-headline {
  display: -webkit-box;
  overflow: hidden;
  margin: 0;
  color: var(--people-text-2);
  font-size: 0.845rem;
  line-height: 1.65;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.people-card-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  padding: 0;
  margin: 0;
  list-style: none;
}

.people-card-tags li {
  min-width: 0;
}

.people-card-meta {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--people-space-2);
  padding-top: var(--people-space-2);
  margin-top: auto;
  color: var(--people-text-3);
  font-size: 0.72rem;
  border-top: 1px solid var(--people-line);
}

.people-card-occupation {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.people-card-date {
  flex: 0 0 auto;
  font-variant-numeric: tabular-nums;
}
</style>
