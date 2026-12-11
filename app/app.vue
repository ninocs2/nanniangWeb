<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { alertService } from '@/utils/alertService'
import { logout as logoutRequest } from '@/api/auth'
import ConfirmDialog from '@/components/window/ConfirmDialog.vue'
import HeaderAnnouncement from '@/components/HeaderAnnouncement.vue'
import LoadingGif from '@/components/load/LoadingGif.vue'

const { t } = useI18n()
const route = useRoute()
const { $api } = useNuxtApp()
const { accessToken, clearSession } = useAuthSession()
const routeLoading = useState<boolean>('global-route-loading', () => false)
const showLogoutConfirm = ref(false)

/**
 * HTML lang 由 @nuxtjs/i18n 依据当前语言输出（zh-CN / zh-TW / ja / en），
 * 这里只取语言属性，canonical 与 hreflang 交给各页面的 SEO 组合式函数，
 * 避免人物志页面出现「没有译文却声明存在多语言版本」的关联。
 */
const localeHead = useLocaleHead({ seo: false })

/** 页面标题：页面用 definePageMeta({ titleKey }) 声明，这里统一补站名后缀。 */
const pageTitle = computed(() => {
  const key = route.meta.titleKey
  return typeof key === 'string' && key ? t(key) : ''
})

useHead(() => ({
  htmlAttrs: localeHead.value.htmlAttrs,
  titleTemplate: (chunk?: string) => {
    const title = chunk || pageTitle.value
    return title ? t('seo.titleTemplate', { page: title, site: t('common.siteName') }) : t('seo.defaultTitle')
  }
}))

useSeoMeta({
  description: () => t('seo.defaultDescription'),
  ogSiteName: () => t('common.siteName'),
  ogTitle: () => (pageTitle.value ? t('seo.titleTemplate', { page: pageTitle.value, site: t('common.siteName') }) : t('seo.defaultTitle')),
  ogDescription: () => t('seo.defaultDescription'),
  twitterCard: 'summary'
})

const pageKey = (currentRoute: { path: string }) => (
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
    alertService.success(t('message.logoutSuccess'))
  }
}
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
    :title="t('message.logoutConfirmTitle')"
    :message="t('message.logoutConfirmMessage')"
    :confirm-text="t('navigation.logout')"
    :cancel-text="t('common.cancel')"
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
