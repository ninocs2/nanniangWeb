<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import type { RouteLocationNormalizedLoaded } from 'vue-router'
import { alertService } from '@/utils/alertService'
import { logout as logoutRequest } from '@/api/auth'
import ConfirmDialog from '@/components/window/ConfirmDialog.vue'
import HeaderAnnouncement from '@/components/HeaderAnnouncement.vue'
import LoadingGif from '@/components/load/LoadingGif.vue'

const title = '男娘❀femboy'
const description = '男娘网：男娘、伪娘、跨性别的动态和聚集地。郊狼连接、地图打卡还在做。'
const route = useRoute()
const { $api } = useNuxtApp()
const { accessToken, clearSession } = useAuthSession()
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

const confirmLogout = async () => {
  try {
    if (accessToken.value) await logoutRequest($api, accessToken.value)
  } catch {
    // 即使服务端暂时不可达，本地也必须退出。
  } finally {
    clearSession()
    alertService.success('已退出登录')
  }
}

useSeoMeta({
  title: documentTitle,
  description,
  ogTitle: documentTitle,
  ogDescription: description,
  twitterCard: 'summary'
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <SideMenu @logout="handleLogoutRequest" />
  <LoadingGif :show="routeLoading" />
  <UApp>
    <div
      class="app-content"
      :class="{ 'app-content--fill': route.path.startsWith('/map') || route.path.startsWith('/dma') }"
    >
      <HeaderAnnouncement />
      <UMain>
        <NuxtPage :page-key="pageKey" />
      </UMain>
      <!-- 首页自带品牌页脚，避免重复渲染全站页脚 -->
      <SiteFooter v-if="route.path !== '/' && !route.path.startsWith('/notifications/chat') && !route.path.startsWith('/map') && !route.path.startsWith('/dma') && !route.path.startsWith('/circles') && route.path !== '/challenge'" />
    </div>
  </UApp>

  <CookieConsent />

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
  --nn-chrome-top: 0px;
  --nn-announcement-height: 0px;
  --nn-sticky-top: var(--nn-announcement-height);
}

.app-content {
  min-height: 100vh;
  min-height: 100dvh;
  padding-left: var(--side-menu-width);
}

@media (max-width: 900px) {
  :global(:root) {
    --nn-chrome-top: calc(64px + env(safe-area-inset-top));
    --nn-sticky-top: calc(var(--nn-chrome-top) + var(--nn-announcement-height));
  }

  .app-content {
    padding-top: var(--nn-chrome-top);
    padding-bottom: calc(56px + env(safe-area-inset-bottom));
    padding-left: 0;
  }
}

.app-content--fill > main {
  min-height: 0;
}
</style>
