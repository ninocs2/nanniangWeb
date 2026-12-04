<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { MessageCircle } from 'lucide-vue-next'
import {
  fetchPrivateConversationList,
  type PrivateConversationPreview
} from '@/api/notifications'
import { useNotificationUnread } from '@/composables/useNotificationUnread'

const route = useRoute()
const router = useRouter()
const { $api } = useNuxtApp()
const { isLoggedIn, accessToken } = useAuthSession()
const { unread, refresh: refreshUnread } = useNotificationUnread()
const conversations = ref<PrivateConversationPreview[]>([])
const loading = ref(false)
const loadError = ref('')
const hasActiveConversation = computed(() => Boolean(route.params.account))

const formatTime = (value: string) => {
  const normalized = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : `${value}Z`
  const date = new Date(normalized)
  if (!Number.isFinite(date.getTime())) return '时间未知'
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Shanghai'
  }).format(date)
}

const loadConversations = async () => {
  if (!isLoggedIn.value || !accessToken.value) return
  loading.value = true
  loadError.value = ''
  try {
    const response = await fetchPrivateConversationList($api, accessToken.value)
    if (!['0', '200'].includes(String(response.code))
      || !Array.isArray(response.data)) {
      throw new Error(response.message || response.msg || '私聊列表加载失败')
    }
    conversations.value = response.data
    await refreshUnread()
  } catch {
    loadError.value = '私聊列表加载失败，请稍后重试'
  } finally {
    loading.value = false
  }
}

const openConversation = (account: string) => {
  void router.push(`/notifications/chat/${encodeURIComponent(account)}`)
}

onMounted(() => {
  if (!isLoggedIn.value) {
    void router.replace('/taffy?login=1')
    return
  }
  void loadConversations()
})

