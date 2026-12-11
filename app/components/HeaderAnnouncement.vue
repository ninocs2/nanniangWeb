<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { X } from 'lucide-vue-next'
import {
  fetchHeaderAnnouncements,
  type HeaderAnnouncement
} from '@/api/notifications'

const DISMISSED_STORAGE_KEY = 'nanniang:header-announcements:dismissed'
const { t } = useI18n()
const { $api } = useNuxtApp()
const announcements = ref<HeaderAnnouncement[]>([])
const dismissedIds = ref(new Set<string>())

const announcementEl = ref<HTMLElement | null>(null)
const activeAnnouncement = computed(() => (
  announcements.value.find(item => !dismissedIds.value.has(item.id)) ?? null
))
const tone = computed(() => {
  const level = activeAnnouncement.value?.level?.toUpperCase()
  if (level === 'ERROR') return 'error'
  if (level === 'WARNING') return 'warning'
  return 'info'
})

const loadDismissedIds = () => {
  try {
    const stored = JSON.parse(localStorage.getItem(DISMISSED_STORAGE_KEY) ?? '[]')
    if (Array.isArray(stored)) {
      dismissedIds.value = new Set(stored.filter(value => typeof value === 'string'))
    }
  } catch {
    localStorage.removeItem(DISMISSED_STORAGE_KEY)
  }
}

const dismiss = () => {
  const current = activeAnnouncement.value
  if (!current) return
  dismissedIds.value = new Set([...dismissedIds.value, current.id])
  try {
    localStorage.setItem(
      DISMISSED_STORAGE_KEY,
      JSON.stringify([...dismissedIds.value].slice(-50))
    )
  } catch {
    // 隐私模式可能禁止本地存储，本次关闭仍立即生效。
  }
}

let announcementObserver: ResizeObserver | null = null

const publishAnnouncementHeight = () => {
  const height = announcementEl.value?.getBoundingClientRect().height ?? 0
  document.documentElement.style.setProperty(
    '--nn-announcement-height',
    `${Math.ceil(height)}px`
  )
}

const watchAnnouncementHeight = () => {
  announcementObserver?.disconnect()
  announcementObserver = null
  publishAnnouncementHeight()
  const element = announcementEl.value
  if (!element) return
  announcementObserver = new ResizeObserver(publishAnnouncementHeight)
  announcementObserver.observe(element)
}

if (import.meta.client) {
  watch(activeAnnouncement, () => {
    nextTick(watchAnnouncementHeight)
  })

  onMounted(async () => {
    loadDismissedIds()
    const controller = new AbortController()
    try {
      const response = await fetchHeaderAnnouncements($api, controller.signal)
      if (['0', '200'].includes(String(response.code))
        && Array.isArray(response.data)) {
        announcements.value = response.data
      }
    } catch {
      // 页头公告属于增强内容，加载失败不阻塞页面。
    }
  })

  onUnmounted(() => {
    announcementObserver?.disconnect()
    document.documentElement.style.removeProperty('--nn-announcement-height')
  })
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <aside
    v-if="activeAnnouncement"
    ref="announcementEl"
    class="header-announcement"
    :class="{
      'header-announcement--warning': tone === 'warning',
      'header-announcement--error': tone === 'error'
    }"
    role="status"
    aria-live="polite"
  >
    <div class="header-announcement__content">
      <strong v-if="activeAnnouncement.title">
        {{ activeAnnouncement.title }}
      </strong>
      <span>{{ activeAnnouncement.content }}</span>
    </div>
    <button
      type="button"
      class="header-announcement__close"
      :aria-label="t('misc.headerAnnouncement.closeAria')"
      :title="t('misc.headerAnnouncement.closeTitle')"
      @click="dismiss"
    >
      <X :size="17" />
    </button>
  </aside>
</template>

<style scoped>
.header-announcement {
  display: flex;
  position: sticky;
  top: var(--nn-chrome-top);
  z-index: 45;
  min-height: 44px;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  padding: 0.6rem 2.8rem;
  color: var(--nn-text);
  background:
    linear-gradient(90deg, rgb(91 206 250 / 16%), rgb(245 169 184 / 12%)),
    color-mix(in srgb, var(--nn-raised) 96%, transparent);
  border-bottom: 1px solid var(--nn-line-sky);
  box-shadow: 0 8px 22px rgb(2 6 18 / 18%);
  backdrop-filter: blur(14px);
}

.header-announcement--warning {
  background:
    linear-gradient(90deg, rgb(250 204 21 / 15%), rgb(245 169 184 / 11%)),
    color-mix(in srgb, var(--nn-raised) 96%, transparent);
  border-bottom-color: rgb(250 204 21 / 34%);
}

.header-announcement--error {
  background:
    linear-gradient(90deg, rgb(248 113 113 / 16%), rgb(245 169 184 / 10%)),
    color-mix(in srgb, var(--nn-raised) 96%, transparent);
  border-bottom-color: rgb(248 113 113 / 38%);
}

.header-announcement__content {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  line-height: 1.45;
  text-align: center;
}

.header-announcement__content strong {
  flex: 0 0 auto;
  font-size: 0.94rem;
  font-weight: 700;
}

.header-announcement__content span {
  min-width: 0;
  overflow: hidden;
  color: var(--nn-text-soft);
  font-size: 0.94rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.header-announcement__close {
  display: inline-flex;
  position: absolute;
  top: 50%;
  right: 0.65rem;
  width: 30px;
  height: 30px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  transform: translateY(-50%);
  color: var(--nn-text-muted);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 8px;
  transition:
    color 0.18s ease,
    background-color 0.18s ease;
}

.header-announcement__close:hover {
  color: var(--nn-text);
  background: var(--nn-fill-hover);
}

@media (max-width: 900px) {
  .header-announcement__content {
    align-items: center;
  }

  .header-announcement__content span {
    overflow: visible;
    white-space: normal;
  }
}
</style>
