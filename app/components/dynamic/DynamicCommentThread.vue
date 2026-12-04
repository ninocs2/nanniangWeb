<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { Reply, Trash2 } from 'lucide-vue-next'
import type { DynamicComment } from '@/api/dynamics'
import { publicProfilePath } from '@/api/users'

const props = withDefaults(defineProps<{
  comment: DynamicComment
  defaultAvatarUrl: string
  depth?: number
  currentUserAccount?: string
  canManageDynamic?: boolean
}>(), {
  depth: 0,
  currentUserAccount: '',
  canManageDynamic: false
})

const emit = defineEmits<{
  reply: [comment: DynamicComment]
  delete: [comment: DynamicComment]
}>()

const displayDepth = computed(() => Math.min(props.depth, 3))
const canDelete = computed(() => (
  props.canManageDynamic
  || (Boolean(props.currentUserAccount)
    && props.currentUserAccount === props.comment.userAccount)
))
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
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <article
    class="comment-thread"
    :style="{ '--comment-depth': displayDepth }"
  >
    <div class="comment-main">
      <NuxtLink
        :to="publicProfilePath(comment.userAccount)"
        class="comment-avatar"
        :aria-label="`查看 ${comment.userName || comment.userAccount} 的用户空间`"
      >
        <img
          :src="comment.avatarUrl || defaultAvatarUrl"
          :alt="`${comment.userName || comment.userAccount}的头像`"
        >
      </NuxtLink>
      <div class="comment-body">
        <header>
          <NuxtLink :to="publicProfilePath(comment.userAccount)">
            <strong>{{ comment.userName || comment.userAccount }}</strong>
            <span>@{{ comment.userAccount }}</span>
          </NuxtLink>
          <time :datetime="comment.createdAt">{{ formatTime(comment.createdAt) }}</time>
        </header>
        <p>
          <span v-if="comment.replyToUserName">回复 @{{ comment.replyToUserName }}：</span>
          {{ comment.content }}
        </p>
        <div class="comment-actions">
          <button
            type="button"
            @click="emit('reply', comment)"
          >
            <Reply :size="13" />
            回复
          </button>
          <button
            v-if="canDelete"
            type="button"
            class="comment-delete"
            @click="emit('delete', comment)"
          >
            <Trash2 :size="13" />
            删除
          </button>
        </div>
      </div>
    </div>

    <div
      v-if="comment.replies?.length"
      class="comment-replies"
    >
      <DynamicCommentThread
        v-for="reply in comment.replies"
        :key="reply.id"
        :comment="reply"
        :default-avatar-url="defaultAvatarUrl"
        :depth="depth + 1"
        :current-user-account="currentUserAccount"
        :can-manage-dynamic="canManageDynamic"
        @reply="emit('reply', $event)"
        @delete="emit('delete', $event)"
      />
    </div>
  </article>
</template>

<style scoped>
.comment-thread {
  margin-left: calc(var(--comment-depth, 0) * 0.85rem);
}

.comment-main {
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
  padding: 0.8rem 0;
  border-bottom: 1px solid rgb(148 163 184 / 10%);
}

.comment-avatar {
  display: block;
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
}

.comment-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 50%;
}

.comment-body {
  min-width: 0;
  flex: 1 1 auto;
}

.comment-body header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.8rem;
}

.comment-body header a {
  display: inline-flex;
  min-width: 0;
  align-items: baseline;
  gap: 0.3rem;
  color: inherit;
  text-decoration: none;
}

.comment-body header strong {
  color: var(--nn-text);
  font-size: 0.82rem;
}

.comment-body header a span {
  color: var(--nn-text-muted);
  font-size: 0.68rem;
}

.comment-body header a:hover strong {
  color: var(--nn-sky);
}

.comment-body header time {
  flex: 0 0 auto;
  color: var(--nn-text-muted);
  font-size: 0.65rem;
}

.comment-body p {
  margin: 0.45rem 0 0;
  color: var(--nn-text-soft);
  font-size: 0.84rem;
  line-height: 1.65;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.comment-body p span {
  color: var(--nn-sky);
}

.comment-actions {
  display: flex;
  align-items: center;
  gap: 0.2rem;
  margin-top: 0.3rem;
}

.comment-body button {
  display: inline-flex;
  min-height: 26px;
  align-items: center;
  gap: 0.25rem;
  padding: 0 0.4rem;
  color: var(--nn-text-muted);
  font: inherit;
  font-size: 0.68rem;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 6px;
}

.comment-body button:hover {
  color: var(--nn-sky);
  background: rgb(91 206 250 / 10%);
}

.comment-body .comment-delete:hover {
  color: #fca5a5;
  background: rgb(239 68 68 / 10%);
}

.comment-replies {
  margin-left: 1rem;
  padding-left: 0.5rem;
  border-left: 1px solid rgb(91 206 250 / 12%);
}

@media (max-width: 620px) {
  .comment-thread {
    margin-left: calc(var(--comment-depth, 0) * 0.45rem);
  }

  .comment-replies {
    margin-left: 0.35rem;
    padding-left: 0.35rem;
  }

  .comment-body header {
    flex-direction: column;
    gap: 0.2rem;
  }
}
</style>
