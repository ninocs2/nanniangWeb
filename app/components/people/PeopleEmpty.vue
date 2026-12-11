<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { FileSearch, TriangleAlert } from 'lucide-vue-next'

/**
 * 人物志统一的空状态 / 错误状态。
 *
 * 空数据与接口失败使用同一套版式，只换图标与文案，避免出现两种风格的中断页。
 */
withDefaults(defineProps<{
  title: string
  description?: string
  actionLabel?: string
  variant?: 'empty' | 'error'
}>(), {
  description: '',
  actionLabel: '',
  variant: 'empty'
})

const emit = defineEmits<{
  action: []
}>()
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes, better-tailwindcss/no-concatenated-classes -->
<template>
  <div
    class="people-state"
    :class="`is-${variant}`"
    :role="variant === 'error' ? 'alert' : 'status'"
  >
    <span class="people-state-icon">
      <TriangleAlert
        v-if="variant === 'error'"
        :size="20"
      />
      <FileSearch
        v-else
        :size="20"
      />
    </span>
    <strong class="people-state-title">{{ title }}</strong>
    <p
      v-if="description"
      class="people-state-desc"
    >
      {{ description }}
    </p>
    <button
      v-if="actionLabel"
      type="button"
      class="people-state-action"
      @click="emit('action')"
    >
      {{ actionLabel }}
    </button>
  </div>
</template>

<style scoped>
.people-state {
  display: grid;
  justify-items: center;
  gap: var(--people-space-2);
  padding: var(--people-space-7) var(--people-space-4);
  text-align: center;
  background: var(--people-card);
  border: 1px dashed var(--people-line);
  border-radius: var(--people-r-md);
}

.people-state-icon {
  display: grid;
  width: 42px;
  height: 42px;
  place-items: center;
  margin-bottom: var(--people-space-1);
  color: var(--people-text-3);
  background: var(--people-tag-bg);
  border-radius: 50%;
}

.people-state.is-error .people-state-icon {
  color: color-mix(in srgb, var(--people-danger) 82%, white);
  background: color-mix(in srgb, var(--people-danger) 12%, transparent);
}

.people-state-title {
  color: var(--people-text);
  font-size: var(--people-fs-card-title);
  font-weight: 650;
}

.people-state-desc {
  max-width: 34ch;
  margin: 0;
  color: var(--people-text-3);
  font-size: var(--people-fs-meta);
  line-height: 1.7;
  overflow-wrap: anywhere;
}

.people-state-action {
  min-height: 34px;
  padding: 0 var(--people-space-4);
  margin-top: var(--people-space-2);
  color: var(--people-text);
  font-family: inherit;
  font-size: var(--people-fs-meta);
  font-weight: 650;
  cursor: pointer;
  background: var(--people-tag-bg);
  border: 1px solid var(--people-line-2);
  border-radius: var(--people-r-pill);
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease;
}

.people-state-action:hover {
  background: var(--people-accent-soft);
  border-color: var(--people-accent-line);
}
</style>
