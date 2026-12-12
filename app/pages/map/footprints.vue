<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
/* eslint-disable better-tailwindcss/no-unknown-classes */
definePageMeta({
  titleKey: 'map.footprints.title',
  middleware: 'require-auth'
})

const { t } = useI18n()

useSeoMeta({
  description: () => t('map.footprints.description'),
  ogDescription: () => t('map.footprints.description')
})
</script>

<template>
  <main class="footprints-page">
    <MapFootprintsView />
  </main>
</template>

<style scoped>
.footprints-page {
  min-height: calc(100vh - var(--nn-announcement-height, 0px));
  min-height: calc(100dvh - var(--nn-announcement-height, 0px));
  color: var(--nn-text-soft);
}

@media (max-width: 900px) {
  .footprints-page {
    min-height: calc(
      100dvh - var(--nn-chrome-top) - 56px - env(safe-area-inset-bottom) -
      var(--nn-announcement-height, 0px)
    );
  }
}
</style>
