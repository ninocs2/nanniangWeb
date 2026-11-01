<script setup lang="ts">
const title = '聚集地 · 男娘网'
const description = '查看全国用户人数的省级、市级和县级分布。'

useSeoMeta({
  title,
  description,
  ogTitle: title,
  ogDescription: description
})
</script>

<template>
  <main class="min-h-screen bg-gray-50 pt-16 dark:bg-gray-950">
    <header class="mx-auto max-w-[1600px] px-4 pt-12 pb-2 sm:px-6">
      <p class="text-sm font-semibold tracking-[0.2em] text-primary uppercase">
        聚集地
      </p>
      <h1 class="mt-2 text-3xl font-bold text-gray-900 dark:text-white sm:text-4xl">
        全国地区人数分布
      </h1>
      <p class="mt-3 max-w-3xl text-base text-gray-600 dark:text-gray-300">
        放大地图可依次查看省、市、县分布；悬停或点击地区可查看名称、人数与行政区编码。
      </p>
    </header>

    <CountyMap />
  </main>
</template>
