<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import type { PropType } from 'vue'

const props = defineProps({
  imageUrls: {
    type: Array as PropType<string[]>,
    default: () => []
  }
})
const failed = ref(new Set<string>())
const reducedMotion = ref(true)
const images = computed(() => [...new Set((props.imageUrls ?? []).map(url => url.trim()).filter(Boolean))])
const autoplay = computed(() => images.value.length > 1 && !reducedMotion.value
  ? { delay: 5000, stopOnInteraction: false, stopOnMouseEnter: true, stopOnFocusIn: true }
  : false)

watch(images, () => {
  failed.value = new Set()
})

onMounted(() => {
  reducedMotion.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <section
    aria-label="首页横幅"
    class="relative z-10 px-4 pt-24 sm:px-6"
    style="--banner-height: clamp(180px, 40dvh, 350px)"
  >
    <div class="relative mx-auto w-full max-w-[1600px] overflow-hidden rounded-2xl bg-(--nn-surface) shadow-lg">
      <UCarousel
        v-if="images.length"
        :key="JSON.stringify(images)"
        v-slot="{ item, index }"
        :items="images"
        :loop="images.length > 1"
        :autoplay="autoplay"
        :arrows="false"
        :dots="images.length > 1"
        :ui="{
          container: 'ms-0',
          item: 'basis-full ps-0',
          dots: 'absolute inset-x-0 bottom-3'
        }"
      >
        <div class="relative h-[var(--banner-height)] w-full">
          <img
            v-if="!failed.has(item)"
            :src="item"
            :alt="`首页横幅 ${index + 1}`"
            width="1600"
            height="350"
            :fetchpriority="index === 0 ? 'high' : 'auto'"
            class="size-full object-cover"
            @error="failed.add(item)"
          >
          <div
            v-else
            class="flex size-full flex-col items-center justify-center gap-2 text-(--nn-text-muted)"
          >
            <p role="status">
              横幅图片加载失败
            </p>
            <UButton
              label="重新加载"
              size="sm"
              variant="soft"
              @click="failed.delete(item)"
            />
          </div>
        </div>
      </UCarousel>
      <div
        v-else
        class="flex h-[var(--banner-height)] items-center justify-center text-(--nn-text-muted)"
      >
        <p role="status">
          暂无横幅图片
        </p>
      </div>
    </div>
  </section>
</template>
