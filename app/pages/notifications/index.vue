<script setup lang="ts">
import {
  Bell,
  CheckCheck,
  Megaphone,
  MessageCircle,
  Repeat2,
  ShieldAlert,
  Star,
  ThumbsUp,
  UserPlus,
  X
} from 'lucide-vue-next'
import {
  emptyNotificationUnread,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationItem
} from '@/api/notifications'
import NotificationListSkeleton from '@/components/notifications/NotificationListSkeleton.vue'
import { useNotificationUnread } from '@/composables/realtime/useNotificationUnread'
import { publicProfilePath } from '@/api/users'

definePageMeta({
  title: '消息'
})

type NotificationFilter = 'ALL' | 'ANNOUNCEMENT' | 'FOLLOW' | 'COMMENT'
  | 'LIKE' | 'REPOST' | 'FAVORITE' | 'SYSTEM'

const router = useRouter()
const route = useRoute()
const { $api } = useNuxtApp()
const { isLoggedIn, accessToken } = useAuthSession()
const { unread, setUnread, refresh: refreshUnread } = useNotificationUnread()
const items = ref<NotificationItem[]>([])
const loading = ref(true)
const loadingMore = ref(false)
const hasMore = ref(false)
const markingAll = ref(false)
const loadError = ref('')
const failedAvatarIds = ref(new Set<string>())
const selectedNotification = ref<NotificationItem | null>(null)

const filters: Array<{ id: NotificationFilter, label: string }> = [
  { id: 'ALL', label: '全部' },
  { id: 'FOLLOW', label: '关注' },
  { id: 'COMMENT', label: '评论' },
  { id: 'LIKE', label: '点赞' },
  { id: 'REPOST', label: '转发' },
  { id: 'FAVORITE', label: '收藏' },
  { id: 'ANNOUNCEMENT', label: '公告' },
  { id: 'SYSTEM', label: '系统通知' }
]

const normalizeFilter = (value: unknown): NotificationFilter => {
  const rawValue = Array.isArray(value) ? value[0] : value
  const valueText = String(rawValue ?? 'ALL').toUpperCase()
  return [
    'ANNOUNCEMENT', 'FOLLOW', 'COMMENT', 'LIKE',
    'REPOST', 'FAVORITE', 'SYSTEM'
  ].includes(valueText)
    ? valueText as NotificationFilter
    : 'ALL'
}

const activeFilter = computed<NotificationFilter>(() => normalizeFilter(route.query.type))
const loadedFilter = ref<NotificationFilter>(activeFilter.value)
const visibleItems = computed(() => (
  activeFilter.value === 'ALL'
    ? items.value
    : items.value.filter(item => item.eventType === activeFilter.value)
))
const messageUnread = computed(() => (
  Math.max(0, unread.value.total - unread.value.privateMessage)
))
const unreadLabel = computed(() => (
  messageUnread.value > 99 ? '99+' : String(messageUnread.value)
))
const PAGE_SIZE = 50
let notificationLoadVersion = 0
let loadedRawCount = 0

const formatTime = (value: string) => {
  const normalized = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : `${value}Z`
  const date = new Date(normalized)
  if (!Number.isFinite(date.getTime())) return '时间未知'
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Shanghai'
  }).format(date)
}

const notificationIcon = (item: NotificationItem) => {
  if (item.eventType === 'ANNOUNCEMENT') return Megaphone
  if (item.eventType === 'FOLLOW') return UserPlus
  if (item.eventType === 'COMMENT') return MessageCircle
  if (item.eventType === 'LIKE') return ThumbsUp
  if (item.eventType === 'REPOST') return Repeat2
  if (item.eventType === 'FAVORITE') return Star
  return ShieldAlert
}

const notificationLabel = (item: NotificationItem) => (
  filters.find(filter => filter.id === item.eventType)?.label || '系统通知'
)

const senderAvatarUrl = (item: NotificationItem) => (
  !failedAvatarIds.value.has(item.id) && item.senderAvatarUrl
    ? item.senderAvatarUrl
    : '/emoji_u1f365.svg'
)

const handleAvatarError = (item: NotificationItem) => {
  const next = new Set(failedAvatarIds.value)
  next.add(item.id)
  failedAvatarIds.value = next
}

