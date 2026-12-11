<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { Search, X } from 'lucide-vue-next'

/**
 * 人物志搜索框。
 *
 * 输入即时更新 v-model，停止输入 320ms 后才提交一次查询，
 * 避免每次按键都改写路由；回车立即提交，清空立即提交空关键字。
 */
const props = withDefaults(defineProps<{
  modelValue: string
  placeholder?: string
  loading?: boolean
  label?: string
}>(), {
  placeholder: '',
  loading: false,
  label: ''
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  'commit': [value: string]
}>()

const { t } = useI18n()

/** 调用方没传 placeholder / label 时回退到人物志模块的默认文案。 */
const placeholderText = computed(() => props.placeholder || t('category.search.placeholder'))
const labelText = computed(() => props.label || t('category.search.label'))

const text = ref(props.modelValue)
let timer: ReturnType<typeof setTimeout> | undefined

watch(() => props.modelValue, (value) => {
  if (value !== text.value) text.value = value
})

const flush = () => {
  if (timer) {
    clearTimeout(timer)
    timer = undefined
  }
  emit('commit', text.value.trim())
}

const onInput = () => {
  emit('update:modelValue', text.value)
  if (timer) clearTimeout(timer)
  timer = setTimeout(flush, 320)
}

const onClear = () => {
  text.value = ''
  emit('update:modelValue', '')
  flush()
}

onUnmounted(() => {
  if (timer) clearTimeout(timer)
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes, better-tailwindcss/no-concatenated-classes -->
<template>
  <div class="people-search">
    <Search
      :size="16"
      class="people-search-icon"
      aria-hidden="true"
    />
    <input
      v-model="text"
      type="search"
      inputmode="search"
      autocomplete="off"
      :placeholder="placeholderText"
      :aria-label="labelText"
      class="people-search-input"
      @input="onInput"
      @keyup.enter="flush"
      @search="flush"
    >
    <span
      v-if="loading"
      class="people-search-loading"
      aria-hidden="true"
    />
    <button
      v-else-if="text"
      type="button"
      class="people-search-clear"
      :aria-label="t('category.search.clear')"
      @click="onClear"
    >
      <X :size="14" />
    </button>
  </div>
</template>

<style scoped>
.people-search {
  display: flex;
  min-width: 0;
  flex: 1 1 15rem;
  align-items: center;
  gap: var(--people-space-2);
  padding: 0 var(--people-space-3);
  background: var(--people-card);
  border: 1px solid var(--people-line);
  border-radius: var(--people-r-sm);
  transition:
    border-color 0.16s ease,
    background-color 0.16s ease;
}

.people-search:hover {
  border-color: var(--people-line-2);
}

.people-search:focus-within {
  background: var(--people-card-hover);
  border-color: var(--people-accent-line);
}

.people-search-icon {
  flex: 0 0 auto;
  color: var(--people-text-3);
}

.people-search:focus-within .people-search-icon {
  color: var(--people-accent);
}

.people-search-input {
  width: 100%;
  min-height: 40px;
  color: var(--people-text);
  font-family: inherit;
  font-size: var(--people-fs-body);
  background: transparent;
  border: 0;
  outline: none;
}

.people-search-input::placeholder {
  color: var(--people-text-3);
}

.people-search-input::-webkit-search-cancel-button,
.people-search-input::-webkit-search-decoration {
  display: none;
}

.people-search-clear {
  display: inline-flex;
  width: 22px;
  height: 22px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  padding: 0;
  color: var(--people-text-3);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 50%;
  transition:
    color 0.16s ease,
    background-color 0.16s ease;
}

.people-search-clear:hover {
  color: var(--people-text);
  background: var(--people-tag-bg);
}

.people-search-loading {
  width: 14px;
  height: 14px;
  flex: 0 0 auto;
  border: 2px solid var(--people-accent-line);
  border-top-color: var(--people-accent);
  border-radius: 50%;
  animation: people-search-spin 0.8s linear infinite;
}

@keyframes people-search-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .people-search-loading {
    animation-duration: 2.4s;
  }
}
</style>
