<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  ArrowUpRight,
  MapPin,
  Pin
} from 'lucide-vue-next'
import type {
  DynamicCommentSummary,
  DynamicItem,
  DynamicMedia
} from '@/api/dynamics'
import DynamicCommentPreview from '@/components/dynamics/DynamicCommentPreview.vue'

const props = withDefaults(defineProps<{
  item: DynamicItem
  defaultAvatar: string
  timeLabel: string
  location: string
  summary?: DynamicCommentSummary
  commentsPending?: boolean
}>(), {
  summary: undefined,
  commentsPending: false
})

const text = (value: unknown): string => (
  typeof value === 'string' ? value.trim() : ''
)

const { t } = useI18n()

const authorName = computed(() => (
  text(props.item.userName) || text(props.item.userAccount) || t('dynamics.user.anonymous')
))
const account = computed(() => text(props.item.userAccount))

const avatarFailed = ref(false)
const avatarSrc = computed(() => (
  !avatarFailed.value && text(props.item.userAvatarUrl)
    ? text(props.item.userAvatarUrl)
    : props.defaultAvatar
))
const handleAvatarError = () => {
  avatarFailed.value = true
}
watch(() => props.item.userAvatarUrl, () => {
  avatarFailed.value = false
})

const content = computed(() => (
  typeof props.item.content === 'string' ? props.item.content : ''
))
const hasContent = computed(() => content.value.trim().length > 0)

const media = computed<DynamicMedia[]>(() => {
  if (!Array.isArray(props.item.media)) return []
  return props.item.media.filter((entry): entry is DynamicMedia => {
    if (!entry || typeof entry !== 'object') return false
    if (entry.mediaType === 'IMAGE') {
      return typeof entry.url === 'string' && entry.url.trim().length > 0
    }
    if (entry.mediaType === 'VIDEO') {
      const id = Number(entry.id)
      return Number.isSafeInteger(id) && id > 0
    }
    return false
  })
})
const hasMedia = computed(() => media.value.length > 0)

const detailPath = computed(() => (
  `/dynamics/${encodeURIComponent(String(props.item.id))}`
))
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <NuxtLink
    :to="detailPath"
    class="dynamic-row"
    :aria-label="t('dynamics.card.openAria', { name: authorName })"
  >
    <span class="row-avatar">
      <img
        class="nn-ring row-avatar-image"
        :src="avatarSrc"
        :alt="t('dynamics.user.avatarAlt', { name: authorName })"
        width="48"
        height="48"
        loading="lazy"
        decoding="async"
        @error="handleAvatarError"
      >
    </span>

    <div class="row-main">
      <header class="row-head">
        <span class="row-author">
          <strong class="row-name">{{ authorName }}</strong>
          <em
            v-if="item.pinned"
            class="pin-mark"
            :title="t('dynamics.card.pinnedTitle')"
          >
            <Pin
              :size="11"
              aria-hidden="true"
            />
            {{ t('dynamics.card.pinned') }}
          </em>
          <span
            v-if="account"
            class="row-handle"
          >@{{ account }}</span>
          <time
            class="row-time"
            :datetime="item.createdAt"
          >{{ timeLabel }}</time>
        </span>
      </header>

      <p
        v-if="hasContent"
        class="row-text"
      >
        {{ content }}
      </p>

      <DynamicMediaStrip
        v-if="hasMedia"
        variant="row"
        :media="media"
        :max-count="4"
        :base-max-width="520"
      />

      <p
        v-else-if="!hasContent"
        class="row-empty"
      >
        {{ t('dynamics.card.emptyContent') }}
      </p>

      <div class="row-foot">
        <span
          v-if="location"
          class="row-place"
          :title="location"
        >
          <MapPin
            :size="13"
            aria-hidden="true"
          />
          <span class="row-place-text">{{ location }}</span>
        </span>
        <span class="row-open">
          {{ t('dynamics.card.viewDetail') }}
          <ArrowUpRight
            :size="13"
            aria-hidden="true"
          />
        </span>
      </div>
    </div>

    <aside
      class="row-comments"
      :aria-label="t('dynamics.card.commentsAria', { name: authorName })"
    >
      <DynamicCommentPreview
        :summary="summary"
        :pending="commentsPending"
        :default-avatar="defaultAvatar"
      />
    </aside>
  </NuxtLink>
</template>

<style scoped>
.row-avatar {
  display: block;
  width: 48px;
  height: 48px;
  align-self: start;
}

.row-avatar-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  background: var(--nn-well);
  border-radius: 50%;
}

.row-main {
  display: grid;
  min-width: 0;
  align-content: start;
}

.row-head {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
}

.row-author {
  display: flex;
  min-width: 0;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.2rem 0.45rem;
}

.row-name {
  overflow: hidden;
  color: var(--nn-text);
  font-size: 0.98rem;
  font-weight: 650;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (hover: hover) and (pointer: fine) {
  .dynamic-row:hover .row-name {
    color: var(--nn-sky);
  }

  .dynamic-row:hover .row-open {
    opacity: 1;
  }
}

.row-handle {
  overflow: hidden;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-time {
  color: var(--nn-text-muted);
  font-size: 0.74rem;
  white-space: nowrap;
}

.pin-mark {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.15rem;
  padding: 0.03rem 0.4rem;
  color: var(--nn-sky);
  font-size: 0.68rem;
  font-style: normal;
  font-weight: 650;
  line-height: 1.5;
  background: rgb(91 206 250 / 12%);
  border-radius: 999px;
}

.row-text {
  display: -webkit-box;
  margin: 0.55rem 0 0;
  overflow: hidden;
  color: var(--nn-text-soft);
  font-size: 0.96rem;
  line-height: 1.72;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 10;
}

.row-empty {
  margin: 0.55rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.86rem;
  line-height: 1.6;
}

.row-foot {
  display: flex;
  min-width: 0;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem 0.9rem;
  margin-top: 0.7rem;
  color: var(--nn-text-muted);
  font-size: 0.75rem;
}

.row-place {
  display: inline-flex;
  min-width: 0;
  align-items: center;
  gap: 0.28rem;
}

.row-place :deep(svg) {
  flex: 0 0 auto;
}

.row-place-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-open {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.12rem;
  margin-left: auto;
  color: var(--nn-sky);
  font-weight: 600;
  white-space: nowrap;
  opacity: 0.85;
  transition: opacity 0.2s ease;
}

.row-comments {
  min-width: 0;
}

/* 列表里的媒体在正文下方、评论之上；移动端铺满内容列。 */
.row-main :deep(.dynamic-media--row) {
  margin-top: 0.8rem;
}

@media (max-width: 720px) {
  .row-avatar {
    width: 44px;
    height: 44px;
  }

  .row-name {
    font-size: 0.94rem;
  }

  .row-text {
    font-size: 0.93rem;
    line-height: 1.68;
  }

  .row-main :deep(.dynamic-media--row .dynamic-media-item.is-single) {
    width: 100%;
    max-width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .row-open {
    transition: none;
  }
}
</style>