const senderProfilePath = (item: NotificationItem) => (
  item.senderAccount
    ? publicProfilePath(item.senderAccount)
    : '/'
)

const openNotificationDetail = (item: NotificationItem) => {
  selectedNotification.value = item
}

const openNotificationContent = (item: NotificationItem) => {
  if (item.targetDynamicId) {
    void router.push(`/dynamics/${item.targetDynamicId}`)
    return
  }
  openNotificationDetail(item)
}

const notificationCardActionLabel = (item: NotificationItem) => (
  item.targetDynamicId
    ? `查看互动所在动态：${item.title}`
    : `查看消息详情：${item.title}`
)

const closeNotificationDetail = () => {
  selectedNotification.value = null
}

const loadNotifications = async (refreshSummary = false, append = false) => {
  if (!isLoggedIn.value || !accessToken.value) return
  const requestVersion = ++notificationLoadVersion
  if (append) {
    loadingMore.value = true
  } else {
    loading.value = true
    loadedRawCount = 0
    hasMore.value = false
  }
  loadError.value = ''
  try {
    const offset = append ? loadedRawCount : 0
    const listResponse = await fetchNotifications(
      $api,
      accessToken.value,
      PAGE_SIZE,
      offset
    )
    if (requestVersion !== notificationLoadVersion) return
    if (!['0', '200'].includes(String(listResponse.code))
      || !Array.isArray(listResponse.data)) {
      throw new Error(listResponse.message || listResponse.msg || '消息加载失败')
    }
    const visiblePage = listResponse.data.filter(item => item.type !== 'PRIVATE')
    items.value = append ? [...items.value, ...visiblePage] : visiblePage
    loadedRawCount = offset + listResponse.data.length
    hasMore.value = listResponse.data.length === PAGE_SIZE
    loadedFilter.value = activeFilter.value

    if (refreshSummary) {
      await refreshUnread()
    }
  } catch {
    if (requestVersion === notificationLoadVersion) {
      loadError.value = '消息加载失败，请稍后重试'
    }
  } finally {
    if (requestVersion === notificationLoadVersion) {
      loading.value = false
      loadingMore.value = false
    }
  }
}

const loadMore = () => {
  if (loading.value || loadingMore.value || !hasMore.value) return
  void loadNotifications(false, true)
}

const changeFilter = (filter: NotificationFilter) => {
  const query = { ...route.query }
  if (filter === 'ALL') {
    delete query.type
  } else {
    query.type = filter
  }
  if (JSON.stringify(query) === JSON.stringify(route.query)) return
  void router.replace({ query })
}

const markRead = async (item: NotificationItem) => {
  if (item.read || !accessToken.value) return
  try {
    const response = await markNotificationRead(
      $api,
      accessToken.value,
      item.type,
      item.id
    )
    if (!['0', '200'].includes(String(response.code))) {
      throw new Error(response.message || response.msg || '操作失败')
    }
    item.read = true
    await refreshUnread()
  } catch {
    loadError.value = '标记已读失败，请稍后重试'
  }
}

const handleDetailKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') closeNotificationDetail()
}

const markAllRead = async () => {
  const messageUnread = unread.value.total - unread.value.privateMessage
  if (!accessToken.value || markingAll.value || messageUnread === 0) return
  markingAll.value = true
  try {
    const response = await markAllNotificationsRead($api, accessToken.value)
    if (!['0', '200'].includes(String(response.code))) {
      throw new Error(response.message || response.msg || '操作失败')
    }
    items.value = items.value.map(item => ({ ...item, read: true }))
    setUnread(emptyNotificationUnread())
  } catch {
    loadError.value = '全部标记已读失败，请稍后重试'
  } finally {
    markingAll.value = false
  }
}

if (import.meta.client) {
  let previousBodyOverflow = ''
  watch(selectedNotification, (selected) => {
    if (selected) {
      previousBodyOverflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
      window.addEventListener('keydown', handleDetailKeydown)
      return
    }
    document.body.style.overflow = previousBodyOverflow
    window.removeEventListener('keydown', handleDetailKeydown)
  })
  onBeforeUnmount(() => {
    document.body.style.overflow = previousBodyOverflow
    window.removeEventListener('keydown', handleDetailKeydown)
  })
}

