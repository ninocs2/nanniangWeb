<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { useSystemConfig } from '~/api/system'

definePageMeta({
  title: '社区-聚集地'
})

const description = '查看全国用户人数的省级、市级和县级分布。'

const { data: config } = await useSystemConfig()

useSeoMeta({
  description,
  ogDescription: description
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="map-page">
    <div class="map-layout">
      <ClientOnly>
        <AMapCountyMap
          :amap-key="config.amapKey"
          :amap-security-code="config.amapSecurityCode"
        />
        <template #fallback>
          <div class="map-fallback">
            正在加载高德地图…
          </div>
        </template>
      </ClientOnly>
    </div>
  </main>
</template>

<style scoped>
.map-page {
  min-height: 100vh;
  min-height: 100dvh;
  color: var(--nn-text-soft);
}

.map-layout {
  width: min(100%, 1200px);
  margin: 0 auto;
}

@media (max-width: 720px) {
  .map-page {
    padding: 1rem;
  }
}
</style>
