<script setup lang="ts">
import {
  Bell,
  CheckCheck,
  Megaphone,
  MessageCircle,
  ShieldAlert,
  X
} from 'lucide-vue-next'
import {
  emptyNotificationUnread,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  normalizeNotificationType,
  type NotificationItem,
  type NotificationType
} from '@/api/notifications'
import { useNotificationUnread } from '@/composables/useNotificationUnread'
import { publicProfilePath } from '@/api/users'

definePageMeta({
  title: '公告与消息'
})

type NotificationFilter = 'ALL' | NotificationType

const router = useRouter()
const route = useRoute()
const { $api } = useNuxtApp()
const { isLoggedIn, accessToken } = useAuthSession()
const { unread, setUnread, refresh: refreshUnread } = useNotificationUnread()
const items = ref<NotificationItem[]>([])
const loading = ref(false)
const markingAll = ref(false)
const loadError = ref('')
const failedAvatarIds = ref(new Set<string>())
const selectedNotification = ref<NotificationItem | null>(null)

const filters: Array<{ id: NotificationFilter, label: string }> = [
  { id: 'ALL', label: '全部' },
  { id: 'ANNOUNCEMENT', label: '公告' },
  { id: 'SYSTEM', label: '系统消息' },
  { id: 'PRIVATE', label: '私聊' }
]

const normalizeFilter = (value: unknown): NotificationFilter => {
  const rawValue = Array.isArray(value) ? value[0] : value
  const valueText = String(rawValue ?? 'ALL').toUpperCase()
  return valueText === 'ANNOUNCEMENT' || valueText === 'SYSTEM' || valueText === 'PRIVATE'
    ? valueText
    : 'ALL'
}

const activeFilter = computed<NotificationFilter>(() => normalizeFilter(route.query.type))
const loadedFilter = ref<NotificationFilter>(activeFilter.value)
// 分类参数已经由后端处理；非空响应直接展示，避免二次过滤造成假空列表。
const visibleItems = computed(() => items.value)
const unreadLabel = computed(() => (
  unread.value.total > 99 ? '99+' : String(unread.value.total)
))
let notificationLoadVersion = 0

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

const notificationIcon = (type: NotificationType) => {
  const normalized = normalizeNotificationType(type)
  if (normalized === 'ANNOUNCEMENT') return Megaphone
  if (normalized === 'PRIVATE') return MessageCircle
  return ShieldAlert
}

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
  if (item.type === 'PRIVATE' && item.senderAccount) {
    void router.push(`/notifications/chat/${encodeURIComponent(item.senderAccount)}`)
    return
  }
  openNotificationDetail(item)
}

const closeNotificationDetail = () => {
  selectedNotification.value = null
}