const redirectToLogin = () => {
  void router.replace({
    path: '/taffy',
    query: { login: '1', return_to: route.fullPath }
  })
}

onMounted(() => {
  if (!isLoggedIn.value) {
    redirectToLogin()
    return
  }
  void loadNotifications(true)
})

watch(isLoggedIn, (loggedIn) => {
  if (!loggedIn) {
    redirectToLogin()
    return
  }
  void loadNotifications(true)
})

watch(activeFilter, () => {
  if (isLoggedIn.value) void loadNotifications()
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="notification-page">
    <div class="notification-layout">
      <header class="notification-header">
        <div class="notification-heading">
          <p>MESSAGES</p>
          <h1>消息中心</h1>
          <span>关注、评论、点赞和公告会集中出现在这里。</span>
        </div>

        <div class="notification-actions">
          <span
            class="notification-unread"
            :class="{ empty: messageUnread === 0 }"
          >
            {{ messageUnread > 0 ? `${unreadLabel} 条未读` : '全部已读' }}
          </span>
          <button
            type="button"
            class="mark-all-button"
            :disabled="markingAll || messageUnread === 0"
            @click="markAllRead"
          >
            <CheckCheck :size="16" />
            {{ markingAll ? '处理中…' : '全部已读' }}
          </button>
        </div>
      </header>

      <nav
        class="notification-filters"
        aria-label="消息分类"
        role="tablist"
      >
        <button
          v-for="filter in filters"
          :key="filter.id"
          type="button"
          class="notification-filter"
          :class="{ active: activeFilter === filter.id }"
          role="tab"
          :aria-selected="activeFilter === filter.id"
          @click="changeFilter(filter.id)"
        >
          {{ filter.label }}
          <small v-if="filter.id === 'ANNOUNCEMENT' && unread.announcement">
            {{ unread.announcement }}
          </small>
          <small v-else-if="filter.id === 'SYSTEM' && unread.system">
            {{ unread.system }}
          </small>
        </button>
      </nav>

      <div
        v-if="loadError"
        class="notification-error"
        role="alert"
      >
        <span>{{ loadError }}</span>
        <button
          type="button"
          @click="loadNotifications"
        >
          重试
        </button>
      </div>

      <NotificationListSkeleton
        v-if="loading && !items.length"
        :count="5"
      />

      <Transition
        v-else
        name="notification-switch"
        mode="out-in"
      >
        <ol
          v-if="visibleItems.length"
          :key="`list-${loadedFilter}`"
          class="notification-list"
        >
          <li
            v-for="(item, index) in visibleItems"
            :key="`${item.type}-${item.id}`"
            class="notification-item"
            :class="{ unread: !item.read }"
            :style="{ '--row-index': Math.min(index, 8) }"
          >
            <button
              type="button"
              class="notification-card-action"
              :aria-label="notificationCardActionLabel(item)"
              @click="openNotificationContent(item)"
            />

            <span class="notification-type-icon">
              <NuxtLink
                v-if="item.senderAccount"
                :to="senderProfilePath(item)"
                target="_blank"
                rel="noopener noreferrer"
                class="notification-sender-link"
                :aria-label="`在新标签页查看 ${item.senderName || item.senderAccount || '用户'}的用户空间`"
              >
                <img
                  :src="senderAvatarUrl(item)"
                  :alt="`${item.senderName || item.senderAccount || '用户'}的头像`"
                  class="notification-sender-avatar nn-ring"
                  @error="handleAvatarError(item)"
                >
              </NuxtLink>
              <component
                :is="notificationIcon(item)"
                v-else
                :size="19"
              />
            </span>

            <div class="notification-body">
              <div class="notification-item-heading">
                <div>
                  <span
                    class="notification-level"
                    :class="{
                      'notification-level--warning': item.level === 'WARNING',
                      'notification-level--error': item.level === 'ERROR'
                    }"
                  >
                    {{ notificationLabel(item) }}
                  </span>
                  <h2>
                    {{ item.title }}
                  </h2>
                </div>
                <time :datetime="item.occurredAt">
                  {{ formatTime(item.occurredAt) }}
                </time>
              </div>

              <p
                class="notification-content-preview"
              >
                {{ item.content }}
              </p>

              <div
                v-if="!item.read"
                class="notification-item-footer"
              >
                <button
                  type="button"
                  @click="markRead(item)"
                >
                  标为已读
                </button>
              </div>
            </div>
          </li>
        </ol>

        <div
          v-else
          :key="`empty-${loadedFilter}`"
          class="notification-empty"
        >
          <Bell :size="28" />
          <strong>暂时没有消息</strong>
          <p>新的互动、公告和系统通知会显示在这里。</p>
        </div>
      </Transition>

      <div
        v-if="visibleItems.length && hasMore"
        class="notification-load-more"
      >
        <button
          type="button"
          :disabled="loadingMore"
          @click="loadMore"
        >
          {{ loadingMore ? '加载中…' : '加载更早消息' }}
        </button>
      </div>
    </div>
    <Teleport to="body">
      <Transition name="notification-detail">
        <div
          v-if="selectedNotification"
          class="notification-detail-overlay"
          @click.self="closeNotificationDetail"
        >
          <section
            class="notification-detail-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="notification-detail-title"
          >
            <button
              type="button"
              class="notification-detail-close"
              aria-label="关闭消息详情"
              @click="closeNotificationDetail"
            >
              <X :size="19" />
            </button>

            <div class="notification-detail-meta">
              <span
                class="notification-level"
                :class="{
                  'notification-level--warning': selectedNotification.level === 'WARNING',
                  'notification-level--error': selectedNotification.level === 'ERROR'
                }"
              >
                {{ notificationLabel(selectedNotification) }}
              </span>
              <time :datetime="selectedNotification.occurredAt">
                {{ formatTime(selectedNotification.occurredAt) }}
              </time>
            </div>

            <h2 id="notification-detail-title">
              {{ selectedNotification.title }}
            </h2>

            <NuxtLink
              v-if="selectedNotification.senderAccount"
              :to="senderProfilePath(selectedNotification)"
              target="_blank"
              rel="noopener noreferrer"
              class="notification-detail-sender"
            >
              <img
                class="nn-ring"
                :src="senderAvatarUrl(selectedNotification)"
                :alt="`${selectedNotification.senderName || selectedNotification.senderAccount || '用户'}的头像`"
                @error="handleAvatarError(selectedNotification)"
              >
              <span>
                <strong>{{ selectedNotification.senderName || selectedNotification.senderAccount }}</strong>
                <small>@{{ selectedNotification.senderAccount }} · 查看用户空间</small>
              </span>
            </NuxtLink>

            <div class="notification-detail-content">
              {{ selectedNotification.content }}
            </div>

            <div class="notification-detail-actions">
              <button
                v-if="!selectedNotification.read"
                type="button"
                class="notification-detail-read"
                @click="markRead(selectedNotification)"
              >
                标为已读
              </button>
              <button
                type="button"
                class="notification-detail-done"
                @click="closeNotificationDetail"
              >
                关闭
              </button>
            </div>
          </section>
        </div>
      </Transition>
    </Teleport>
  </main>
