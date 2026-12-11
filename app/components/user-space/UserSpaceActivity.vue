<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  Activity,
  Bookmark,
  CalendarDays,
  MapPin,
  Maximize2,
  MessageCircle,
  MoreHorizontal,
  Pin,
  PinOff,
  Play,
  Repeat2,
  ThumbsUp,
  Trash2,
  UserX,
  UserPlus
} from 'lucide-vue-next'
import {
  deleteDynamic,
  dynamicVideoThumbnailUrl,
  setDynamicPinned,
  type DynamicMedia,
  type DynamicItem
} from '@/api/dynamics'
import { publicProfilePath } from '@/api/users'
import { alertService } from '@/utils/alertService'
import { parseApiDate } from '@/utils/api-time'
import ConfirmDialog from '@/components/window/ConfirmDialog.vue'

const props = withDefaults(defineProps<{
  account: string
  dynamics: DynamicItem[]
  defaultAvatarUrl: string
  joinedAt?: string | null
  includeJoined?: boolean
  sectionId?: string
  emptyTitle?: string
  emptyMessage?: string
  repostContext?: boolean
  loading?: boolean
  blockedByOwner?: boolean
  readOnly?: boolean
}>(), {
  includeJoined: true,
  sectionId: 'activity',
  repostContext: false,
  loading: false,
  blockedByOwner: false,
  readOnly: false
})

const emit = defineEmits<{
  changed: [value: { id: number, action: 'deleted' | 'pinned' }]
}>()

const { t } = useI18n()
const { formatNumber, formatDateTime } = useLocaleIntl()

const { $api } = useNuxtApp()
const { session, isLoggedIn, accessToken } = useAuthSession()

interface ViewerMedia {
  src: string
  mediaType: 'IMAGE' | 'VIDEO'
  alt: string
}

const mediaViewerOpen = ref(false)
const mediaViewer = ref<ViewerMedia | null>(null)
const openMenuId = ref<number | null>(null)
const pinningId = ref<number | null>(null)
const deletingId = ref<number | null>(null)
const deleteTarget = ref<DynamicItem | null>(null)
const deleteDialogOpen = ref(false)
const currentAccount = computed(() => session.value?.user.account ?? '')

const openMediaViewer = (media: DynamicMedia) => {
  mediaViewer.value = {
    src: media.url,
    mediaType: media.mediaType,
    alt: media.mediaType === 'VIDEO' ? t('space.activity.videoAlt') : t('space.activity.imageAlt')
  }
  mediaViewerOpen.value = true
}

const parseTime = (value: string) => parseApiDate(value)?.getTime() ?? 0

/** 与后端 UTC 时间对应的展示格式：年-月-日 时:分，统一换算到 Asia/Shanghai。 */
const TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Shanghai'
}

const formatTime = (value: string) => {
  const date = parseApiDate(value)
  return date ? formatDateTime(date, TIME_OPTIONS) : t('space.activity.timeUnknown')
}

const formatCount = (value: number | null | undefined) => {
  const count = Number(value ?? 0)
  if (!Number.isFinite(count) || count <= 0) return formatNumber(0)
  return count >= 10000
    ? formatNumber(count, { notation: 'compact', maximumFractionDigits: 1 })
    : formatNumber(count)
}

const locationText = (item: DynamicItem) => (
  item.address
  || [item.province, item.city, item.district].filter(Boolean).join(' ')
)

const isOwnDynamic = (item: DynamicItem) => (
  !props.readOnly
  && isLoggedIn.value
  && Boolean(currentAccount.value)
  && currentAccount.value === item.userAccount
)

watch(() => props.readOnly, (readOnly) => {
  if (!readOnly) return
  openMenuId.value = null
  deleteTarget.value = null
  deleteDialogOpen.value = false
})

const toggleDynamicPin = async (item: DynamicItem) => {
  if (!isOwnDynamic(item) || !accessToken.value || pinningId.value !== null) return
  openMenuId.value = null
  pinningId.value = item.id
  try {
    const result = await setDynamicPinned(
      $api, accessToken.value, item.id, !item.pinned
    )
    if (!['0', '200'].includes(String(result.code))) {
      throw new Error(result.message || result.msg || t('space.errors.pinFailed'))
    }
    emit('changed', { id: item.id, action: 'pinned' })
    alertService.success(
      result.data?.pinned ? t('space.toast.dynamicPinned') : t('space.toast.dynamicUnpinned')
    )
  } catch {
    alertService.error(t('space.toast.pinFailed'))
  } finally {
    pinningId.value = null
  }
}

