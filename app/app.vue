<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import type { RouteLocationNormalizedLoaded } from 'vue-router'
import { alertService } from '@/utils/alertService'
import ConfirmDialog from '@/components/window/ConfirmDialog.vue'
import HeaderAnnouncement from '@/components/HeaderAnnouncement.vue'
import LoadingGif from '@/components/load/LoadingGif.vue'

const title = '男娘❀femboy'
const description = 'A production-ready starter template powered by Nuxt UI. Build beautiful, accessible, and performant applications in minutes, not hours.'
const route = useRoute()
const { clearSession } = useAuthSession()
const routeLoading = useState<boolean>('global-route-loading', () => false)
const showLogoutConfirm = ref(false)
const currentPageTitle = computed(() => (
  typeof route.meta.title === 'string' ? route.meta.title : ''
))
const documentTitle = computed(() => (
  currentPageTitle.value ? `${currentPageTitle.value}-${title}` : title
))

const pageKey = (currentRoute: RouteLocationNormalizedLoaded) => (
  currentRoute.path.startsWith('/notifications/chat')
    ? '/notifications/chat'
    : currentRoute.path
)

const handleLogoutRequest = () => {
  showLogoutConfirm.value = true
}

const confirmLogout = () => {
  clearSession()
  alertService.success('已退出登录')
}

useSeoMeta({
  title: documentTitle,
  description,
  ogTitle: documentTitle,
  ogDescription: description,
  ogImage: 'https://ui.nuxt.com/assets/templates/nuxt/starter-light.png',
  twitterCard: 'summary_large_image'
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <SideMenu @logout="handleLogoutRequest" />
  <LoadingGif :show="routeLoading" />
  <UApp>
    <div
      class="app-content"
      :class="{ 'app-content--fill': route.path.startsWith('/map') }"
    >
      <HeaderAnnouncement />
      <UMain>
        <NuxtPage :page-key="pageKey" />
      </UMain>
      <SiteFooter v-if="!route.path.startsWith('/notifications/chat') && !route.path.startsWith('/map')" />
    </div>
  </UApp>

  <ConfirmDialog
    v-model:show="showLogoutConfirm"
    title="退出登录"
    message="确定要退出当前账号吗？退出后需要重新登录。"
    confirm-text="退出登录"
    cancel-text="取消"
    danger
    @confirm="confirmLogout"
  />
</template>

<style scoped>
:global(:root) {
  --side-menu-width: 260px;
}

.app-content {
  min-height: 100vh;
  min-height: 100dvh;
  padding-left: var(--side-menu-width);
}

@media (max-width: 900px) {
  .app-content {
    padding-top: calc(64px + env(safe-area-inset-top));
    padding-bottom: calc(56px + env(safe-area-inset-bottom));
    padding-left: 0;
  }
}

.app-content--fill :deep(main) {
  min-height: 0;
}
</style>