</template>

<style scoped>
.notification-page {
  min-height: 100vh;
  min-height: 100dvh;
  padding: 1.5rem 1.25rem 2.5rem;
  color: var(--nn-text-soft);
}

.notification-layout {
  width: min(100%, 1200px);
  margin: 0 auto;
}

.notification-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1.5rem;
  padding-bottom: 1.15rem;
  border-bottom: 1px solid var(--nn-line);
}

.notification-heading {
  min-width: 0;
}

.notification-heading p {
  margin: 0 0 0.35rem;
  color: var(--nn-sky);
  font-size: 0.75rem;
  font-weight: 750;
  letter-spacing: 0.14em;
}

.notification-heading h1 {
  margin: 0;
  color: var(--nn-text);
  font-size: clamp(1.75rem, 3vw, 2rem);
  font-weight: 650;
  line-height: 1.2;
}

.notification-heading > span {
  display: block;
  margin-top: 0.35rem;
  color: var(--nn-text-muted);
  font-size: 0.82rem;
}

.notification-actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.65rem;
}

.notification-unread {
  padding: 0.35rem 0.65rem;
  color: var(--nn-sky);
  font-size: 0.74rem;
  font-weight: 650;
  background: rgb(91 206 250 / 14%);
  border: 1px solid rgb(91 206 250 / 24%);
  border-radius: 999px;
}

