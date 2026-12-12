<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
/* eslint-disable better-tailwindcss/no-unknown-classes */
withDefaults(defineProps<{
  show?: boolean
  radius?: string
}>(), {
  show: false,
  radius: 'inherit'
})
</script>

<template>
  <Transition name="media-skeleton-fade">
    <span
      v-if="show"
      class="nn-skeleton media-skeleton-overlay"
      :style="{ borderRadius: radius }"
      aria-hidden="true"
    />
  </Transition>
</template>
