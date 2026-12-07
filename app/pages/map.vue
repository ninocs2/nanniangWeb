<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { useSystemConfig } from '~/api/system'

definePageMeta({
  title: '社区-聚集地'
})

const description = '按用户主动公开的经纬度查看聚集地精确点位和人数。'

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
        <UserLocationMap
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
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  min-height: calc(100dvh - var(--nn-announcement-height, 0px));
  padding: 1rem 1.25rem 1.25rem;
  overflow: visible;
  color: var(--nn-text-soft);
}

.map-layout {
  display: flex;
  flex: 1;
  flex-direction: column;
  width: 100%;
  min-height: 0;
}

.map-layout :deep(.user-map),
.map-fallback {
  flex: 1;
  min-height: 0;
}

.map-fallback {
  display: grid;
  color: var(--nn-text-muted);
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: var(--nn-radius-md);
  place-items: center;
}

@media (max-width: 900px) {
  .map-page {
    min-height: calc(100dvh - var(--nn-chrome-top) - 56px - env(safe-area-inset-bottom) - var(--nn-announcement-height, 0px));
    padding: 0.85rem 0.85rem 1rem;
  }

  .map-layout {
    min-height: 520px;
  }
}
</style>
