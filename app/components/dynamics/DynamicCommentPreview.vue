<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { MessageCircle } from 'lucide-vue-next'
import type { DynamicCommentSummary } from '@/api/dynamics'

const props = withDefaults(defineProps<{
  summary?: DynamicCommentSummary
  pending?: boolean
  defaultAvatar: string
  limit?: number
}>(), {
  summary: undefined,
  pending: false,
  limit: 3
})

const { t } = useI18n()
const { formatNumber } = useLocaleIntl()

const comments = computed(() => (
  Array.isArray(props.summary?.comments)
    ? props.summary.comments.slice(0, props.limit)
    : []
))

const commentCount = computed(() => {
  const count = Number(props.summary?.commentCount)
  return Number.isFinite(count) && count > 0 ? count : 0
})

const avatarFor = (url: string | null | undefined) => (
  typeof url === 'string' && url.trim() ? url : props.defaultAvatar
)
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <div class="comment-preview">
    <header class="comment-preview-head">
      <span class="comment-preview-title">
        <MessageCircle
          :size="14"
          aria-hidden="true"
        />
        {{ t('dynamics.comment.title') }}
      </span>
      <span
        v-if="pending"
        class="nn-skeleton comment-count-skeleton"
        aria-hidden="true"
      />
      <strong
        v-else
        class="comment-preview-count"
      >{{ formatNumber(commentCount) }}</strong>
    </header>

    <div
      v-if="pending"
      class="comment-preview-skeleton"
      aria-hidden="true"
    >
      <div
        v-for="index in 2"
        :key="index"
        class="comment-skeleton-row"
      >
        <span class="nn-skeleton comment-avatar-skeleton" />
        <span class="comment-skeleton-copy">
          <span class="nn-skeleton comment-name-skeleton" />
          <span class="nn-skeleton comment-text-skeleton" />
        </span>
      </div>
    </div>

    <ul
      v-else-if="comments.length"
      class="comment-preview-list"
    >
      <li
        v-for="comment in comments"
        :key="comment.id"
        class="comment-preview-item"
      >
        <img
          class="comment-avatar"
          :src="avatarFor(comment.userAvatarUrl)"
          :alt="t('dynamics.user.avatarAlt', { name: comment.userName || comment.userAccount })"
          width="26"
          height="26"
          loading="lazy"
          decoding="async"
        >
        <div class="comment-copy">
          <span class="comment-author">
            <strong>{{ comment.userName || comment.userAccount }}</strong>
            <small v-if="comment.userAccount">@{{ comment.userAccount }}</small>
          </span>
          <p class="comment-text">
            {{ comment.content }}
          </p>
        </div>
      </li>
    </ul>

    <p
      v-else
      class="comment-preview-empty"
    >
      {{ t('dynamics.comment.emptyShort') }}
    </p>
  </div>
</template>

<style scoped>
.comment-preview {
  display: grid;
  min-width: 0;
  align-content: start;
  gap: 0.55rem;
}

.comment-preview-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  color: var(--nn-text-muted);
  font-size: 0.76rem;
}

.comment-preview-title {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-weight: 650;
}

.comment-preview-count {
  color: var(--nn-sky);
  font-size: 0.78rem;
  font-weight: 700;
}

.comment-count-skeleton {
  width: 1.4rem;
  height: 0.7rem;
}

.comment-preview-skeleton {
  display: grid;
  gap: 0.6rem;
}

.comment-skeleton-row {
  display: grid;
  grid-template-columns: 26px minmax(0, 1fr);
  gap: 0.5rem;
}

.comment-avatar-skeleton {
  width: 26px;
  height: 26px;
  border-radius: 50%;
}

.comment-skeleton-copy {
  display: grid;
  align-content: start;
  gap: 0.32rem;
}

.comment-name-skeleton {
  width: 42%;
  height: 0.58rem;
}

.comment-text-skeleton {
  width: 100%;
  height: 0.56rem;
}

.comment-preview-list {
  display: grid;
  gap: 0.6rem;
  padding: 0;
  margin: 0;
  list-style: none;
}

.comment-preview-item {
  display: grid;
  min-width: 0;
  grid-template-columns: 26px minmax(0, 1fr);
  align-items: start;
  gap: 0.5rem;
}

.comment-avatar {
  width: 26px;
  height: 26px;
  object-fit: cover;
  background: var(--nn-well);
  border-radius: 50%;
}

.comment-copy {
  min-width: 0;
}

.comment-author {
  display: flex;
  min-width: 0;
  align-items: baseline;
  gap: 0.25rem;
}

.comment-author strong {
  overflow: hidden;
  color: var(--nn-text-soft);
  font-size: 0.73rem;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.comment-author small {
  overflow: hidden;
  color: var(--nn-text-muted);
  font-size: 0.63rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.comment-text {
  display: -webkit-box;
  margin: 0.18rem 0 0;
  overflow: hidden;
  color: var(--nn-text-muted);
  font-size: 0.75rem;
  line-height: 1.55;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.comment-preview-empty {
  margin: 0;
  color: var(--nn-text-muted);
  font-size: 0.75rem;
}

/* 窄容器只保留一条最新评论，但数量仍然展示。 */
@container dynamics-feed (max-width: 839px) {
  .comment-preview-list {
    gap: 0.45rem;
  }

  .comment-preview-item:nth-child(n+2) {
    display: none;
  }
}
</style>
