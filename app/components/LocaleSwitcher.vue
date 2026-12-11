<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { Check } from 'lucide-vue-next'
import { alertService } from '@/utils/alertService'
import {
  CONTENT_LOCALES,
  isContentLocale,
  type ContentLocale
} from '@/composables/i18n/useContentLocale'

/**
 * 语言切换列表（放在「更多」菜单里使用）。
 *
 * - 目标地址由 @nuxtjs/i18n 的 switchLocalePath 计算，路由参数与查询参数一并保留，
 *   切换语言不会把用户送回首页；
 * - 点击时写入 Cookie `nn_locale`；同时全局中间件会按地址里的语言前缀校正 Cookie，
 *   因此刷新、前进后退、后续点击站内链接都不会丢语言；
 * - 每一项都是 NuxtLink，链接本身就是带语言前缀的真实地址。
 */
const { t, locale } = useI18n()
const switchLocalePath = useSwitchLocalePath()
const localeCookie = useCookie<string | null>('nn_locale', {
  path: '/',
  sameSite: 'lax',
  maxAge: 60 * 60 * 24 * 365
})

const options = computed(() => CONTENT_LOCALES.map(code => ({
  code,
  label: t(`locale.names.${code}`),
  to: switchLocalePath(code) || `/${code === 'zh-CN' ? '' : code}`
})))

const currentCode = computed<ContentLocale>(() => (
  isContentLocale(locale.value) ? locale.value : 'zh-CN'
))

function onSelect(code: ContentLocale) {
  // 先落 Cookie：即使随后导航失败，刷新后仍是用户选择的语言。
  localeCookie.value = code
  if (code === currentCode.value) return
  alertService.success(t('common.language.switched', { name: t(`locale.names.${code}`) }))
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <div
    class="locale-inline"
    role="group"
    :aria-label="t('locale.choose')"
  >
    <NuxtLink
      v-for="option in options"
      :key="option.code"
      :to="option.to"
      class="locale-inline-item"
      :class="{ active: option.code === currentCode }"
      :hreflang="option.code"
      :lang="option.code"
      :aria-current="option.code === currentCode ? 'true' : undefined"
      @click="onSelect(option.code)"
    >
      <Check
        v-if="option.code === currentCode"
        :size="14"
        class="locale-inline-check"
      />
      <span>{{ option.label }}</span>
    </NuxtLink>
  </div>
</template>

<style scoped>
.locale-inline {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.3rem;
  padding: 0.1rem 0.1rem 0.2rem;
}

.locale-inline-item {
  display: flex;
  min-height: 36px;
  align-items: center;
  gap: 0.28rem;
  padding: 0 0.5rem;
  color: var(--nn-text-soft);
  font-size: 0.78rem;
  text-decoration: none;
  background: rgb(148 163 184 / 6%);
  border: 1px solid rgb(148 163 184 / 16%);
  border-radius: 8px;
  transition:
    color 0.16s ease,
    background-color 0.16s ease,
    border-color 0.16s ease;
}

.locale-inline-item:hover {
  color: var(--nn-text);
  background: rgb(91 206 250 / 12%);
  border-color: rgb(91 206 250 / 30%);
}

.locale-inline-item.active {
  color: var(--nn-text);
  font-weight: 650;
  background: rgb(91 206 250 / 12%);
  border-color: rgb(91 206 250 / 34%);
}

.locale-inline-check {
  color: var(--nn-sky);
  flex: 0 0 auto;
}
</style>