const requestDeleteDynamic = (item: DynamicItem) => {
  if (!isOwnDynamic(item)) return
  openMenuId.value = null
  deleteTarget.value = item
  deleteDialogOpen.value = true
}

const confirmDeleteDynamic = async () => {
  const item = deleteTarget.value
  if (!item || !accessToken.value || deletingId.value !== null) return
  deletingId.value = item.id
  try {
    const result = await deleteDynamic($api, accessToken.value, item.id)
    if (!['0', '200'].includes(String(result.code))) {
      throw new Error(result.message || result.msg || t('space.errors.dynamicDeleteFailed'))
    }
    emit('changed', { id: item.id, action: 'deleted' })
    alertService.success(t('space.toast.dynamicDeleted'))
  } catch {
    alertService.error(t('space.toast.dynamicDeleteFailed'))
  } finally {
    deletingId.value = null
    deleteTarget.value = null
  }
}

const handleMenuOutsidePointer = (event: PointerEvent) => {
  if (!(event.target as Element | null)?.closest('.space-more-wrap')) {
    openMenuId.value = null
  }
}

onMounted(() => {
  document.addEventListener('pointerdown', handleMenuOutsidePointer)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleMenuOutsidePointer)
})

interface JoinedSpaceActivity {
  kind: 'join'
  key: string
  occurredAt: string
}

interface DynamicSpaceActivity {
  kind: 'dynamic'
  key: string
  occurredAt: string
  item: DynamicItem
}

type SpaceActivityEntry = JoinedSpaceActivity | DynamicSpaceActivity