.notification-unread.empty {
  color: var(--nn-text-muted);
  background: var(--nn-fill);
  border-color: var(--nn-line);
}

.mark-all-button,
.notification-error button,
.notification-item-footer button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  cursor: pointer;
  border: 0;
}

.mark-all-button {
  min-height: 40px;
  padding: 0 0.9rem;
  color: var(--nn-sky);
  font: inherit;
  font-size: 0.8rem;
  font-weight: 650;
  background: transparent;
  border: 1px solid var(--nn-line-sky);
  border-radius: 10px;
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease;
}

.mark-all-button:hover:not(:disabled) {
  background: rgb(91 206 250 / 12%);
}

.mark-all-button:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.notification-filters {
  display: flex;
  position: sticky;
  top: calc(0.75rem + var(--nn-announcement-height, 0px));
  z-index: 30;
  width: fit-content;
  max-width: 100%;
  align-items: center;
  gap: 0.25rem;
  margin-top: 0.9rem;
  padding: 0.25rem;
  overflow-x: auto;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: 12px;
  scrollbar-width: none;
}

.notification-filters::-webkit-scrollbar {
  display: none;
}

.notification-filter {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  min-height: 34px;
  padding: 0 0.75rem;
  color: var(--nn-text-muted);
  font: inherit;
  font-size: 0.82rem;
  font-weight: 650;
  white-space: nowrap;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 9px;
  transition:
    color 0.16s ease,
    background-color 0.16s ease;
}

.notification-filter:hover,
.notification-filter.active {
  color: var(--nn-text);
  background: rgb(91 206 250 / 16%);
}

.notification-filter:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

.notification-filter small {
  display: inline-grid;
  min-width: 18px;
  height: 18px;
  padding: 0 0.2rem;
  color: var(--nn-ink);
  font-size: 0.62rem;
  place-items: center;
  background: var(--nn-brand);
  border-radius: 999px;
}

.notification-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.8rem 1rem;
  margin-bottom: 1rem;
  color: #fecaca;
  font-size: 0.82rem;
  background: rgb(127 29 29 / 18%);
  border: 1px solid rgb(248 113 113 / 22%);
  border-radius: 11px;
}

.notification-error button {
  padding: 0.3rem 0.6rem;
  color: var(--nn-text);
  font: inherit;
  background: rgb(239 68 68 / 26%);
  border-radius: 8px;
}

.notification-empty {
  display: grid;
  min-height: 260px;
  align-content: center;
  justify-items: center;
  color: var(--nn-text-muted);
}