watch(isLoggedIn, (loggedIn) => {
  if (!loggedIn) {
    void router.replace('/taffy?login=1')
    return
  }
  void loadConversations()
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="chat-layout-page">
    <section
      class="chat-layout-shell"
      :class="{ 'has-active-chat': hasActiveConversation }"
    >
      <aside class="chat-sidebar">
        <header class="chat-sidebar-header">
          <span class="chat-sidebar-icon">
            <MessageCircle :size="21" />
          </span>
          <div>
            <p>PRIVATE MESSAGES</p>
            <h1>私聊</h1>
          </div>
          <strong
            v-if="unread.privateMessage"
            class="chat-sidebar-unread"
          >
            {{ unread.privateMessage > 99 ? '99+' : unread.privateMessage }}
          </strong>
        </header>

        <div
          v-if="loadError"
          class="chat-sidebar-error"
          role="alert"
        >
          <span>{{ loadError }}</span>
          <button
            type="button"
            @click="loadConversations"
          >
            重试
          </button>
        </div>

        <div
          v-if="loading && !conversations.length"
          class="chat-sidebar-loading"
          role="status"
        >
          <span
            class="chat-sidebar-spinner"
            aria-hidden="true"
          />
          <span class="chat-sr-only">正在加载私聊会话…</span>
        </div>

        <ol
          v-else-if="conversations.length"
          class="chat-conversation-list"
        >
          <li
            v-for="(conversation, index) in conversations"
            :key="conversation.account"
          >
            <button
              type="button"
              class="chat-conversation"
              :class="{
                unread: conversation.unreadCount > 0,
                active: route.params.account === conversation.account
              }"
              :style="{ '--row-index': Math.min(index, 8) }"
              @click="openConversation(conversation.account)"
            >
              <img
                class="nn-ring"
                :src="conversation.avatarUrl || '/yuban.png'"
                :alt="`${conversation.userName || conversation.account}的头像`"
              >
              <span class="chat-conversation-copy">
                <span>
                  <strong>{{ conversation.userName || conversation.account }}</strong>
                  <small>@{{ conversation.account }}</small>
                </span>
                <span>{{ conversation.content }}</span>
              </span>
              <span class="chat-conversation-meta">
                <time :datetime="conversation.occurredAt">
                  {{ formatTime(conversation.occurredAt) }}
                </time>
                <strong v-if="conversation.unreadCount">
                  {{ conversation.unreadCount > 99 ? '99+' : conversation.unreadCount }}
                </strong>
              </span>
            </button>
          </li>
        </ol>

        <div
          v-else
          class="chat-sidebar-empty"
        >
          <MessageCircle :size="25" />
          <strong>还没有私聊会话</strong>
        </div>
      </aside>

      <section class="chat-detail-pane">
        <NuxtPage />
      </section>
    </section>
  </main>
</template>

<style scoped>
.chat-layout-page {
  box-sizing: border-box;
  height: 100dvh;
  min-height: 0;
  padding: 1rem 1.25rem 1.25rem;
  overflow: hidden;
  color: var(--nn-text-soft);
}

.chat-layout-shell {
  display: grid;
  width: min(100%, 1200px);
  height: 100%;
  grid-template-columns: minmax(270px, 320px) minmax(0, 1fr);
  margin: 0 auto;
  overflow: hidden;
  background: var(--nn-card);
  border: 1px solid var(--nn-line);
  border-radius: 16px;
}

.chat-sidebar {
  display: flex;
  min-width: 0;
  min-height: 0;
  flex-direction: column;
  overflow-y: auto;
  background: var(--nn-surface);
  border-right: 1px solid var(--nn-line);
}

.chat-sidebar-header {
  display: flex;
  min-height: 70px;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.7rem;
  padding: 0.8rem;
  border-bottom: 1px solid var(--nn-line);
}

.chat-sidebar-icon {
  display: grid;
  width: 38px;
  height: 38px;
  flex: 0 0 auto;
  color: var(--nn-sky);
  background: rgb(91 206 250 / 12%);
  border: 1px solid var(--nn-line-sky);
  border-radius: 11px;
  place-items: center;
}

.chat-sidebar-header div {
  min-width: 0;
}

.chat-sidebar-header p {
  margin: 0;
  color: var(--nn-sky);
  font-size: 0.58rem;
  font-weight: 750;
  letter-spacing: 0.1em;
}

.chat-sidebar-header h1 {
  margin: 0.1rem 0 0;
  color: var(--nn-text);
  font-size: 1.15rem;
}

.chat-sidebar-unread {
  display: grid;
  min-width: 22px;
  height: 22px;
  padding: 0 0.3rem;
  margin-left: auto;
  color: var(--nn-ink);
  font-size: 0.62rem;
  font-weight: 750;
  background: var(--nn-brand);
  border-radius: 999px;
  place-items: center;
}

.chat-conversation-list {
  display: grid;
  gap: 0.2rem;
  padding: 0.45rem;
  margin: 0;
  list-style: none;
}

.chat-conversation {
  display: grid;
  position: relative;
  width: 100%;
  grid-template-columns: 42px minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.65rem;
  padding: 0.7rem;
  overflow: hidden;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 12px;
  animation: chat-row-in 0.22s cubic-bezier(0.22, 1, 0.36, 1) both;
  animation-delay: calc(var(--row-index, 0) * 28ms);
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease;
}

.chat-conversation:hover {
  background: var(--nn-fill);
  border-color: var(--nn-line);
}

.chat-conversation.active {
  background: rgb(91 206 250 / 14%);
  border-color: var(--nn-line-sky);
  box-shadow: inset 0 0 0 1px var(--nn-line-sky);
}

.chat-conversation.unread::before {
  content: "";
  position: absolute;
  top: 0.45rem;
  bottom: 0.45rem;
  left: 0;
  width: 2px;
  background: var(--nn-brand-narrow);
}

.chat-conversation:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

.chat-conversation img {
  width: 42px;
  height: 42px;
  object-fit: cover;
  border-radius: 50%;
}

.chat-conversation-copy {
  display: grid;
  min-width: 0;
  gap: 0.25rem;
}

.chat-conversation-copy > span:first-child {
  display: flex;
  min-width: 0;
  align-items: baseline;
  gap: 0.3rem;
}

.chat-conversation-copy strong {
  overflow: hidden;
  color: var(--nn-text);
  font-size: 0.8rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chat-conversation-copy small {
  color: var(--nn-text-muted);
  font-size: 0.64rem;
}

.chat-conversation-copy > span:last-child {
  overflow: hidden;
  color: var(--nn-text-muted);
  font-size: 0.72rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chat-conversation-meta {
  display: grid;
  justify-items: end;
  gap: 0.3rem;
}

.chat-conversation-meta time {
  color: var(--nn-text-muted);
  font-size: 0.58rem;
  white-space: nowrap;
}

.chat-conversation-meta strong {
  display: grid;
  min-width: 18px;
  height: 18px;
  padding: 0 0.25rem;
  color: var(--nn-ink);
  font-size: 0.62rem;
  font-weight: 750;
  background: var(--nn-brand);
  border-radius: 999px;
  place-items: center;
}

.chat-sidebar-loading,
.chat-sidebar-empty {
  display: grid;
  min-height: 220px;
  align-content: center;
  justify-items: center;
  gap: 0.45rem;
  padding: 1rem;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
  text-align: center;
}

.chat-sidebar-spinner {
  width: 22px;
  height: 22px;
  border: 2px solid var(--nn-line);
  border-top-color: var(--nn-sky);
  border-radius: 50%;
  animation: chat-row-spin 0.75s linear infinite;
}

.chat-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  white-space: nowrap;
  border: 0;
  clip-path: inset(50%);
}

@keyframes chat-row-in {
  from {
    opacity: 0;
    transform: translateY(4px);
  }

  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes chat-row-spin {
  to {
    transform: rotate(360deg);
  }
}

.chat-sidebar-empty strong {
  color: var(--nn-text-soft);
}

.chat-sidebar-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.55rem;
  margin: 0.45rem;
  color: #fca5a5;
  font-size: 0.72rem;
  background: rgb(127 29 29 / 15%);
  border-radius: 8px;
}

.chat-sidebar-error button {
  color: #fff;
  font: inherit;
  cursor: pointer;
  background: rgb(239 68 68 / 24%);
  border: 0;
  border-radius: 6px;
}

.chat-detail-pane {
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.chat-detail-pane :deep(.chat-page) {
  height: 100%;
  min-height: 0;
  padding: 0;
}

.chat-detail-pane :deep(.chat-shell) {
  height: 100%;
  border: 0;
  border-radius: 0;
}

@media (max-width: 900px) {
  .chat-layout-page {
    height: calc(100dvh - 64px - 56px - env(safe-area-inset-top)
      - env(safe-area-inset-bottom));
    min-height: 0;
    padding: 0;
    overflow: hidden;
  }

  .chat-layout-shell {
    display: flex;
    width: 200%;
    border: 0;
    border-radius: 0;
    transform: translateX(0);
    transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
  }

  .chat-layout-shell.has-active-chat {
    transform: translateX(-50%);
  }

  .chat-sidebar,
  .chat-detail-pane {
    display: block;
    width: 50%;
    height: 100%;
    flex: 0 0 50%;
  }

  .chat-sidebar {
    border-right: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .chat-conversation,
  .chat-sidebar-spinner {
    animation: none;
  }

  .chat-conversation,
  .chat-layout-shell {
    transition: none;
  }
}
</style>
