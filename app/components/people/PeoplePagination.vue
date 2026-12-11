<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'

/**
 * 人物志分页控件。
 *
 * 页数较少时全部展开，超过 7 页时折叠中间页，始终保留首末页。
 */
const props = defineProps<{
  page: number
  totalPages: number
  hasPrevious: boolean
  hasNext: boolean
}>()

const emit = defineEmits<{
  change: [page: number]
}>()

const { t } = useI18n()

const items = computed<Array<number | 'gap'>>(() => {
  const last = props.totalPages
  if (last <= 1) return []
  const current = Math.min(Math.max(props.page, 1), last)
  if (last <= 7) return Array.from({ length: last }, (_, index) => index + 1)
  const result: Array<number | 'gap'> = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(last - 1, current + 1)
  if (start > 2) result.push('gap')
  for (let page = start; page <= end; page += 1) result.push(page)
  if (end < last - 1) result.push('gap')
  result.push(last)
  return result
})

const go = (page: number) => {
  if (page < 1 || page > props.totalPages || page === props.page) return
  emit('change', page)
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes, better-tailwindcss/no-concatenated-classes -->
<template>
  <nav
    v-if="items.length"
    class="people-pagination"
    :aria-label="t('category.pagination.aria')"
  >
    <button
      type="button"
      class="people-pagination-step"
      :disabled="!hasPrevious"
      :aria-label="t('category.pagination.previous')"
      @click="go(page - 1)"
    >
      <ChevronLeft :size="16" />
    </button>

    <template
      v-for="(item, index) in items"
      :key="`${item}-${index}`"
    >
      <span
        v-if="item === 'gap'"
        class="people-pagination-gap"
        aria-hidden="true"
      >…</span>
      <button
        v-else
        type="button"
        class="people-pagination-page"
        :class="{ 'is-current': item === page }"
        :aria-label="t('category.pagination.page', { page: item })"
        :aria-current="item === page ? 'page' : undefined"
        @click="go(item)"
      >
        {{ item }}
      </button>
    </template>

    <button
      type="button"
      class="people-pagination-step"
      :disabled="!hasNext"
      :aria-label="t('category.pagination.next')"
      @click="go(page + 1)"
    >
      <ChevronRight :size="16" />
    </button>
  </nav>
</template>

<style scoped>
.people-pagination {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: var(--people-space-1);
  margin-top: var(--people-space-6);
}

.people-pagination-page,
.people-pagination-step {
  display: inline-flex;
  min-width: 34px;
  height: 34px;
  align-items: center;
  justify-content: center;
  padding: 0 var(--people-space-2);
  color: var(--people-text-2);
  font-family: inherit;
  font-size: var(--people-fs-meta);
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--people-r-sm);
  transition:
    color 0.16s ease,
    background-color 0.16s ease,
    border-color 0.16s ease;
}

.people-pagination-page:hover,
.people-pagination-step:hover:not(:disabled) {
  color: var(--people-text);
  background: var(--people-tag-bg);
  border-color: var(--people-line);
}

.people-pagination-page.is-current {
  color: var(--people-accent-ink);
  font-weight: 700;
  background: var(--people-accent);
  border-color: transparent;
}

.people-pagination-step:disabled {
  cursor: not-allowed;
  opacity: 0.36;
}

.people-pagination-gap {
  display: inline-flex;
  min-width: 18px;
  align-items: center;
  justify-content: center;
  color: var(--people-text-3);
  font-size: var(--people-fs-meta);
}
</style>
