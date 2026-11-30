<script setup lang="ts">
import { useSystemConfig } from '~/api/system'

const title = '聚集地 · 男娘网'
const description = '查看全国用户人数的省级、市级和县级分布。'

const { data: config } = await useSystemConfig()

useSeoMeta({
  title,
  description,
  ogTitle: title,
  ogDescription: description
})
</script>

<template>
  <main class="min-h-screen bg-gray-50 pt-16 dark:bg-transparent">
    <header class="mx-auto max-w-[1600px] px-4 pt-12 pb-2 sm:px-6">
      <p class="text-sm font-semibold tracking-[0.2em] text-primary uppercase">
        聚集地
      </p>
      <h1 class="mt-2 bg-gradient-to-r from-blue-400 to-pink-400 bg-clip-text text-3xl font-bold text-transparent sm:text-4xl">
        全国地区人数分布
      </h1>
      <p class="mt-3 max-w-3xl text-base text-gray-600 dark:text-gray-300">
        点击省份或城市可逐级查看省、市、县分布；悬停地区可查看名称、人数与行政区编码。
      </p>
    </header>

    <ClientOnly>
      <AMapCountyMap
        :amap-key="config.amapKey"
        :amap-security-code="config.amapSecurityCode"
      />
      <template #fallback>
        <div class="px-4 py-12 sm:px-6">
          <div class="mx-auto flex h-[clamp(420px,70dvh,820px)] max-w-[1600px] items-center justify-center rounded-2xl border border-gray-200 bg-white text-sm text-gray-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-400">
            正在加载高德地图…
          </div>
        </div>
      </template>
    </ClientOnly>
  </main>
</template>
