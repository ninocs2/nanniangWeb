<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { ArrowLeft, MessageCircle, Send } from 'lucide-vue-next'
import {
  fetchPrivateConversation,
  sendPrivateMessage,
  type PrivateConversation
} from '@/api/notifications'
import { normalizePublicAccount, publicProfilePath } from '@/api/users'
import { useNotificationUnread } from '@/composables/useNotificationUnread'

definePageMeta({
  title: '私聊'
})

const route = useRoute()
const router = useRouter()
const { $api } = useNuxtApp()
const { isLoggedIn, accessToken } = useAuthSession()
const { refresh: refreshUnread } = useNotificationUnread()
const conversation = ref<PrivateConversation | null>(null)
const content = ref('')
const loading = ref(false)
const sending = ref(false)
const errorMessage = ref('')
const messageList = ref<HTMLElement | null>(null)
const account = normalizePublicAccount(String(route.params.account ?? ''))

const messages = computed(() => conversation.value?.messages ?? [])
const peer = computed(() => conversation.value?.peer ?? null)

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

const scrollToLatest = async () => {
  await nextTick()
  messageList.value?.scrollTo({
    top: messageList.value.scrollHeight,
    behavior: 'smooth'
  })
}

const loadConversation = async () => {
  if (!account || !isLoggedIn.value || !accessToken.value) return
  loading.value = true
  errorMessage.value = ''
  try {
    const response = await fetchPrivateConversation(
      $api,
      accessToken.value,
      account
    )
    if (!['0', '200'].includes(String(response.code)) || !response.data) {
      throw new Error(response.message || response.msg || '私聊加载失败')
    }
    conversation.value = response.data
    await refreshUnread()
    await scrollToLatest()
  } catch {
    errorMessage.value = '私聊加载失败，请稍后重试'
  } finally {
    loading.value = false
  }
}

const sendMessage = async () => {
  const text = content.value.trim()
  if (!text || sending.value || !accessToken.value || !account) return
  if (text.length > 5000) {
    errorMessage.value = '私聊内容不能超过 5000 个字符'
    return
  }
  sending.value = true
  errorMessage.value = ''
  try {
    const response = await sendPrivateMessage(
      $api,
      accessToken.value,
      account,
      text
    )
    if (!['0', '200'].includes(String(response.code))) {
      throw new Error(response.message || response.msg || '消息发送失败')
    }
    content.value = ''
    await loadConversation()
  } catch {
    errorMessage.value = '消息发送失败，请稍后重试'
  } finally {
    sending.value = false
  }
}

const handleComposerKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault()
    void sendMessage()
  }
}

const redirectToLogin = () => {
  void router.replace('/taffy?login=1')
}

onMounted(() => {
  if (!account) {
    errorMessage.value = '私聊用户不存在'
    return
  }
  if (!isLoggedIn.value) {
    redirectToLogin()
    return
  }
  void loadConversation()
})