const activityEntries = computed<SpaceActivityEntry[]>(() => {
  const entries: SpaceActivityEntry[] = props.dynamics.map(item => ({
    kind: 'dynamic',
    key: `dynamic-${item.id}`,
    occurredAt: item.createdAt,
    item
  }))
  if (props.includeJoined && props.joinedAt) {
    entries.push({
      kind: 'join',
      key: 'joined',
      occurredAt: props.joinedAt
    })
  }
  return entries.sort((left, right) => (
    parseTime(right.occurredAt) - parseTime(left.occurredAt)
  ))
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <section
    :id="sectionId"
    class="space-activity"
    :aria-label="t('space.activity.listLabel', { handle: `@${account}` })"
  >
    <div
      v-if="blockedByOwner"
      class="space-blocked-state"
      role="alert"
    >
      <UserX :size="30" />
      <strong>{{ t('space.activity.blockedTitle') }}</strong>
      <p>{{ t('space.activity.blockedMessage') }}</p>
    </div>

    <ol
      v-else-if="loading"
      class="space-dynamic-list"
      aria-busy="true"
    >
      <li
        v-for="index in 4"
        :key="index"
        class="space-dynamic-row space-skeleton-row"
      >
        <div
          class="space-dynamic-row-link space-skeleton-row-link"
          aria-hidden="true"
        >
          <span class="space-dynamic-avatar">
            <span class="nn-skeleton space-skeleton-avatar" />
          </span>
          <div class="space-dynamic-body">
            <header class="space-skeleton-header">
              <span class="nn-skeleton space-skeleton-name" />
              <span class="nn-skeleton space-skeleton-handle" />
              <span class="nn-skeleton space-skeleton-time" />
            </header>
            <div class="space-dynamic-content space-skeleton-copy">
              <span class="nn-skeleton" />
              <span class="nn-skeleton" />
              <span class="nn-skeleton" />
            </div>
            <div class="space-dynamic-media media-single">
              <span class="nn-skeleton space-skeleton-media" />
            </div>
            <footer>
              <span class="nn-skeleton space-skeleton-stat" />
              <span class="nn-skeleton space-skeleton-stat" />
              <span class="nn-skeleton space-skeleton-stat" />
              <span class="nn-skeleton space-skeleton-stat" />
              <span class="nn-skeleton space-skeleton-location" />
            </footer>
          </div>
        </div>
      </li>
    </ol>

    <ol
      v-else-if="activityEntries.length"
      class="space-dynamic-list"
    >
      <li
        v-for="entry in activityEntries"
        :key="entry.key"
        :class="entry.kind === 'join' ? 'space-join-row' : 'space-dynamic-row'"
      >
        <template v-if="entry.kind === 'join'">
          <span class="space-join-icon">
            <UserPlus :size="18" />
          </span>
          <div>
            <strong>{{ t('space.activity.joinedSite', { site: t('common.siteName') }) }}</strong>
            <time :datetime="entry.occurredAt">
              <CalendarDays :size="13" />
              {{ formatTime(entry.occurredAt) }}
            </time>
          </div>
        </template>
        <div
          v-else
          class="space-dynamic-row-link"
        >
          <div
            v-if="isOwnDynamic(entry.item)"
            class="space-more-wrap"
          >
            <button
              type="button"
              class="space-more-trigger"
              :class="{ active: openMenuId === entry.item.id }"
              :aria-label="t('space.activity.moreActions')"
              :aria-expanded="openMenuId === entry.item.id"
              @click.stop="openMenuId = openMenuId === entry.item.id ? null : entry.item.id"
            >
              <MoreHorizontal :size="18" />
            </button>
            <div
              v-if="openMenuId === entry.item.id"
              class="space-more-menu"
            >
              <button
                type="button"
                :disabled="pinningId === entry.item.id"
                @click="toggleDynamicPin(entry.item)"
              >
                <PinOff
                  v-if="entry.item.pinned"
                  :size="14"
                />
                <Pin
                  v-else
                  :size="14"
                />
                {{ pinningId === entry.item.id
                  ? t('space.processing')
                  : entry.item.pinned ? t('space.activity.unpin') : t('space.activity.pin') }}
              </button>
              <button
                type="button"
                class="danger"
                :disabled="deletingId === entry.item.id"
                @click="requestDeleteDynamic(entry.item)"
              >
                <Trash2 :size="14" />
                {{ t('space.activity.deleteDynamic') }}
              </button>
            </div>
          </div>

          <span class="space-dynamic-avatar">
            <NuxtLink
              :to="publicProfilePath(entry.item.userAccount || account)"
              class="space-dynamic-avatar-link"
              :aria-label="t('space.activity.viewSpace', { name: entry.item.userName || account })"
            >
              <img
                class="nn-ring"
                :src="entry.item.userAvatarUrl || defaultAvatarUrl"
                :alt="t('space.banner.avatarAlt', { name: entry.item.userName || account })"
              >
            </NuxtLink>
          </span>

          <div class="space-dynamic-body">
            <NuxtLink
              :to="`/dynamics/${entry.item.id}`"
              class="space-dynamic-summary-link"
              :aria-label="t('space.activity.viewDynamic', { name: entry.item.userName || account })"
            >
              <header>
                <strong>{{ entry.item.userName || account }}</strong>
                <em
                  v-if="entry.item.pinned"
                  class="pin-mark"
                >
                  <Pin :size="11" />
                  {{ t('space.activity.pinned') }}
                </em>
                <span class="space-author-account">@{{ entry.item.userAccount || account }}</span>
                <time :datetime="entry.item.createdAt">
                  <CalendarDays :size="13" />
                  {{ formatTime(entry.item.createdAt) }}
                </time>
              </header>

              <p
                v-if="repostContext && entry.item.repostComment"
                class="space-repost-thought"
              >
                {{ entry.item.repostComment }}
              </p>
              <div
                v-if="repostContext"
                class="space-repost-original"
              >
                <span>{{ t('space.activity.repostedFrom', { handle: `@${entry.item.userAccount}` }) }}</span>
                <p>{{ entry.item.content }}</p>
              </div>
              <p
                v-else
                class="space-dynamic-content"
              >
                {{ entry.item.content }}
              </p>
            </NuxtLink>

            <div
              v-if="entry.item.media?.length"
              class="space-dynamic-media"
              :class="{
                'media-single': entry.item.media.length === 1,
                'media-pair': entry.item.media.length === 2
              }"
            >
              <template
                v-for="media in entry.item.media.slice(0, 4)"
                :key="media.id || media.url"
              >
                <button
                  type="button"
                  class="space-media-trigger"
                  :aria-label="media.mediaType === 'VIDEO'
                    ? t('space.activity.playVideoAria')
                    : t('space.activity.viewImageAria')"
                  @click="openMediaViewer(media)"
                >
                  <img
                    v-if="media.mediaType === 'VIDEO'"
                    :src="dynamicVideoThumbnailUrl(media.id)"
                    :alt="t('space.activity.videoThumbnailAlt')"
                    loading="lazy"
                  >
                  <img
                    v-else
                    :src="media.url"
                    :alt="t('space.activity.imageAlt')"
                    loading="lazy"
                  >
                  <span class="space-media-hint">
                    <Play
                      v-if="media.mediaType === 'VIDEO'"
                      :size="14"
                    />
                    <Maximize2
                      v-else
                      :size="14"
                    />
                  </span>
                </button>
              </template>
              <span v-if="entry.item.media.length > 4">
                +{{ entry.item.media.length - 4 }}
              </span>
            </div>

            <footer>
              <span
                class="space-stat-item"
                :title="t('space.activity.like')"
              >
                <ThumbsUp :size="13" />
                {{ formatCount(entry.item.likeCount) }}
              </span>
              <span
                class="space-stat-item"
                :title="t('space.activity.comment')"
              >
                <MessageCircle :size="13" />
                {{ formatCount(entry.item.commentCount) }}
              </span>
              <span
                class="space-stat-item"
                :title="t('space.activity.favorite')"
              >
                <Bookmark :size="13" />
                {{ formatCount(entry.item.favoriteCount) }}
              </span>
              <span
                class="space-stat-item"
                :title="t('space.activity.repost')"
              >
                <Repeat2 :size="13" />
                {{ formatCount(entry.item.repostCount) }}
              </span>
              <span
                v-if="locationText(entry.item)"
                class="space-location-stat"
              >
                <MapPin :size="13" />
                {{ locationText(entry.item) }}
              </span>
            </footer>
          </div>
        </div>
      </li>
    </ol>

    <div
      v-else
      class="dynamic-empty"
    >
      <Activity :size="26" />
      <strong>{{ emptyTitle || t('space.empty.activityTitle') }}</strong>
      <p>{{ emptyMessage || t('space.empty.activityMessage') }}</p>
    </div>

    <MediaLightbox
      v-model:show="mediaViewerOpen"
      :src="mediaViewer?.src"
      :media-type="mediaViewer?.mediaType"
      :alt="mediaViewer?.alt"
    />

    <ConfirmDialog
      v-model:show="deleteDialogOpen"
      :title="t('space.dialogs.deleteDynamicTitle')"
      :message="t('space.dialogs.deleteDynamicMessage')"
      :confirm-text="t('space.dialogs.confirmDelete')"
      :cancel-text="t('common.cancel')"
      danger
      @confirm="confirmDeleteDynamic"
    />
  </section>
</template>

<style scoped>
.space-activity {
  width: min(100%, 1180px);
  margin: 0 auto;
  padding: 1.25rem clamp(1.2rem, 5vw, 4rem) 4rem;
  scroll-margin-top: 130px;
}

.pin-mark {
  display: inline-flex;
  align-items: center;
  gap: 0.15rem;
  padding: 0.05rem 0.4rem;
  color: var(--nn-sky);
  font-size: 0.75rem;
  font-style: normal;
  font-weight: 650;
  line-height: 1.4;
  background: rgb(91 206 250 / 12%);
  border-radius: 999px;
}

.space-dynamic-list {
  display: grid;
  gap: 0.75rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.space-dynamic-row {
  display: block;
  position: relative;
  background: var(--nn-card);
  border: 1px solid var(--nn-line);
  border-radius: 16px;
  transition:
    border-color 0.16s ease,
    background-color 0.16s ease;
}

.space-dynamic-row:has(.space-more-menu) {
  z-index: 4;
}

.space-dynamic-row:hover {
  background: var(--nn-card-hover);
  border-color: var(--nn-line-sky);
}

.space-dynamic-row-link {
  display: grid;
  position: relative;
  grid-template-columns: 48px minmax(0, 1fr);
  gap: 0.85rem;
  padding: 1rem 1.05rem;
  color: inherit;
  text-decoration: none;
}

.space-more-wrap {
  position: absolute;
  top: 0.75rem;
  right: 0.75rem;
  z-index: 5;
}

.space-more-trigger {
  display: inline-flex;
  width: 32px;
  height: 32px;
  align-items: center;
  justify-content: center;
  padding: 0;
  color: var(--nn-text-muted);
  cursor: pointer;
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
  border-radius: 50%;
}

.space-more-trigger:hover,
.space-more-trigger.active {
  color: var(--nn-text);
  background: var(--nn-fill-hover);
  border-color: var(--nn-line-sky);
}

.space-more-menu {
  display: grid;
  position: absolute;
  top: calc(100% + 0.4rem);
  right: 0;
  width: 142px;
  gap: 0.18rem;
  padding: 0.3rem;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: 11px;
  box-shadow: var(--nn-shadow);
}

.space-more-menu button {
  display: inline-flex;
  min-height: 36px;
  align-items: center;
  gap: 0.4rem;
  padding: 0 0.6rem;
  color: var(--nn-text-soft);
  font: inherit;
  font-size: 0.76rem;
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 7px;
}

.space-more-menu button:hover {
  color: var(--nn-text);
  background: var(--nn-fill);
}

.space-more-menu button.danger {
  color: #fca5a5;
}

.space-more-menu button.danger:hover {
  color: #fecaca;
  background: rgb(239 68 68 / 10%);
}

.space-more-menu button:disabled {
  cursor: wait;
  opacity: 0.55;
}

.space-dynamic-summary-link:focus-visible,
.space-dynamic-avatar-link:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

.space-dynamic-avatar-link,
.space-dynamic-summary-link {
  display: block;
  color: inherit;
  text-decoration: none;
}

.space-dynamic-avatar-link,
.space-dynamic-summary-link {
  cursor: pointer;
}

.space-join-row {
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr);
  align-items: center;
  gap: 0.85rem;
  padding: 0.9rem 1.05rem;
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
  border-radius: 16px;
}

.space-join-icon {
  display: grid;
  width: 48px;
  height: 48px;
  flex: 0 0 auto;
  color: var(--nn-sky);
  background: rgb(91 206 250 / 12%);
  border-radius: 50%;
  place-items: center;
}

.space-join-row > div {
  display: grid;
  gap: 0.25rem;
}

.space-join-row strong {
  color: var(--nn-text-soft);
  font-size: 0.85rem;
}

.space-join-row time {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  color: var(--nn-text-muted);
  font-size: 0.68rem;
}

.space-skeleton-row:hover {
  background: var(--nn-card);
  border-color: var(--nn-line);
}

.space-skeleton-row-link {
  cursor: default;
}

.space-skeleton-row-link:hover {
  background: transparent;
}

.space-skeleton-avatar {
  width: 100%;
  height: 100%;
  border-radius: 50%;
}

.space-skeleton-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem 0.45rem;
}

