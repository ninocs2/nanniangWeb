<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import type { Component } from 'vue'

/**
 * 人物志统一头像。
 *
 * 尺寸只允许 sm / md / lg 三档，全部来自设计令牌；
 * 1:1 裁剪 + object-fit: cover，缺失或加载失败时依次回退到
 * 传入的图标（分类标识）与名称首字。
 */
const props = withDefaults(defineProps<{
  src?: string
  name: string
  size?: 'sm' | 'md' | 'lg'
  ring?: boolean
  eager?: boolean
  icon?: Component | null
}>(), {
  src: '',
  size: 'md',
  ring: true,
  eager: false,
  icon: null
})

const failed = ref(false)

watch(() => props.src, () => {
  failed.value = false
})

const showImage = computed(() => Boolean(props.src?.trim()) && !failed.value)
const initial = computed(() => props.name?.trim().slice(0, 1) || '人')
const iconSize = computed(() => (props.size === 'lg' ? 34 : props.size === 'md' ? 24 : 20))
/** 1:1 头像的宽高提示，配合容器固定尺寸避免布局偏移。 */
const pixelSize = computed(() => (props.size === 'lg' ? 110 : props.size === 'md' ? 72 : 64))
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes, better-tailwindcss/no-concatenated-classes -->
<template>
  <span
    class="people-avatar"
    :class="[`is-${size}`, { 'has-ring': ring }]"
  >
    <img
      v-if="showImage"
      :src="src"
      :alt="`${name}的头像`"
      :width="pixelSize"
      :height="pixelSize"
      :loading="eager ? 'eager' : 'lazy'"
      decoding="async"
      @error="failed = true"
    >
    <component
      :is="icon"
      v-else-if="icon"
      :size="iconSize"
      class="people-avatar-icon"
      aria-hidden="true"
    />
    <span
      v-else
      class="people-avatar-initial"
      aria-hidden="true"
    >{{ initial }}</span>
  </span>
</template>

<style scoped>
.people-avatar {
  position: relative;
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  overflow: hidden;
  background: var(--people-surface-2);
  border-radius: 50%;
}

.people-avatar.has-ring {
  border: var(--people-avatar-ring) solid var(--people-bg);
  box-shadow:
    0 0 0 1px var(--people-line-2),
    0 4px 14px rgb(2 6 18 / 32%);
}

.people-avatar.is-lg {
  width: var(--people-avatar-lg);
  height: var(--people-avatar-lg);
}

.people-avatar.is-md {
  width: var(--people-avatar-md);
  height: var(--people-avatar-md);
}

.people-avatar.is-sm {
  width: var(--people-avatar-sm);
  height: var(--people-avatar-sm);
}

.people-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
}

.people-avatar-initial {
  color: color-mix(in srgb, var(--people-accent) 58%, white);
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.02em;
  user-select: none;
}

.people-avatar-icon {
  color: var(--people-accent);
}

.people-avatar.is-lg .people-avatar-initial {
  font-size: 1.9rem;
}

.people-avatar.is-md .people-avatar-initial {
  font-size: 1.35rem;
}

.people-avatar.is-sm .people-avatar-initial {
  font-size: 1.15rem;
}
</style>
