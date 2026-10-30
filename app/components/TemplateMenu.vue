<script setup lang="ts">
// 顶部导航栏：首屏透明浮于背景图之上，滚动后渐变为主色背景
const scrolled = ref(false)

const onScroll = () => {
  scrolled.value = window.scrollY > 10
}

onMounted(() => {
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })
})

onUnmounted(() => {
  window.removeEventListener('scroll', onScroll)
})
</script>

<template>
  <header
    class="fixed inset-x-0 top-0 z-40 w-full border-b transition-all duration-300"
    :class="scrolled
      ? 'border-gray-200 bg-white/80 backdrop-blur dark:border-gray-800 dark:bg-gray-900/80'
      : 'border-transparent bg-transparent'"
  >
    <div class="mx-auto flex h-16 w-full max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-6">
      <!-- 左侧：图标 + 首页 -->
      <NuxtLink
        to="/"
        class="flex items-center gap-2 transition-colors"
        :class="scrolled ? 'text-gray-900 dark:text-white' : 'text-white'"
      >
        <img src="/emoji_u1f365.svg" alt="男娘网" class="h-6 w-auto">
        <span class="text-base font-semibold">首页</span>
      </NuxtLink>

      <!-- 右侧：登录 / 注册 -->
      <div class="flex items-center gap-2">
        <UButton
          to="/login"
          label="登录"
          color="neutral"
          variant="ghost"
          :class="scrolled ? '' : 'text-white hover:bg-white/10'"
        />
        <UButton
          to="/register"
          label="注册"
          color="primary"
        />
      </div>
    </div>
  </header>
</template>