.notification-empty {
  gap: 0.45rem;
  margin-top: 0.9rem;
  padding: 2.5rem 1.25rem;
  background: var(--nn-card);
  border: 1px dashed var(--nn-line);
  border-radius: 16px;
  animation: notification-row-in 0.22s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.notification-empty strong {
  color: var(--nn-text-soft);
}

.notification-empty p {
  margin: 0;
  font-size: 0.82rem;
}

.notification-list {
  display: grid;
  gap: 0.75rem;
  margin: 0.9rem 0 0;
  padding: 0;
  list-style: none;
}

.notification-load-more {
  display: flex;
  justify-content: center;
  margin-top: 0.9rem;
}

.notification-load-more button {
  min-height: 38px;
  padding: 0 1rem;
  color: var(--nn-text-soft);
  font: inherit;
  font-size: 0.78rem;
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
  border-radius: 999px;
  transition:
    color 0.18s ease,
    background-color 0.18s ease,
    opacity 0.18s ease;
}

.notification-load-more button:hover:not(:disabled) {
  color: var(--nn-text);
  background: var(--nn-fill-hover);
}

.notification-load-more button:disabled {
  cursor: wait;
  opacity: 0.58;
}

.notification-item {
  display: grid;
  position: relative;
  grid-template-columns: 44px minmax(0, 1fr);
  gap: 0.85rem;
  padding: 1rem 1.05rem;
  overflow: hidden;
  background: var(--nn-card);
  border: 1px solid var(--nn-line);
  border-radius: 16px;
  animation: notification-row-in 0.22s cubic-bezier(0.22, 1, 0.36, 1) both;
  animation-delay: calc(var(--row-index, 0) * 28ms);
  transition:
    border-color 0.16s ease,
    background-color 0.16s ease;
}

.notification-card-action {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  padding: 0;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: inherit;
}

.notification-card-action:focus-visible {
  outline: none;
}

.notification-item:has(.notification-card-action:focus-visible) {
  border-color: var(--nn-sky);
  box-shadow: 0 0 0 3px rgb(91 206 250 / 20%);
}

.notification-item:hover {
  background: var(--nn-card-hover);
  border-color: var(--nn-line-sky);
}

.notification-item.unread::before {
  content: "";
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 2px;
  background: var(--nn-brand-narrow);
}

.notification-type-icon {
  display: grid;
  position: relative;
  z-index: 2;
  width: 44px;
  height: 44px;
  pointer-events: none;
  color: var(--nn-sky);
  background: rgb(91 206 250 / 12%);
  border-radius: 14px;
  place-items: center;
}

.notification-item:has(.notification-sender-link) .notification-type-icon {
  background: transparent;
  border-radius: 50%;
}

.notification-sender-avatar {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 50%;
}

.notification-sender-link {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  pointer-events: auto;
}

.notification-sender-link:hover .notification-sender-avatar {
  filter: brightness(1.12);
}

.notification-item.unread .notification-type-icon {
  color: var(--nn-sky);
}

.notification-body {
  position: relative;
  z-index: 2;
  min-width: 0;
  pointer-events: none;
}

.notification-item-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.notification-item-heading h2 {
  margin: 0.16rem 0 0;
  color: var(--nn-text);
  font-size: 0.9rem;
  overflow-wrap: anywhere;
}

.notification-sender-name {
  color: inherit;
  text-decoration: none;
}

.notification-sender-name:hover {
  color: var(--nn-sky);
  text-decoration: underline;
}

.notification-item-heading time {
  flex: 0 0 auto;
  color: var(--nn-text-muted);
  font-size: 0.68rem;
}

.notification-level {
  color: var(--nn-sky);
  font-size: 0.67rem;
  font-weight: 750;
  letter-spacing: 0.06em;
}

.notification-level--warning {
  color: #fcd34d;
}

.notification-level--error {
  color: #fca5a5;
}

.notification-level--private {
  color: var(--nn-pink);
}

.notification-content-preview {
  display: -webkit-box;
  width: 100%;
  margin: 0.42rem 0 0;
  padding: 0;
  color: var(--nn-text-soft);
  font: inherit;
  font-size: 0.82rem;
  line-height: 1.55;
  text-align: left;
  background: transparent;
  border: 0;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.notification-item-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 1rem;
  margin-top: 0.55rem;
  color: var(--nn-text-muted);
  font-size: 0.72rem;
}

.notification-item-footer button {
  position: relative;
  z-index: 3;
  padding: 0.18rem 0.48rem;
  margin-left: auto;
  color: var(--nn-sky);
  font-size: 0.72rem;
  background: rgb(91 206 250 / 14%);
  border-radius: 7px;
  pointer-events: auto;
}

.notification-switch-enter-active,
.notification-switch-leave-active {
  transition: opacity 0.16s ease;
}

.notification-switch-enter-from,
.notification-switch-leave-to {
  opacity: 0;
}

@keyframes notification-row-in {
  from {
    opacity: 0;
    transform: translateY(4px);
  }

  to {
    opacity: 1;
    transform: none;
  }
}

.notification-detail-overlay {
  display: grid;
  position: fixed;
  inset: 0;
  z-index: 2000;
  padding: 1.25rem;
  overflow-y: auto;
  overscroll-behavior: contain;
  background: var(--nn-overlay);
  backdrop-filter: blur(6px);
  place-items: center;
}

.notification-detail-dialog {
  position: relative;
  width: min(100%, 580px);
  max-height: min(80dvh, 720px);
  padding: 1.5rem;
  overflow-y: auto;
  color: var(--nn-text-soft);
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: 18px;
  box-shadow: var(--nn-shadow);
}

.notification-detail-close {
  display: inline-flex;
  position: absolute;
  top: 0.9rem;
  right: 0.9rem;
  width: 34px;
  height: 34px;
  align-items: center;
  justify-content: center;
  padding: 0;
  color: var(--nn-text-muted);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 9px;
}

.notification-detail-close:hover {
  color: var(--nn-text);
  background: var(--nn-fill);
}

.notification-detail-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding-right: 2.4rem;
}

