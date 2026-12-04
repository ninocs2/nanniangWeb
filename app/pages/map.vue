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
      <header class="map-header">
        <p class="text-sm font-semibold tracking-[0.2em] text-primary uppercase">
          聚集地
        </p>
        <h1
          class="mt-2 bg-clip-text text-3xl font-bold text-transparent sm:text-4xl"
          style="background-image: var(--nn-brand)"
        >
          全国地区人数分布
        </h1>
        <p class="mt-3 max-w-3xl text-base text-(--nn-text-soft)">
          点击省份或城市可逐级查看省、市、县分布；悬停地区可查看名称、人数与行政区编码。
        </p>
      </header>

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
  padding: 2rem;
  color: var(--nn-text-soft);
}

.map-layout {
  width: min(100%, 1200px);
  margin: 0 auto;
}

.map-header {
  padding-bottom: 1.4rem;
  border-bottom: 1px solid rgb(148 163 184 / 14%);
}

.map-fallback {
  display: flex;
  height: clamp(420px, 70dvh, 820px);
  align-items: center;
  justify-content: center;
  margin-top: 1.5rem;
  color: var(--nn-text-muted);
  font-size: 0.875rem;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: 16px;
}

@media (max-width: 720px) {
  .map-page {
    padding: 1rem;
  }
}
</style>
