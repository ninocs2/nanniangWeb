<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { useSystemConfig } from '~/api/system'

const { t } = useI18n()

definePageMeta({
  titleKey: 'map.pageTitle'
})

const { data: config } = await useSystemConfig()

useSeoMeta({
  description: () => t('map.description'),
  ogDescription: () => t('map.description')
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="map-page">
    <div class="map-layout">
      <ClientOnly>
        <UserLocationMap
          :amap-key="config?.amapKey || ''"
          :amap-security-code="config?.amapSecurityCode || ''"
        />
        <template #fallback>
          <div
            class="map-fallback"
            role="status"
            :aria-label="t('map.mapLoadingAria')"
          >
            <span
              class="nn-skeleton map-fallback-skeleton"
              aria-hidden="true"
            />
            <span class="map-fallback-text">{{ t('map.mapLoading') }}</span>
          </div>
        </template>
      </ClientOnly>
    </div>
  </main>
</template>

<style scoped>
/* 页面按“屏幕可用高度”撑满，地图卡片拿走剩余空间，移动端不出现整页滚动。 */
.map-page {
  --map-page-padding: clamp(0.85rem, 2vw, 1.4rem);

  display: flex;
  box-sizing: border-box;
  min-height: calc(100vh - var(--nn-announcement-height, 0px));
  min-height: calc(100dvh - var(--nn-announcement-height, 0px));
  flex-direction: column;
  padding:
    var(--map-page-padding)
    max(var(--map-page-padding), env(safe-area-inset-right))
    var(--map-page-padding)
    max(var(--map-page-padding), env(safe-area-inset-left));
  color: var(--nn-text-soft);
}

.map-layout {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.map-layout :deep(.user-map),
.map-fallback {
  flex: 1;
  min-height: 0;
}

.map-fallback {
  display: grid;
  position: relative;
  min-height: 320px;
  align-content: center;
  justify-items: center;
  gap: 0.8rem;
  overflow: hidden;
  color: var(--nn-text-muted);
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: var(--nn-radius-md);
}

.map-fallback-skeleton {
  position: absolute;
  inset: 0.9rem;
  border-radius: 12px;
  opacity: 0.5;
}

.map-fallback-text {
  position: relative;
  font-size: 0.84rem;
}

@media (max-width: 900px) {
  .map-page {
    --map-page-padding: 0.7rem;

    min-height: calc(
      100vh - var(--nn-chrome-top) - 56px - env(safe-area-inset-bottom) - var(--nn-announcement-height, 0px)
    );
    min-height: calc(
      100dvh - var(--nn-chrome-top) - 56px - env(safe-area-inset-bottom) - var(--nn-announcement-height, 0px)
    );
  }

  .map-fallback {
    min-height: 280px;
  }
}

@media (max-width: 900px) and (max-height: 560px) {
  .map-page {
    --map-page-padding: 0.55rem;
  }
}
</style>
