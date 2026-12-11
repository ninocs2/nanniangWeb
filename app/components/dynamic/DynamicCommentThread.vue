<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { Reply, Trash2 } from 'lucide-vue-next'
import type { DynamicComment } from '@/api/dynamics'
import { publicProfilePath } from '@/api/users'
import { parseApiDate } from '@/utils/api-time'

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

const { t } = useI18n()
const { formatDateTime } = useLocaleIntl()

const canDelete = computed(() => (
  props.canManageDynamic
  || (Boolean(props.currentUserAccount)
    && props.currentUserAccount === props.comment.userAccount)
))

/* 后端返回的是不带时区的 UTC 时间，先解析再按当前语言格式化。 */
const TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Shanghai'
}
const formatTime = (value: string) => {
  const date = parseApiDate(value)
  return date ? formatDateTime(date, TIME_OPTIONS) : t('dynamics.time.unknown')
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <article
    class="comment-thread"
    :class="{ 'is-root': depth === 0, 'is-deep': depth >= 3 }"
  >
    <div class="comment-main">
      <NuxtLink
        :to="publicProfilePath(comment.userAccount)"
        class="comment-avatar"
        :aria-label="t('dynamics.user.profileAria', { name: comment.userName || comment.userAccount })"
      >
        <img
          :src="comment.avatarUrl || defaultAvatarUrl"
          :alt="t('dynamics.user.avatarAlt', { name: comment.userName || comment.userAccount })"
          width="36"
          height="36"
          loading="lazy"
          decoding="async"
        >
      </NuxtLink>

      <div class="comment-body">
        <header class="comment-head">
          <NuxtLink
            :to="publicProfilePath(comment.userAccount)"
            class="comment-author"
          >
            <strong>{{ comment.userName || comment.userAccount }}</strong>
            <span>@{{ comment.userAccount }}</span>
          </NuxtLink>
          <time :datetime="comment.createdAt">{{ formatTime(comment.createdAt) }}</time>
        </header>

        <p class="comment-text">
          <span
            v-if="comment.replyToUserName"
            class="comment-reply-to"
          >{{ t('dynamics.comment.replyTo', { name: `@${comment.replyToUserName}` }) }}</span>
          {{ comment.content }}
        </p>

        <div class="comment-actions">
          <button
            type="button"
            class="comment-action"
            @click="emit('reply', comment)"
          >
            <Reply
              :size="13"
              aria-hidden="true"
            />
            {{ t('dynamics.comment.reply') }}
          </button>
          <button
            v-if="canDelete"
            type="button"
            class="comment-action comment-delete"
            @click="emit('delete', comment)"
          >
            <Trash2
              :size="13"
              aria-hidden="true"
            />
            {{ t('common.delete') }}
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
  min-width: 0;
}

.comment-thread + .comment-thread {
  margin-top: 0.15rem;
}

.comment-main {
  display: flex;
  align-items: flex-start;
  gap: 0.7rem;
  padding: 0.7rem 0.55rem;
  border-radius: 10px;
  transition: background-color 0.2s ease;
}

.comment-thread.is-root > .comment-main {
  border-bottom: 1px solid var(--nn-line);
  border-radius: 10px 10px 0 0;
}

.comment-avatar {
  display: block;
  width: 36px;
  height: 36px;
  flex: 0 0 auto;
}

.comment-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  background: var(--nn-well);
  border-radius: 50%;
}

.comment-body {
  min-width: 0;
  flex: 1 1 auto;
}

.comment-head {
  display: flex;
  min-width: 0;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.8rem;
}

.comment-author {
  display: inline-flex;
  min-width: 0;
  align-items: baseline;
  gap: 0.3rem;
  color: inherit;
  text-decoration: none;
}

.comment-author strong {
  overflow: hidden;
  color: var(--nn-text);
  font-size: 0.84rem;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.comment-author span {
  overflow: hidden;
  color: var(--nn-text-muted);
  font-size: 0.69rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.comment-head time {
  flex: 0 0 auto;
  color: var(--nn-text-muted);
  font-size: 0.67rem;
  font-variant-numeric: tabular-nums;
}

.comment-text {
  margin: 0.4rem 0 0;
  color: var(--nn-text-soft);
  font-size: 0.86rem;
  line-height: 1.7;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.comment-reply-to {
  color: var(--nn-sky);
}

.comment-actions {
  display: flex;
  align-items: center;
  gap: 0.15rem;
  margin-top: 0.25rem;
  margin-left: -0.35rem;
}

.comment-action {
  display: inline-flex;
  min-height: 30px;
  align-items: center;
  gap: 0.25rem;
  padding: 0 0.4rem;
  color: var(--nn-text-muted);
  font: inherit;
  font-size: 0.69rem;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 7px;
  transition:
    color 0.2s ease,
    background-color 0.2s ease;
}

.comment-action:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 1px;
}

.comment-delete {
  color: var(--nn-text-muted);
}

.comment-replies {
  margin-left: 1.1rem;
  padding-left: 0.6rem;
  border-left: 1px solid rgb(91 206 250 / 14%);
}

/* 超过三层后不再继续缩进，避免深层回复在手机上被挤成细条。 */
.comment-thread.is-deep > .comment-replies {
  margin-left: 0;
  padding-left: 0;
  border-left: 0;
}

@media (hover: hover) and (pointer: fine) {
  .comment-main:hover {
    background: var(--nn-fill);
  }

  .comment-author:hover strong {
    color: var(--nn-sky);
  }

  .comment-action:hover {
    color: var(--nn-sky);
    background: rgb(91 206 250 / 10%);
  }

  .comment-delete:hover {
    color: #fca5a5;
    background: rgb(239 68 68 / 10%);
  }
}

@media (max-width: 620px) {
  .comment-main {
    gap: 0.55rem;
    padding: 0.65rem 0.35rem;
  }

  .comment-avatar {
    width: 32px;
    height: 32px;
  }

  .comment-head {
    flex-direction: column;
    gap: 0.15rem;
  }

  .comment-text {
    font-size: 0.85rem;
    line-height: 1.68;
  }

  .comment-action {
    min-height: 40px;
    font-size: 0.72rem;
  }

  .comment-replies {
    margin-left: 0.55rem;
    padding-left: 0.4rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .comment-main,
  .comment-action {
    transition: none;
  }
}
</style>
