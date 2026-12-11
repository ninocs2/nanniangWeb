<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
/*
 * 旧的「实名认证」入口已改造为「同好认证」。
 * 这里只保留跳转，认证逻辑统一在 /settings/verification，避免出现第二套实现。
 */
definePageMeta({
  redirect: '/settings/verification'
})

const { t } = useI18n()
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="settings-shell">
    <div class="settings-shell-layout">
      <section class="settings-shell-content">
        <p>{{ t('settings.kyc.redirecting') }}</p>
      </section>
    </div>
  </main>
</template>

<style scoped>
.settings-shell-content p {
  margin: 0;
  color: var(--nn-text-muted);
  font-size: 0.86rem;
}
</style>
