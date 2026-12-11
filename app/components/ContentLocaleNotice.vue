<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
/**
 * 内容语言提示条。
 *
 * 人物志等动态内容由后端按语言返回：没有对应译文时后端回退简体中文原文，
 * 并通过 `translated=false` 明确告知。这里负责把这件事如实告诉用户，
 * 而不是把中文原文当成当前语言内容展示。
 */
const props = withDefaults(defineProps<{
  /** 当前内容是否存在请求语言的译文。 */
  translated: boolean
  /** 后端实际返回的内容语言码。 */
  locale?: string
  /** 缺省提示文案的紧凑样式。 */
  compact?: boolean
}>(), {
  locale: 'zh-CN',
  compact: false
})

const { t } = useI18n()
const show = computed(() => props.translated === false)
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <p
    v-if="show"
    class="content-locale-notice"
    :class="{ 'is-compact': compact }"
    role="note"
  >
    {{ compact ? t('content.noticeShort') : t('content.notice', { language: t(`locale.names.${locale}`) }) }}
  </p>
</template>

<style scoped>
.content-locale-notice {
  display: block;
  padding: 0.55rem 0.8rem;
  margin: 0 0 var(--people-space-3, 0.75rem);
  color: var(--people-text-3, #94a3b8);
  font-size: 0.78rem;
  line-height: 1.6;
  background: color-mix(in srgb, var(--people-accent, #5bcefa) 8%, transparent);
  border: 1px solid color-mix(in srgb, var(--people-accent, #5bcefa) 24%, transparent);
  border-radius: 8px;
}

.content-locale-notice.is-compact {
  padding: 0.2rem 0.45rem;
  margin: 0;
  font-size: 0.7rem;
  border-radius: 6px;
}
</style>
