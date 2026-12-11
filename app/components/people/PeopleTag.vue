<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
/**
 * 人物志统一标签。
 *
 * 展示态用 <span>，筛选态用 <button>；颜色只体现在左侧小圆点，
 * 标签底色保持中性，避免页面出现大面积彩色图块。
 */
const props = withDefaults(defineProps<{
  label: string
  count?: number
  color?: string
  as?: 'span' | 'button'
  active?: boolean
  interactive?: boolean
}>(), {
  count: undefined,
  color: '',
  as: 'span',
  active: false,
  interactive: false
})

const emit = defineEmits<{
  click: [event: MouseEvent]
}>()

/** 标签上的人数按当前语言格式化。 */
const { formatNumber } = useLocaleIntl()

const isButton = computed(() => props.as === 'button')
const dotStyle = computed(() => ({
  background: props.color?.trim() || 'var(--people-accent)'
}))

const handleClick = (event: MouseEvent) => {
  if (!isButton.value) return
  emit('click', event)
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes, better-tailwindcss/no-concatenated-classes -->
<template>
  <component
    :is="as"
    class="people-tag"
    :class="{ 'is-active': active, 'is-interactive': interactive }"
    :type="isButton ? 'button' : undefined"
    :aria-pressed="isButton ? Boolean(active) : undefined"
    @click="handleClick"
  >
    <span
      v-if="color || as === 'button'"
      class="people-tag-dot"
      :style="dotStyle"
      aria-hidden="true"
    />
    <span class="people-tag-label">{{ label }}</span>
    <span
      v-if="typeof count === 'number'"
      class="people-tag-count"
    >{{ formatNumber(count) }}</span>
  </component>
</template>

<style scoped>
.people-tag {
  display: inline-flex;
  max-width: 100%;
  align-items: center;
  gap: 0.32rem;
  padding: 0.16rem 0.55rem;
  color: var(--people-text-2);
  font-family: inherit;
  font-size: var(--people-fs-chip);
  line-height: 1.5;
  text-decoration: none;
  background: var(--people-tag-bg);
  border: 1px solid var(--people-tag-line);
  border-radius: var(--people-r-pill);
  transition:
    color 0.16s ease,
    background-color 0.16s ease,
    border-color 0.16s ease;
}

button.people-tag {
  cursor: pointer;
}

.people-tag.is-interactive:hover,
.people-tag.is-interactive:focus-visible {
  color: var(--people-text);
  border-color: var(--people-line-2);
}

.people-tag.is-active {
  color: var(--people-text);
  background: var(--people-accent-soft);
  border-color: var(--people-accent-line);
}

.people-tag-dot {
  width: 5px;
  height: 5px;
  flex: 0 0 auto;
  border-radius: 50%;
}

.people-tag.is-active .people-tag-dot {
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--people-accent) 24%, transparent);
}

.people-tag-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.people-tag-count {
  color: var(--people-text-3);
  font-size: 0.68rem;
  font-variant-numeric: tabular-nums;
}

.people-tag.is-active .people-tag-count {
  color: var(--people-text-2);
}
</style>
