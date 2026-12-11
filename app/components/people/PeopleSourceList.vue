<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { ArrowUpRight, FileText } from 'lucide-vue-next'
import type { PeopleEventSource } from '@/api/people'

/**
 * 来源列表：一行一条，用分割线分组，不用卡片，避免参考区过度堆砌。
 */
const props = withDefaults(defineProps<{
  sources: PeopleEventSource[]
  showEventTitle?: boolean
}>(), {
  showEventTitle: false
})

const { t } = useI18n()
const { formatDate } = useLocaleIntl()

/** 发布日期按当前语言渲染；后端只给 ISO 日期，不参与翻译。 */
function resolveDateLabel(value: string | null) {
  if (!value) return ''
  const date = new Date(value.length === 10 ? `${value}T00:00:00+08:00` : value)
  if (Number.isNaN(date.getTime())) return ''
  return formatDate(date, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Shanghai'
  })
}

const items = computed(() => props.sources.map(source => ({
  ...source,
  dateLabel: resolveDateLabel(source.publishedOn),
  href: source.url?.trim() || source.archivedUrl?.trim() || ''
})))
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes, better-tailwindcss/no-concatenated-classes -->
<template>
  <ul
    v-if="items.length"
    class="people-sources"
  >
    <li
      v-for="source in items"
      :key="source.id"
      class="people-source"
    >
      <component
        :is="source.href ? 'a' : 'div'"
        :href="source.href || undefined"
        :target="source.href ? '_blank' : undefined"
        :rel="source.href ? 'noopener noreferrer' : undefined"
        class="people-source-main"
      >
        <FileText
          :size="14"
          class="people-source-icon"
          aria-hidden="true"
        />
        <span class="people-source-copy">
          <span class="people-source-title">{{ source.title }}</span>
          <span
            v-if="showEventTitle && source.eventTitle"
            class="people-source-event"
          >{{ t('profile.source.eventFrom', { title: source.eventTitle }) }}</span>
          <span class="people-source-meta">
            {{ source.sourceTypeLabel }}<template v-if="source.publisher"> · {{ source.publisher }}</template><template v-if="source.dateLabel"> · {{ source.dateLabel }}</template>
          </span>
        </span>
        <ArrowUpRight
          v-if="source.href"
          :size="13"
          class="people-source-arrow"
          aria-hidden="true"
        />
      </component>
      <p
        v-if="source.note"
        class="people-source-note"
      >
        {{ source.note }}
      </p>
    </li>
  </ul>
</template>

<style scoped>
.people-sources {
  padding: 0;
  margin: 0;
  list-style: none;
}

.people-source {
  padding: var(--people-space-2) 0;
  border-top: 1px solid var(--people-line);
}

.people-source:first-child {
  padding-top: 0;
  border-top: 0;
}

.people-source-main {
  display: flex;
  align-items: flex-start;
  gap: var(--people-space-2);
  color: var(--people-text-2);
  text-decoration: none;
}

a.people-source-main:hover .people-source-title {
  color: var(--people-accent);
}

.people-source-icon {
  flex: 0 0 auto;
  margin-top: 0.18rem;
  color: var(--people-text-3);
}

.people-source-copy {
  display: grid;
  min-width: 0;
  gap: 0.1rem;
}

.people-source-title {
  color: var(--people-text);
  font-size: 0.82rem;
  font-weight: 600;
  line-height: 1.5;
  overflow-wrap: anywhere;
  transition: color 0.16s ease;
}

.people-source-event {
  color: var(--people-text-3);
  font-size: 0.72rem;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.people-source-meta {
  color: var(--people-text-3);
  font-size: 0.7rem;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.people-source-arrow {
  flex: 0 0 auto;
  margin-top: 0.2rem;
  margin-left: auto;
  color: var(--people-text-3);
}

.people-source-note {
  margin: 0.25rem 0 0 1.4rem;
  color: var(--people-text-3);
  font-size: 0.72rem;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
</style>
