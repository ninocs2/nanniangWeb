<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
withDefaults(defineProps<{
  show?: boolean
}>(), {
  show: true
})

const { t } = useI18n()
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <Transition name="loading-layer">
    <div
      v-if="show"
      class="loading-layer"
      role="status"
      aria-live="polite"
      :aria-label="t('misc.loading.aria')"
    >
      <div class="loading-mark">
        <img
          class="loading-gif nn-ring"
          src="/picture/Jm.gif"
          alt=""
        >
        <p>{{ t('misc.loading.label') }}</p>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.loading-layer {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: grid;
  place-items: center;
  color: var(--nn-text-soft);
  font-family: var(--font-sans);
  background-color: var(--nn-canvas);
  background-image:
    radial-gradient(32rem 32rem at left top, rgb(91 206 250 / 14%), transparent),
    radial-gradient(30rem 30rem at right top, rgb(245 169 184 / 12%), transparent);
  background-attachment: fixed;
}

.loading-mark {
  display: grid;
  justify-items: center;
  gap: 0.75rem;
}

.loading-gif {
  width: 96px;
  height: 96px;
  object-fit: cover;
  border-radius: 50%;
}

.loading-mark p {
  margin: 0;
  color: var(--nn-text-muted);
  font-size: 13px;
  line-height: 1.4;
}

.loading-layer-enter-active,
.loading-layer-leave-active {
  transition: opacity 0.18s ease;
}

.loading-layer-enter-active .loading-mark,
.loading-layer-leave-active .loading-mark {
  transition:
    opacity 0.18s ease,
    transform 0.18s ease;
}

.loading-layer-enter-from,
.loading-layer-leave-to {
  opacity: 0;
}

.loading-layer-enter-from .loading-mark,
.loading-layer-leave-to .loading-mark {
  opacity: 0;
  transform: translateY(4px);
}

@media (prefers-reduced-motion: reduce) {
  .loading-layer-enter-active,
  .loading-layer-leave-active,
  .loading-layer-enter-active .loading-mark,
  .loading-layer-leave-active .loading-mark {
    transition: none;
  }
}
</style>