.space-skeleton-name {
  width: 6.4rem;
  height: 0.84rem;
}

.space-skeleton-handle {
  width: 4.2rem;
  height: 0.62rem;
}

.space-skeleton-time {
  width: 5rem;
  height: 0.62rem;
}

.space-skeleton-copy {
  display: grid;
  align-content: start;
  gap: 0.5rem;
}

.space-skeleton-copy > span {
  width: 100%;
  height: 0.74rem;
}

.space-skeleton-copy > span:nth-child(2) {
  width: 92%;
}

.space-skeleton-copy > span:last-child {
  width: 64%;
}

.space-skeleton-row .space-dynamic-media.media-single {
  width: min(100%, 280px);
  grid-template-columns: minmax(0, 1fr);
}

.space-dynamic-media > .space-skeleton-media {
  display: block;
  position: relative;
  inset: auto;
  width: 100%;
  min-width: 0;
  height: 168px;
  aspect-ratio: auto;
  padding: 0;
  background-color: var(--nn-fill);
  border-radius: 12px;
}

.space-skeleton-stat {
  width: 2.2rem;
  height: 0.68rem;
  border-radius: 999px;
}

.space-skeleton-location {
  width: 6.4rem;
  height: 0.68rem;
}

.space-dynamic-avatar {
  display: block;
  width: 48px;
  height: 48px;
}