const loadNotifications = async (refreshSummary = false) => {
  if (!isLoggedIn.value || !accessToken.value) return
  const requestFilter = activeFilter.value
  const requestVersion = ++notificationLoadVersion
  loading.value = true
  loadError.value = ''
  try {
    const listResponse = await fetchNotifications(
      $api,
      accessToken.value,
      50,
      requestFilter === 'ALL' ? undefined : requestFilter
    )
    if (requestVersion !== notificationLoadVersion) return
    if (!['0', '200'].includes(String(listResponse.code))
      || !Array.isArray(listResponse.data)) {
      throw new Error(listResponse.message || listResponse.msg || '消息加载失败')
    }
    let notificationItems = listResponse.data
    if (requestFilter !== 'ALL' && notificationItems.length === 0) {
      const fallbackResponse = await fetchNotifications($api, accessToken.value)
      if (['0', '200'].includes(String(fallbackResponse.code))
        && Array.isArray(fallbackResponse.data)) {
        notificationItems = fallbackResponse.data.filter(item => (
          normalizeNotificationType(item.type) === requestFilter
        ))
      }
    }
    if (requestVersion !== notificationLoadVersion) return
    items.value = notificationItems
    loadedFilter.value = requestFilter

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
    }
  }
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
  if (!accessToken.value || markingAll.value || unread.value.total === 0) return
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
  void router.replace('/taffy?login=1')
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
          <span class="notification-heading-icon">
            <Bell :size="23" />
          </span>
          <div>
            <p>NOTIFICATIONS</p>
            <h1>公告与消息</h1>
            <span>集中查看公告、系统消息和收到的私聊。</span>
          </div>
        </div>

        <div class="notification-actions">
          <span
            class="notification-unread"
            :class="{ empty: unread.total === 0 }"
          >
            {{ unread.total > 0 ? `${unreadLabel} 条未读` : '全部已读' }}
          </span>
          <button
            type="button"
            class="mark-all-button"
            :disabled="markingAll || unread.total === 0"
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
          <small v-else-if="filter.id === 'PRIVATE' && unread.privateMessage">
            {{ unread.privateMessage }}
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

      <div
        v-if="loading && !items.length"
        class="notification-loading"
        role="status"
      >
        <span
          class="notification-spinner"
          aria-hidden="true"
        />
        <span class="notification-sr-only">正在加载消息…</span>
      </div>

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
            v-for="item in visibleItems"
            :key="`${item.type}-${item.id}`"
            class="notification-item"
            :class="{ unread: !item.read }"
          >
            <span class="notification-type-icon">
              <NuxtLink
                v-if="item.type === 'PRIVATE'"
                :to="senderProfilePath(item)"
                target="_blank"
                rel="noopener noreferrer"
                class="notification-sender-link"
                :aria-label="`在新标签页查看 ${item.senderName || item.senderAccount || '用户'}的用户空间`"
              >
                <img
                  :src="senderAvatarUrl(item)"
                  :alt="`${item.senderName || item.senderAccount || '用户'}的头像`"
                  class="notification-sender-avatar"
                  @error="handleAvatarError(item)"
                >
              </NuxtLink>
              <component
                :is="notificationIcon(item.type)"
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
                      'notification-level--error': item.level === 'ERROR',
                      'notification-level--private': item.level === 'PRIVATE'
                    }"
                  >
                    {{ item.type === 'ANNOUNCEMENT'
                      ? '公告'
                      : item.type === 'SYSTEM' ? '系统消息' : '私聊' }}
                  </span>
                  <h2 v-if="item.type === 'PRIVATE'">
                    <NuxtLink
                      :to="senderProfilePath(item)"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="notification-sender-name"
                      @click.stop
                    >
                      {{ item.senderName || item.senderAccount }}
                    </NuxtLink>
                    发来私聊
                  </h2>
                  <h2 v-else>
                    {{ item.title }}
                  </h2>
                </div>
                <time :datetime="item.occurredAt">
                  {{ formatTime(item.occurredAt) }}
                </time>
              </div>

              <button
                type="button"
                class="notification-content-preview"
                :aria-label="`查看消息详情：${item.title}`"
                @click="openNotificationContent(item)"
              >
                {{ item.content }}
              </button>

              <div class="notification-item-footer">
                <button
                  v-if="!item.read"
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
          <p>新的公告、系统消息和私聊会显示在这里。</p>
        </div>
      </Transition>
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
                  'notification-level--error': selectedNotification.level === 'ERROR',
                  'notification-level--private': selectedNotification.level === 'PRIVATE'
                }"
              >
                {{ selectedNotification.type === 'ANNOUNCEMENT'
                  ? '公告'
                  : selectedNotification.type === 'SYSTEM' ? '系统消息' : '私聊' }}
              </span>
              <time :datetime="selectedNotification.occurredAt">
                {{ formatTime(selectedNotification.occurredAt) }}
              </time>
            </div>

            <h2 id="notification-detail-title">
              {{ selectedNotification.title }}
            </h2>

            <NuxtLink
              v-if="selectedNotification.type === 'PRIVATE'"
              :to="senderProfilePath(selectedNotification)"
              target="_blank"
              rel="noopener noreferrer"
              class="notification-detail-sender"
            >
              <img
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
  padding: 2rem;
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
  padding-bottom: 1.4rem;
  border-bottom: 1px solid rgb(148 163 184 / 14%);
}

.notification-heading {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.9rem;
}

.notification-heading-icon {
  display: grid;
  width: 50px;
  height: 50px;
  flex: 0 0 auto;
  color: var(--nn-sky);
  background: rgb(91 206 250 / 16%);
  border: 1px solid rgb(91 206 250 / 24%);
  border-radius: 14px;
  place-items: center;
}

.notification-heading p {
  margin: 0 0 0.2rem;
  color: var(--nn-sky);
  font-size: 0.68rem;
  font-weight: 750;
  letter-spacing: 0.14em;
}

.notification-heading h1 {
  margin: 0;
  color: var(--nn-text);
  font-size: 1.55rem;
}

.notification-heading div > span {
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
  background: rgb(148 163 184 / 6%);
  border-color: rgb(148 163 184 / 12%);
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
  min-height: 38px;
  padding: 0 0.8rem;
  color: var(--nn-ink);
  font: inherit;
  font-size: 0.78rem;
  font-weight: 650;
  background: var(--nn-brand);
  border-radius: 9px;
}

.mark-all-button:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.notification-filters {
  display: flex;
  position: sticky;
  top: 0;
  z-index: 30;
  width: 100%;
  height: 62px;
  min-height: 62px;
  align-items: stretch;
  gap: 0.35rem;
  padding: 0;
  margin: 1rem 0;
  overflow-x: auto;
  background: color-mix(in srgb, var(--nn-raised) 88%, transparent);
  border: 1px solid rgb(148 163 184 / 14%);
  border-radius: 12px;
  backdrop-filter: blur(18px);
  scrollbar-width: none;
}

.notification-filters::-webkit-scrollbar {
  display: none;
}

.notification-filter {
  display: inline-flex;
  width: 120px;
  min-height: 0;
  height: 100%;
  flex: 0 0 120px;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 0 1.25rem;
  color: var(--nn-text-muted);
  font: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 0;
}

