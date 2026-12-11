<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  ArrowUpRight,
  MapPin,
  Pin
} from 'lucide-vue-next'
import type { DynamicItem, DynamicMedia } from '@/api/dynamics'

const props = withDefaults(defineProps<{
  item: DynamicItem
  defaultAvatar: string
  timeLabel: string
  location: string
  order?: number
}>(), {
  order: 0
})

const { t } = useI18n()

const text = (value: unknown): string => (
  typeof value === 'string' ? value.trim() : ''
)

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

/* 只保留能真正渲染的媒体，避免坏数据在卡片里留下空洞。 */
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

const animationOrder = computed(() => Math.min(props.order, 8))
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <NuxtLink
    :to="detailPath"
    class="dynamic-card"
    :style="{ '--card-order': animationOrder }"
    :aria-label="t('dynamics.card.openAria', { name: authorName })"
  >
    <div class="card-body">
      <header class="card-head">
        <img
          class="nn-ring card-avatar"
          :src="avatarSrc"
          :alt="t('dynamics.user.avatarAlt', { name: authorName })"
          width="38"
          height="38"
          loading="lazy"
          decoding="async"
          @error="handleAvatarError"
        >
        <div class="card-identity">
          <span class="card-name-row">
            <strong class="card-name">{{ authorName }}</strong>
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
          </span>
          <span class="card-sub-row">
            <span
              v-if="account"
              class="card-handle"
            >@{{ account }}</span>
            <span
              v-if="account"
              class="card-dot"
              aria-hidden="true"
            >·</span>
            <time
              class="card-time"
              :datetime="item.createdAt"
            >{{ timeLabel }}</time>
          </span>
        </div>
      </header>

      <p
        v-if="hasContent"
        class="card-text"
      >
        {{ content }}
      </p>

      <DynamicMediaStrip
        v-if="hasMedia"
        :media="media"
        :max-count="3"
        :base-max-width="340"
      />

      <p
        v-else-if="!hasContent"
        class="card-empty"
      >
        {{ t('dynamics.card.emptyContent') }}
      </p>

      <footer class="card-foot">
        <span
          v-if="location"
          class="card-place"
          :title="location"
        >
          <MapPin
            :size="13"
            aria-hidden="true"
          />
          <span class="card-place-text">{{ location }}</span>
        </span>
        <span class="card-open">
          {{ t('dynamics.card.viewDetail') }}
          <ArrowUpRight
            :size="13"
            aria-hidden="true"
          />
        </span>
      </footer>
    </div>
  </NuxtLink>
</template>

<style scoped>
.dynamic-card {
  display: block;
  min-width: 0;
  color: inherit;
  text-decoration: none;
}

.card-body {
  display: flex;
  min-width: 0;
  flex-direction: column;
  padding: 0.95rem 1rem 0.85rem;
  background: var(--nn-card);
  border: 1px solid var(--nn-line);
  border-radius: 18px;
  box-shadow: 0 12px 28px rgb(2 6 18 / 16%);
  animation: dynamic-card-in 0.42s cubic-bezier(0.22, 1, 0.36, 1) backwards;
  animation-delay: calc(var(--card-order, 0) * 22ms);
  transition:
    transform 0.26s cubic-bezier(0.22, 1, 0.36, 1),
    border-color 0.22s ease,
    background-color 0.22s ease,
    box-shadow 0.26s ease;
}

@media (hover: hover) and (pointer: fine) {
  .dynamic-card:hover .card-body {
    background: var(--nn-card-hover);
    border-color: var(--nn-line-sky);
    box-shadow: 0 18px 38px rgb(2 6 18 / 26%);
    transform: translateY(-3px);
  }

  .dynamic-card:hover .card-name {
    color: var(--nn-sky);
  }

  .dynamic-card:hover .card-open {
    opacity: 1;
  }

  .dynamic-card:hover .card-body :deep(.dynamic-media-item img) {
    transform: scale(1.035);
  }
}

.dynamic-card:focus-visible {
  outline: none;
}

.dynamic-card:focus-visible .card-body {
  outline: 2px solid var(--nn-sky);
  outline-offset: 3px;
}

.card-head {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.6rem;
}

.card-avatar {
  width: 38px;
  height: 38px;
  flex: 0 0 auto;
  object-fit: cover;
  background: var(--nn-well);
  border-radius: 50%;
}

.card-identity {
  display: grid;
  min-width: 0;
  gap: 0.12rem;
}

.card-name-row {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.35rem;
}

.card-name {
  min-width: 0;
  overflow: hidden;
  color: var(--nn-text);
  font-size: 0.88rem;
  font-weight: 650;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-sub-row {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.24rem;
  color: var(--nn-text-muted);
  font-size: 0.72rem;
  line-height: 1.4;
}

.card-handle {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-dot {
  flex: 0 0 auto;
}

.card-time {
  flex: 0 0 auto;
  white-space: nowrap;
}

.pin-mark {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.15rem;
  padding: 0.03rem 0.36rem;
  color: var(--nn-sky);
  font-size: 0.66rem;
  font-style: normal;
  font-weight: 650;
  line-height: 1.5;
  background: rgb(91 206 250 / 12%);
  border-radius: 999px;
}

.card-text {
  display: -webkit-box;
  margin: 0.7rem 0 0;
  overflow: hidden;
  color: var(--nn-text-soft);
  font-size: 0.94rem;
  line-height: 1.68;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 10;
}

.card-empty {
  margin: 0.7rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.84rem;
  line-height: 1.6;
}

.card-foot {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  padding-top: 0.65rem;
  margin-top: 0.85rem;
  color: var(--nn-text-muted);
  font-size: 0.74rem;
  border-top: 1px solid var(--nn-line);
}

.card-place {
  display: inline-flex;
  min-width: 0;
  align-items: center;
  gap: 0.28rem;
}

.card-place :deep(svg) {
  flex: 0 0 auto;
}

.card-place-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-open {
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

.card-body :deep(.dynamic-media-item img) {
  transition:
    transform 0.36s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.3s ease;
}

@keyframes dynamic-card-in {
  from {
    opacity: 0;
    transform: translate3d(0, 10px, 0);
  }

  to {
    opacity: 1;
    transform: none;
  }
}

:global(html.light) .card-body {
  box-shadow: 0 10px 24px rgb(20 24 36 / 8%);
}

@media (hover: hover) and (pointer: fine) {
  :global(html.light) .dynamic-card:hover .card-body {
    box-shadow: 0 16px 32px rgb(20 24 36 / 13%);
  }
}

@media (max-width: 560px) {
  .card-body {
    padding: 0.85rem 0.9rem 0.75rem;
  }

  .card-text {
    -webkit-line-clamp: 12;
  }
}

@media (prefers-reduced-motion: reduce) {
  .card-body {
    animation: none;
    transition: none;
  }

  .dynamic-card:hover .card-body {
    transform: none;
  }

  .card-body :deep(.dynamic-media-item img),
  .dynamic-card:hover .card-body :deep(.dynamic-media-item img) {
    transform: none;
    transition: none;
  }
}
</style>