watch(isLoggedIn, (loggedIn) => {
  if (!loggedIn) {
    redirectToLogin()
    return
  }
  void loadConversation()
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="chat-page">
    <section class="chat-shell">
      <header class="chat-header">
        <NuxtLink
          to="/notifications?type=PRIVATE"
          class="chat-back"
          aria-label="返回私聊列表"
        >
          <ArrowLeft :size="19" />
        </NuxtLink>

        <NuxtLink
          v-if="peer"
          :to="publicProfilePath(peer.account)"
          target="_blank"
          rel="noopener noreferrer"
          class="chat-peer"
        >
          <img
            :src="peer.avatarUrl || '/yuban.png'"
            :alt="`${peer.userName || peer.account}的头像`"
          >
          <span>
            <strong>{{ peer.userName || peer.account }}</strong>
            <small>@{{ peer.account }} · 查看用户空间</small>
          </span>
        </NuxtLink>
        <span
          v-else
          class="chat-peer chat-peer--placeholder"
        >私聊</span>
      </header>

      <div
        ref="messageList"
        class="chat-messages"
        aria-live="polite"
      >
        <div
          v-if="loading && !messages.length"
          class="chat-loading"
          role="status"
        >
          <span
            class="chat-spinner"
            aria-hidden="true"
          />
          <span class="chat-sr-only">正在加载私聊…</span>
        </div>

        <div
          v-else-if="errorMessage && !messages.length"
          class="chat-empty"
          role="alert"
        >
          <p>{{ errorMessage }}</p>
          <button
            type="button"
            @click="loadConversation"
          >
            重新加载
          </button>
        </div>

        <div
          v-else-if="!messages.length"
          class="chat-empty"
        >
          <MessageCircle :size="28" />
          <p>还没有聊天消息，发一句问候吧。</p>
        </div>

        <ol
          v-else
          class="chat-message-list"
        >
          <li
            v-for="message in messages"
            :key="message.id"
            class="chat-message"
            :class="{ mine: message.mine }"
          >
            <NuxtLink
              v-if="!message.mine && peer"
              :to="publicProfilePath(peer.account)"
              target="_blank"
              rel="noopener noreferrer"
              class="chat-message-avatar"
              :aria-label="`查看 ${peer.userName || peer.account} 的用户空间`"
            >
              <img
                :src="message.senderAvatarUrl || '/yuban.png'"
                :alt="`${message.senderName || message.senderAccount}的头像`"
              >
            </NuxtLink>
            <div class="chat-message-body">
              <div class="chat-message-bubble">
                {{ message.content }}
              </div>
              <time :datetime="message.occurredAt">
                {{ formatTime(message.occurredAt) }}
              </time>
            </div>
          </li>
        </ol>
      </div>

      <form
        class="chat-composer"
        @submit.prevent="sendMessage"
      >
        <textarea
          v-model="content"
          rows="1"
          maxlength="5000"
          placeholder="输入私聊内容，Enter 发送，Shift + Enter 换行"
          aria-label="私聊内容"
          :disabled="sending"
          @keydown="handleComposerKeydown"
        />
        <button
          type="submit"
          class="chat-send"
          :disabled="sending || !content.trim()"
          aria-label="发送私聊"
          title="发送"
        >
          <Send :size="18" />
          <span>{{ sending ? '发送中' : '发送' }}</span>
        </button>
      </form>
    </section>
  </main>
</template>

<style scoped>
.chat-page {
  height: calc(100dvh - 4rem);
  min-height: 480px;
  padding: 1.5rem;
  color: var(--nn-text-soft);
}

.chat-shell {
  display: flex;
  width: min(100%, 920px);
  height: 100%;
  flex-direction: column;
  margin: 0 auto;
  overflow: hidden;
  background: color-mix(in srgb, var(--nn-raised) 78%, transparent);
  border: 1px solid rgb(148 163 184 / 14%);
  border-radius: 18px;
}

.chat-header {
  display: flex;
  min-height: 66px;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.8rem;
  padding: 0.7rem 1rem;
  background: color-mix(in srgb, var(--nn-raised) 72%, transparent);
  border-bottom: 1px solid rgb(148 163 184 / 14%);
}

.chat-back {
  display: inline-flex;
  width: 38px;
  height: 38px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  color: var(--nn-text-soft);
  text-decoration: none;
  background: rgb(148 163 184 / 7%);
  border-radius: 10px;
}

.chat-back:hover {
  color: var(--nn-text);
  background: rgb(91 206 250 / 14%);
}

.chat-peer {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.7rem;
  color: inherit;
  text-decoration: none;
}

.chat-peer img {
  width: 42px;
  height: 42px;
  flex: 0 0 auto;
  object-fit: cover;
  background: var(--nn-fill);
  border-radius: 50%;
}

.chat-peer span {
  display: grid;
  min-width: 0;
  gap: 0.15rem;
}

.chat-peer strong,
.chat-peer small {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chat-peer strong {
  color: var(--nn-text);
  font-size: 0.92rem;
}

.chat-peer small {
  color: var(--nn-text-muted);
  font-size: 0.7rem;
}

.chat-peer:hover strong {
  color: var(--nn-sky);
}

.chat-peer--placeholder {
  color: var(--nn-text-muted);
}

.chat-messages {
  min-height: 0;
  flex: 1 1 auto;
  padding: 1rem;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.chat-loading,
.chat-empty {
  display: grid;
  height: 100%;
  align-content: center;
  justify-items: center;
  gap: 0.6rem;
  color: var(--nn-text-muted);
  text-align: center;
}

.chat-spinner {
  width: 28px;
  height: 28px;
  border: 2px solid rgb(148 163 184 / 20%);
  border-top-color: var(--nn-sky);
  border-radius: 50%;
  animation: chat-spin 0.75s linear infinite;
}

.chat-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}

@keyframes chat-spin {
  to {
    transform: rotate(360deg);
  }
}

.chat-empty p {
  margin: 0;
  font-size: 0.84rem;
}

.chat-empty button {
  padding: 0.35rem 0.7rem;
  color: var(--nn-sky);
  font: inherit;
  font-size: 0.76rem;
  cursor: pointer;
  background: rgb(91 206 250 / 14%);
  border: 0;
  border-radius: 8px;
}

.chat-message-list {
  display: grid;
  gap: 0.85rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.chat-message {
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
}

.chat-message.mine {
  justify-content: flex-end;
}

.chat-message-avatar {
  display: block;
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
}

.chat-message-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 50%;
}

.chat-message-body {
  display: grid;
  max-width: min(76%, 620px);
  gap: 0.2rem;
}

.chat-message.mine .chat-message-body {
  justify-items: end;
}

.chat-message-bubble {
  padding: 0.7rem 0.85rem;
  color: var(--nn-text-soft);
  font-size: 0.86rem;
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: 4px 14px 14px;
}

.chat-message.mine .chat-message-bubble {
  color: var(--nn-text);
  background: rgb(91 206 250 / 16%);
  border: 1px solid var(--nn-line-sky);
  border-radius: 14px 4px 14px 14px;
}

.chat-message-body time {
  color: var(--nn-text-muted);
  font-size: 0.65rem;
}

.chat-composer {
  display: flex;
  flex: 0 0 auto;
  align-items: flex-end;
  gap: 0.65rem;
  padding: 0.75rem;
  background: color-mix(in srgb, var(--nn-raised) 78%, transparent);
  border-top: 1px solid rgb(148 163 184 / 14%);
}

.chat-composer textarea {
  width: 100%;
  min-height: 44px;
  max-height: 140px;
  flex: 1 1 auto;
  padding: 0.7rem 0.8rem;
  color: var(--nn-text);
  font: inherit;
  font-size: 0.86rem;
  line-height: 1.55;
  resize: vertical;
  background: var(--nn-panel);
  border: 1px solid rgb(148 163 184 / 18%);
  border-radius: 11px;
  outline: none;
}

.chat-composer textarea:focus {
  border-color: var(--nn-sky);
}

.chat-send {
  display: inline-flex;
  min-width: 82px;
  height: 44px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0 0.85rem;
  color: var(--nn-ink);
  font: inherit;
  font-size: 0.8rem;
  font-weight: 650;
  cursor: pointer;
  background: var(--nn-brand);
  border: 0;
  border-radius: 10px;
}

.chat-send:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

@media (max-width: 900px) {
  .chat-page {
    height: calc(100dvh - 64px - 56px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
    min-height: 420px;
    padding: 0;
  }

  .chat-shell {
    border-right: 0;
    border-left: 0;
    border-radius: 0;
  }
}

@media (max-width: 480px) {
  .chat-header {
    min-height: 60px;
    padding: 0.6rem 0.75rem;
  }

  .chat-messages {
    padding: 0.75rem;
  }

  .chat-message-body {
    max-width: 82%;
  }

  .chat-composer {
    padding: 0.6rem;
  }

  .chat-send {
    min-width: 44px;
    width: 44px;
    padding: 0;
  }

  .chat-send span {
    display: none;
  }
}
</style>
