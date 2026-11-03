<script setup lang="ts">
// 顶部导航栏：首屏透明浮于背景图之上，滚动后渐变为主色背景
const scrolled = ref(false)
const menuHidden = ref(false)
const route = useRoute()
const transparent = computed(() => route.path === '/' && !scrolled.value)
let lastScrollY = 0
let scrollFrame: number | null = null

const navLinks = [
  { label: '首页', to: '/' },
  { label: '聚集地', to: '/map' }
]

const updateScrollState = () => {
  const currentScrollY = Math.max(0, window.scrollY)
  const firstPageHeight = window.innerHeight
  scrolled.value = currentScrollY > 10

  if (currentScrollY <= firstPageHeight) {
    menuHidden.value = false
  } else if (currentScrollY > lastScrollY) {
    menuHidden.value = true
  } else if (currentScrollY < lastScrollY) {
    menuHidden.value = false
  }

  lastScrollY = currentScrollY
  scrollFrame = null
}

const onScroll = () => {
  if (scrollFrame !== null) return
  scrollFrame = requestAnimationFrame(updateScrollState)
}

onMounted(() => {
  lastScrollY = window.scrollY
  updateScrollState()
  window.addEventListener('scroll', onScroll, { passive: true })
})

onUnmounted(() => {
  window.removeEventListener('scroll', onScroll)
  if (scrollFrame !== null) cancelAnimationFrame(scrollFrame)
})

watch(() => route.fullPath, () => {
  menuHidden.value = false
})
</script>

<template>
  <header
    class="fixed inset-x-0 top-0 z-40 w-full border-b transition-all duration-300"
    :class="[
      transparent
        ? 'border-transparent bg-transparent'
        : 'border-gray-200 bg-white/80 backdrop-blur dark:border-gray-800 dark:bg-gray-900/80',
      menuHidden ? '-translate-y-full pointer-events-none' : 'translate-y-0'
    ]"
    :aria-hidden="menuHidden ? 'true' : undefined"
  >
    <div class="mx-auto flex h-16 w-full max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-6">
      <!-- 左侧：Logo + 主导航 -->
      <div class="flex min-w-0 items-center gap-5">
        <NuxtLink
          to="/"
          data-logo
          aria-label="男娘网首页"
          class="shrink-0"
        >
          <img
            src="/emoji_u1f365.svg"
            alt="男娘网"
            class="w-auto"
          >
        </NuxtLink>

        <nav
          aria-label="主导航"
          class="flex items-center gap-4"
        >
          <NuxtLink
            v-for="link in navLinks"
            :key="link.to"
            :to="link.to"
            class="text-base font-semibold transition-colors"
            active-class="!text-primary"
            :class="transparent
              ? 'text-white hover:text-white/75'
              : 'text-gray-700 hover:text-primary dark:text-gray-200'"
          >
            {{ link.label }}
          </NuxtLink>
        </nav>
      </div>

      <!-- 右侧：登录 / 注册 -->
      <div class="flex items-center gap-2">
        <NuxtLink
          to="/taffy"
          data-login-btn
          :data-login-overlay="transparent"
        >
          登录/注册
        </NuxtLink>
      </div>
    </div>
  </header>
</template>

<style scoped>
[data-logo] img {
  height: 50px;
  transition: transform 0.3s ease;
}

[data-logo]:hover img {
  transform: scale(1.05);
}

[data-login-btn] {
  display: inline-block;
  padding: 8px 20px;
  color: var(--text-color, #0f172a);
  font-size: 16px;
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  background: transparent;
  border: 3px solid var(--border-color, #cbd5e1);
  border-radius: var(--border-radius, 12px);
  transition: var(--transition, color 0.25s ease, background-color 0.25s ease, transform 0.25s ease, box-shadow 0.25s ease);
}

[data-login-btn]:hover {
  color: var(--bg-color, #fff);
  background: var(--text-color, #0f172a);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  transform: translateY(-2px);
}

[data-login-btn][data-login-overlay="true"] {
  --text-color: #fff;
  --bg-color: #0f172a;
  --border-color: rgba(255, 255, 255, 0.85);
}

:global(.dark) [data-login-btn] {
  --text-color: #f8fafc;
  --bg-color: #020617;
  --border-color: #475569;
}
</style>