.notification-detail-meta time {
  color: var(--nn-text-muted);
  font-size: 0.72rem;
}

.notification-detail-dialog h2 {
  margin: 0.7rem 0 0;
  color: var(--nn-text);
  font-size: 1.3rem;
  overflow-wrap: anywhere;
}

.notification-detail-sender {
  display: inline-flex;
  align-items: center;
  gap: 0.7rem;
  margin-top: 1rem;
  color: var(--nn-text-soft);
  text-decoration: none;
}

.notification-detail-sender img {
  width: 42px;
  height: 42px;
  object-fit: cover;
  border-radius: 50%;
}

.notification-detail-sender span {
  display: grid;
  gap: 0.2rem;
}

.notification-detail-sender strong {
  color: var(--nn-text);
  font-size: 0.9rem;
}

.notification-detail-sender small {
  color: var(--nn-text-muted);
  font-size: 0.72rem;
}

.notification-detail-sender:hover strong {
  color: var(--nn-sky);
}

.notification-detail-content {
  padding: 1rem 0;
  margin-top: 1rem;
  color: var(--nn-text-soft);
  font-size: 0.9rem;
  line-height: 1.75;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  border-top: 1px solid var(--nn-line);
  border-bottom: 1px solid var(--nn-line);
}

.notification-detail-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.6rem;
  margin-top: 1rem;
}

.notification-detail-actions button {
  min-height: 38px;
  padding: 0 0.85rem;
  color: var(--nn-text-soft);
  font: inherit;
  font-size: 0.8rem;
  font-weight: 650;
  cursor: pointer;
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
  border-radius: 9px;
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease;
}

.notification-detail-actions .notification-detail-read {
  color: var(--nn-ink);
  background: var(--nn-brand);
  border-color: transparent;
}

.notification-detail-enter-active,
.notification-detail-leave-active {
  transition: opacity 0.18s ease;
}

.notification-detail-enter-active .notification-detail-dialog,
.notification-detail-leave-active .notification-detail-dialog {
  transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1);
}

.notification-detail-enter-from,
.notification-detail-leave-to {
  opacity: 0;
}

.notification-detail-enter-from .notification-detail-dialog,
.notification-detail-leave-to .notification-detail-dialog {
  transform: translateY(4px);
}

@media (max-width: 900px) {
  .notification-filters {
    top: var(--nn-sticky-top);
  }
}

@media (max-width: 720px) {
  .notification-page {
    padding: 1rem;
  }

  .notification-header {
    align-items: stretch;
    flex-direction: column;
    gap: 1rem;
  }

  .notification-actions {
    justify-content: space-between;
  }

  .notification-filters {
    top: var(--nn-sticky-top);
  }

  .notification-item {
    gap: 0.7rem;
    padding: 0.9rem;
  }

  .notification-item-heading {
    flex-direction: column;
    gap: 0.25rem;
  }

  .notification-item-heading time {
    order: -1;
  }

  .notification-detail-overlay {
    padding: 0.8rem;
  }

  .notification-detail-dialog {
    padding: 1.2rem;
    border-radius: 15px;
  }

  .notification-detail-dialog h2 {
    font-size: 1.15rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .notification-item,
  .notification-empty,
  .notification-spinner {
    animation: none;
  }

  .notification-switch-enter-active,
  .notification-switch-leave-active,
  .notification-detail-enter-active,
  .notification-detail-leave-active,
  .notification-detail-enter-active .notification-detail-dialog,
  .notification-detail-leave-active .notification-detail-dialog,
  .notification-item,
  .notification-filter,
  .mark-all-button {
    transition: none;
  }
}
</style>
