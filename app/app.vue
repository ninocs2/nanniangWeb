<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup>
import { alertService } from '@/utils/alertService'
import ConfirmDialog from '@/components/window/ConfirmDialog.vue'

const title = '男娘❀femboy'
const description = 'A production-ready starter template powered by Nuxt UI. Build beautiful, accessible, and performant applications in minutes, not hours.'
const { clearSession } = useAuthSession()
const showLogoutConfirm = ref(false)

const handleLogoutRequest = () => {
  showLogoutConfirm.value = true
}

const confirmLogout = () => {
  clearSession()
  alertService.success('已退出登录')
}

useSeoMeta({
  title,
  description,
  ogTitle: title,
  ogDescription: description,
  ogImage: 'https://ui.nuxt.com/assets/templates/nuxt/starter-light.png',
  twitterCard: 'summary_large_image'
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <SideMenu @logout="handleLogoutRequest" />
  <UApp>
    <div class="app-content">
      <UMain>
        <NuxtPage :page-key="route => route.path" />
      </UMain>
      <SiteFooter />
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
</style>
