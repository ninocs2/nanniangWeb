<script setup>
const title = '男娘❀femboy'
const description = 'A production-ready starter template powered by Nuxt UI. Build beautiful, accessible, and performant applications in minutes, not hours.'

useSeoMeta({
  title,
  description,
  ogTitle: title,
  ogDescription: description,
  ogImage: 'https://ui.nuxt.com/assets/templates/nuxt/starter-light.png',
  twitterCard: 'summary_large_image'
})
</script>

<template>
  <TemplateMenu />
  <UApp>
    <UMain>
      <NuxtPage :page-key="route => route.path" />
    </UMain>
    <SiteFooter />
  </UApp>
</template>