.space-dynamic-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 50%;
}

.space-dynamic-body {
  min-width: 0;
}

.space-dynamic-summary-link > header {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  flex-wrap: wrap;
  gap: 0.25rem 0.45rem;
  padding-right: 2.4rem;
}

.space-dynamic-summary-link > header strong {
  color: var(--nn-text);
  font-size: 1rem;
  font-weight: 650;
}

.space-dynamic-summary-link > header time {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.25rem;
  color: var(--nn-text-muted);
  font-size: 0.74rem;
}

.space-author-account {
  color: var(--nn-text-muted);
  font-size: 0.72rem;
}

.space-dynamic-content {
  display: -webkit-box;
  margin-top: 0.55rem;
  overflow: hidden;
  color: var(--nn-text-soft);
  font-size: 0.94rem;
  line-height: 1.65;
  text-decoration: none;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 8;
}

.space-repost-thought {
  margin: 0.65rem 0 0;
  color: var(--nn-text);
  font-size: 0.96rem;
  line-height: 1.72;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.space-repost-original {
  padding: 0.75rem;
  margin-top: 0.65rem;
  background: var(--nn-field);
  border: 1px solid var(--nn-line);
  border-radius: 12px;
}

.space-repost-original > span {
  color: var(--nn-sky);
  font-size: 0.7rem;
  font-weight: 600;
}

.space-repost-original p {
  margin: 0.35rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.84rem;
  line-height: 1.65;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.space-dynamic-row-link:hover .space-dynamic-content {
  color: var(--nn-text);
}

.space-dynamic-content.space-skeleton-copy {
  display: grid;
  margin-top: 0.65rem;
  overflow: visible;
  -webkit-line-clamp: unset;
}

.space-dynamic-media {
  display: grid;
  position: relative;
  align-items: start;
  width: min(100%, 520px);
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.35rem;
  margin-top: 0.7rem;
  overflow: hidden;
}

.space-dynamic-media img {
  display: block;
  width: 100%;
  height: 100%;
  aspect-ratio: 1;
  object-fit: cover;
  background: var(--nn-well);
  border-radius: 12px;
}

.space-dynamic-media.media-single img {
  width: auto;
  max-width: min(100%, 520px);
  height: auto;
  max-height: 420px;
  aspect-ratio: auto;
  object-fit: contain;
}

.space-media-trigger {
  display: block;
  position: relative;
  width: 100%;
  min-width: 0;
  padding: 0;
  overflow: hidden;
  cursor: zoom-in;
  background: transparent;
  border: 0;
  border-radius: 12px;
}

.space-media-trigger:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

.space-media-hint {
  display: inline-flex;
  position: absolute;
  right: 0.4rem;
  bottom: 0.4rem;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  color: var(--nn-on-media);
  background: var(--nn-media);
  border-radius: 50%;
  pointer-events: none;
}

.space-dynamic-media.media-single {
  width: fit-content;
  max-width: min(100%, 520px);
  grid-template-columns: max-content;
}

.space-dynamic-media.media-single .space-media-trigger {
  width: auto;
  max-width: 100%;
}

.space-dynamic-media > span {
  display: grid;
  position: absolute;
  top: 0.4rem;
  right: 0.4rem;
  min-width: 28px;
  height: 22px;
  padding: 0 0.35rem;
  color: var(--nn-on-media);
  font-size: 0.75rem;
  background: var(--nn-media);
  border-radius: 999px;
  place-items: center;
}

.space-dynamic-body > footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem 0.85rem;
  margin-top: 0.8rem;
  padding-top: 0.7rem;
  color: var(--nn-text-muted);
  font-size: 0.75rem;
  border-top: 1px solid var(--nn-line);
}

.space-dynamic-body > footer span {
  display: inline-flex;
  min-width: 0;
  align-items: center;
  gap: 0.3rem;
  overflow-wrap: anywhere;
}

.space-stat-item {
  color: var(--nn-text-muted);
}

.space-location-stat {
  color: var(--nn-text-muted);
}

.space-location-stat svg {
  flex: 0 0 auto;
  color: var(--nn-sky);
}

.dynamic-empty {
  display: grid;
  justify-items: center;
  gap: 0.4rem;
  padding: 3rem 1rem;
  color: var(--nn-text-muted);
  text-align: center;
  background: var(--nn-card);
  border: 1px dashed var(--nn-line);
  border-radius: 16px;
}

.space-blocked-state {
  display: grid;
  min-height: 220px;
  align-content: center;
  justify-items: center;
  gap: 0.55rem;
  padding: 2rem 1rem;
  color: var(--nn-text-muted);
  text-align: center;
  background: var(--nn-well);
  border: 1px solid var(--nn-line);
  border-radius: 16px;
}

.space-blocked-state svg {
  color: #fca5a5;
}

.space-blocked-state strong {
  color: var(--nn-text);
  font-size: 1rem;
}

.space-blocked-state p {
  margin: 0;
  font-size: 0.82rem;
}

.dynamic-empty strong {
  margin-top: 0.3rem;
  color: var(--nn-text-soft);
}

.dynamic-empty p {
  margin: 0;
  font-size: 0.8rem;
}

@media (max-width: 720px) {
  .space-activity {
    width: 100%;
    padding: 1rem 1rem calc(2.5rem + env(safe-area-inset-bottom));
  }

  .space-dynamic-row-link,
  .space-join-row {
    grid-template-columns: 44px minmax(0, 1fr);
    gap: 0.7rem;
  }

  .space-dynamic-row-link {
    padding: 0.9rem;
  }

  .space-dynamic-avatar,
  .space-join-icon {
    width: 44px;
    height: 44px;
  }

  .space-dynamic-body > footer {
    gap: 0.35rem 0.7rem;
  }
}
</style>