.notification-filter:hover,
.notification-filter.active {
  color: var(--nn-text);
  background: rgb(91 206 250 / 14%);
}

.notification-filter.active {
  box-shadow: inset 0 -2px var(--nn-sky);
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

.notification-loading,
.notification-empty {
  display: grid;
  min-height: 260px;
  align-content: center;
  justify-items: center;
  color: var(--nn-text-muted);
}

.notification-spinner {
  width: 26px;
  height: 26px;
  border: 2px solid rgb(148 163 184 / 20%);
  border-top-color: var(--nn-sky);
  border-radius: 50%;
  animation: notification-spin 0.75s linear infinite;
}

.notification-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  white-space: nowrap;
  border: 0;
  clip: rect(0, 0, 0, 0);
  clip-path: inset(50%);
}

@keyframes notification-spin {
  to {
    transform: rotate(360deg);
  }
}

.notification-empty {
  gap: 0.45rem;
  background: var(--nn-panel);
  border: 1px dashed rgb(148 163 184 / 16%);
  border-radius: 18px;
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
  gap: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}

.notification-item {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr);
  gap: 0.65rem;
  padding: 0.75rem 0.1rem;
  background: transparent;
  border: 0;
  border-bottom: 1px solid rgb(148 163 184 / 18%);
  border-radius: 0;
}

.notification-item.unread {
  box-shadow: inset 2px 0 0 var(--nn-brand-narrow);
}

.notification-item:last-child {
  border-bottom: 0;
}

.notification-type-icon {
  display: grid;
  width: 34px;
  height: 34px;
  color: var(--nn-sky);
  background: transparent;
  border: 0;
  border-radius: 0;
  place-items: center;
}

.notification-sender-avatar {
  width: 100%;
  height: 100%;
  object-fit: cover;
  background: var(--nn-fill);
  border-radius: 50%;
}

.notification-sender-link {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 50%;
}

.notification-sender-link:hover .notification-sender-avatar {
  filter: brightness(1.12);
}

.notification-item.unread .notification-type-icon {
  color: var(--nn-sky);
}

.notification-body {
  min-width: 0;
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
  cursor: pointer;
  background: transparent;
  border: 0;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.notification-content-preview:hover {
  color: var(--nn-text);
}

.notification-item-footer {
  display: flex;
  min-height: 20px;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-top: 0.35rem;
  color: var(--nn-text-muted);
  font-size: 0.72rem;
}

.notification-item-footer button {
  padding: 0.18rem 0.48rem;
  margin-left: auto;
  color: var(--nn-sky);
  font-size: 0.72rem;
  background: rgb(91 206 250 / 14%);
  border-radius: 7px;
}

.notification-switch-enter-active,
.notification-switch-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.notification-switch-enter-from {
  opacity: 0;
  transform: translateY(8px);
}

.notification-switch-leave-to {
  opacity: 0;
  transform: translateY(-5px);
}

.notification-detail-overlay {
  display: grid;
  position: fixed;
  inset: 0;
  z-index: 2000;
  padding: 1.25rem;
  overflow-y: auto;
  overscroll-behavior: contain;
  background: var(--nn-media);
  place-items: center;
}

.notification-detail-dialog {
  position: relative;
  width: min(100%, 580px);
  max-height: min(80dvh, 720px);
  padding: 1.5rem;
  overflow-y: auto;
  color: var(--nn-text-soft);
  background: var(--nn-well);
  border: 1px solid rgb(148 163 184 / 20%);
  border-radius: 18px;
  box-shadow: 0 28px 80px rgb(0 0 0 / 48%);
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
  background: var(--nn-fill);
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
  border-top: 1px solid rgb(148 163 184 / 14%);
  border-bottom: 1px solid rgb(148 163 184 / 14%);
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
  border: 1px solid rgb(148 163 184 / 14%);
  border-radius: 9px;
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
  transition: transform 0.18s ease;
}

.notification-detail-enter-from,
.notification-detail-leave-to {
  opacity: 0;
}

.notification-detail-enter-from .notification-detail-dialog,
.notification-detail-leave-to .notification-detail-dialog {
  transform: translateY(8px) scale(0.98);
}

@media (max-width: 900px) {
  .notification-filters {
    top: calc(64px + env(safe-area-inset-top));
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

  .notification-heading {
    align-items: flex-start;
  }

  .notification-heading-icon {
    width: 44px;
    height: 44px;
  }

  .notification-heading h1 {
    font-size: 1.35rem;
  }

  .notification-actions {
    justify-content: space-between;
  }

  .notification-filters {
    height: 54px;
    min-height: 54px;
    margin-top: 0.8rem;
  }

  .notification-item {
    grid-template-columns: 30px minmax(0, 1fr);
    gap: 0.55rem;
    padding: 0.65rem 0;
  }

  .notification-type-icon {
    width: 30px;
    height: 30px;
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
</style>
