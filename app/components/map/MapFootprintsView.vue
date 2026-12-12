<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
/* eslint-disable better-tailwindcss/no-unknown-classes */
import {
  ChevronRight,
  Eye,
  Footprints,
  LoaderCircle,
  MapPin,
  Trash2
} from 'lucide-vue-next'
import {
  deleteMyCheckin,
  fetchMyFootprints,
  type CheckinPhoto,
  type MapCheckinTag,
  type UserFootprintItem
} from '@/api/mapCheckins'
import MediaLightbox from '@/components/media/MediaLightbox.vue'

const { $api } = useNuxtApp()
const { t, locale } = useI18n()
const localePath = useLocalePath()
const { accessToken, isLoggedIn } = useAuthSession()
const footprints = ref<UserFootprintItem[]>([])
const loading = ref(false)
const loadFailed = ref(false)
const pendingDeleteId = ref<number | null>(null)
const deletingId = ref<number | null>(null)
const lightboxOpen = ref(false)
const activePhoto = ref<CheckinPhoto | null>(null)
let controller: AbortController | undefined

onMounted(() => {
  if (isLoggedIn.value && accessToken.value) {
    pendingDeleteId.value = null
    void loadFootprints()
  }
})

watch(accessToken, (token) => {
  if (token) void loadFootprints()
})

onBeforeUnmount(() => controller?.abort())

async function loadFootprints() {
  controller?.abort()
  controller = new AbortController()
  loading.value = true
  loadFailed.value = false
  try {
    footprints.value = await fetchMyFootprints(
      $api,
      accessToken.value,
      controller.signal
    )
  } catch {
    if (!controller.signal.aborted) loadFailed.value = true
  } finally {
    if (!controller.signal.aborted) loading.value = false
  }
}

function locate(footprint: UserFootprintItem) {
  void navigateTo({
    path: localePath('/map/heatmap'),
    query: {
      spotId: String(footprint.spotId),
      latitude: String(footprint.latitude),
      longitude: String(footprint.longitude)
    }
  })
}

function requestDelete(id: number) {
  pendingDeleteId.value = pendingDeleteId.value === id ? null : id
}

function openPhoto(photo: CheckinPhoto) {
  activePhoto.value = photo
  lightboxOpen.value = true
}

async function confirmDelete(footprint: UserFootprintItem) {
  if (deletingId.value !== null) return
  deletingId.value = footprint.id
  try {
    await deleteMyCheckin($api, accessToken.value, footprint.id)
    footprints.value = footprints.value.filter(item => item.id !== footprint.id)
    pendingDeleteId.value = null
  } catch {
    // 全局请求层会展示后端错误；保留当前行以便重试。
  } finally {
    deletingId.value = null
  }
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return value
  return new Intl.DateTimeFormat(locale.value, {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  }).format(date)
}

function tagLabel(value: MapCheckinTag | string): string {
  const key = `map.checkin.tags.${value.toLowerCase()}`
  const translated = t(key)
  return translated === key ? value : translated
}

function visibilityKey(value: UserFootprintItem['visibility']): string {
  return `map.footprints.visibility.${value.toLowerCase()}`
}
</script>

<template>
  <section
    class="map-footprints-page"
    aria-labelledby="map-footprints-title"
  >
    <header class="map-footprints-header">
      <div>
        <p>{{ t('map.footprints.eyebrow') }}</p>
        <h1 id="map-footprints-title">
          {{ t('map.footprints.title') }}
        </h1>
        <small>{{ t('map.footprints.description') }}</small>
      </div>
    </header>

    <div class="map-footprints-page-content">
      <div
        v-if="loading"
        class="map-footprints-skeletons"
        aria-hidden="true"
      >
        <article
          v-for="index in 4"
          :key="index"
        >
          <span class="nn-skeleton" />
          <div>
            <span class="nn-skeleton" />
            <span class="nn-skeleton" />
          </div>
        </article>
      </div>

      <div
        v-else-if="loadFailed"
        class="map-footprints-state"
        role="alert"
      >
        <p>{{ t('map.footprints.loadFailed') }}</p>
        <button
          type="button"
          @click="loadFootprints"
        >
          {{ t('map.footprints.retry') }}
        </button>
      </div>

      <div
        v-else-if="!footprints.length"
        class="map-footprints-state"
        role="status"
      >
        <Footprints :size="30" />
        <p>{{ t('map.footprints.emptyTitle') }}</p>
        <small>{{ t('map.footprints.emptyHint') }}</small>
      </div>

      <ol
        v-else
        class="map-footprints-list"
      >
        <li
          v-for="footprint in footprints"
          :key="footprint.id"
        >
          <span class="map-footprints-dot">
            <MapPin :size="15" />
          </span>
          <article>
            <button
              type="button"
              class="map-footprints-place"
              @click="locate(footprint)"
            >
              <span>
                <strong>{{ footprint.spotName }}</strong>
                <small>
                  {{ footprint.address || footprint.city || t('map.footprints.addressFallback') }}
                </small>
              </span>
              <ChevronRight :size="17" />
            </button>
            <div class="map-footprints-date-row">
              <time :datetime="footprint.createdAt">{{ formatDate(footprint.createdAt) }}</time>
              <span
                :class="{
                  'is-anonymous': footprint.visibility === 'ANONYMOUS',
                  'is-private': footprint.visibility === 'PRIVATE'
                }"
              >
                <Eye :size="12" />
                {{ t(visibilityKey(footprint.visibility)) }}
              </span>
            </div>
            <p v-if="footprint.note">
              {{ footprint.note }}
            </p>
            <div
              v-if="footprint.tags.length"
              class="map-footprints-tags"
            >
              <span
                v-for="tag in footprint.tags"
                :key="tag"
              >
                {{ tagLabel(tag) }}
              </span>
            </div>
            <div
              v-if="footprint.photos.length"
              class="map-footprints-photos"
            >
              <button
                v-for="photo in footprint.photos"
                :key="photo.id"
                type="button"
                class="map-footprints-photo"
                :aria-label="t('map.checkin.photos.previewAlt')"
                @click="openPhoto(photo)"
              >
                <img
                  :src="photo.url"
                  :alt="t('map.checkin.photos.previewAlt')"
                  loading="lazy"
                >
              </button>
            </div>

            <div class="map-footprints-actions">
              <template v-if="pendingDeleteId === footprint.id">
                <span>{{ t('map.footprints.deleteConfirm') }}</span>
                <button
                  type="button"
                  class="map-footprints-cancel-delete"
                  :disabled="deletingId === footprint.id"
                  @click="pendingDeleteId = null"
                >
                  {{ t('map.footprints.cancel') }}
                </button>
                <button
                  type="button"
                  class="map-footprints-confirm-delete"
                  :disabled="deletingId === footprint.id"
                  @click="confirmDelete(footprint)"
                >
                  <LoaderCircle
                    v-if="deletingId === footprint.id"
                    :size="14"
                    class="map-footprints-spin"
                  />
                  {{ t('map.footprints.delete') }}
                </button>
              </template>
              <button
                v-else
                type="button"
                class="map-footprints-delete"
                @click="requestDelete(footprint.id)"
              >
                <Trash2 :size="14" />
                {{ t('map.footprints.delete') }}
              </button>
            </div>
          </article>
        </li>
      </ol>
    </div>

    <MediaLightbox
      v-model:show="lightboxOpen"
      :src="activePhoto?.url"
      media-type="IMAGE"
      :alt="t('map.checkin.photos.previewAlt')"
    />
  </section>
</template>

<style scoped>
.map-footprints-page {
  width: min(100%, 960px);
  min-height: calc(100vh - 4rem);
  min-height: calc(100dvh - 4rem);
  margin: 0 auto;
  padding: 1.25rem 1.25rem 2.5rem;
  color: var(--nn-text-soft);
}

.map-footprints-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem 0 1.1rem;
  border-bottom: 1px solid var(--nn-line);
}

.map-footprints-header p {
  margin: 0 0 0.3rem;
  color: var(--nn-sky);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.15em;
  text-transform: uppercase;
}

.map-footprints-header h1 {
  margin: 0;
  color: var(--nn-text);
  font-size: clamp(1.5rem, 3vw, 2rem);
}

.map-footprints-header small {
  display: block;
  margin-top: 0.3rem;
  color: var(--nn-text-muted);
  font-size: 0.72rem;
  line-height: 1.5;
}

.map-footprints-page-content {
  padding-top: 1.15rem;
}

.map-footprints-state {
  display: grid;
  min-height: 55vh;
  align-content: center;
  justify-items: center;
  gap: 0.55rem;
  text-align: center;
}

.map-footprints-state p {
  margin: 0;
  color: var(--nn-text);
  font-size: 0.95rem;
}

.map-footprints-state small {
  max-width: 19rem;
  margin: 0;
  color: var(--nn-text-muted);
  font-size: 0.74rem;
  line-height: 1.65;
}

.map-footprints-state button {
  min-height: 40px;
  margin-top: 0.35rem;
  padding: 0 1rem;
  color: var(--nn-ink);
  font: inherit;
  font-size: 0.76rem;
  font-weight: 750;
  cursor: pointer;
  background: linear-gradient(110deg, var(--nn-sky), var(--nn-pink));
  border: 0;
  border-radius: 10px;
}

.map-footprints-state svg {
  color: var(--nn-pink);
}

.map-footprints-skeletons {
  display: grid;
  gap: 0.9rem;
}

.map-footprints-skeletons article {
  display: flex;
  gap: 0.7rem;
}

.map-footprints-skeletons article > span {
  width: 34px;
  height: 34px;
  border-radius: 50%;
}

.map-footprints-skeletons article > div {
  display: grid;
  flex: 1;
  gap: 0.4rem;
}

.map-footprints-skeletons article > div span:first-child {
  width: 55%;
  height: 15px;
}

.map-footprints-skeletons article > div span:last-child {
  height: 66px;
}

.map-footprints-list {
  position: relative;
  display: grid;
  gap: 1rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.map-footprints-list::before {
  position: absolute;
  top: 1rem;
  bottom: 1rem;
  left: 16px;
  width: 1px;
  content: '';
  background: linear-gradient(var(--nn-sky), var(--nn-pink));
  opacity: 0.35;
}

.map-footprints-list > li {
  display: flex;
  position: relative;
  align-items: flex-start;
  gap: 0.65rem;
}

.map-footprints-dot {
  display: grid;
  width: 33px;
  height: 33px;
  flex: 0 0 auto;
  place-items: center;
  color: var(--nn-sky);
  background: var(--nn-surface);
  border: 1px solid var(--nn-line-sky);
  border-radius: 50%;
  box-shadow: 0 0 0 4px var(--nn-surface);
}

.map-footprints-list article {
  min-width: 0;
  flex: 1;
  padding: 0.78rem;
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
  border-radius: 12px;
}

.map-footprints-place {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0;
  color: var(--nn-text);
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;
}

.map-footprints-place > span {
  display: grid;
  min-width: 0;
  gap: 0.18rem;
}

.map-footprints-place strong {
  overflow: hidden;
  font-size: 0.8rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.map-footprints-place small {
  overflow: hidden;
  color: var(--nn-text-muted);
  font-size: 0.66rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.map-footprints-place > svg {
  flex: 0 0 auto;
  color: var(--nn-sky);
}

.map-footprints-date-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem 0.6rem;
  margin-top: 0.48rem;
}

.map-footprints-date-row time {
  color: var(--nn-text-muted);
  font-size: 0.63rem;
}

.map-footprints-date-row > span {
  display: inline-flex;
  align-items: center;
  gap: 0.22rem;
  padding: 0.18rem 0.4rem;
  color: var(--nn-sky);
  font-size: 0.61rem;
  background: rgb(91 206 250 / 9%);
  border-radius: 999px;
}

.map-footprints-date-row > span.is-anonymous {
  color: var(--nn-pink);
  background: rgb(245 169 184 / 10%);
}

.map-footprints-date-row > span.is-private {
  color: var(--nn-text-muted);
  background: var(--nn-fill);
}

.map-footprints-list article > p {
  margin: 0.48rem 0 0;
  color: var(--nn-text-soft);
  font-size: 0.73rem;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.map-footprints-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  margin-top: 0.48rem;
}

.map-footprints-tags span {
  padding: 0.2rem 0.42rem;
  color: var(--nn-sky);
  font-size: 0.61rem;
  background: rgb(91 206 250 / 8%);
  border-radius: 999px;
}

.map-footprints-photos {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.3rem;
  margin-top: 0.5rem;
}

.map-footprints-photos .map-footprints-photo {
  display: block;
  aspect-ratio: 1;
  width: 100%;
  padding: 0;
  overflow: hidden;
  cursor: zoom-in;
  background: var(--nn-well);
  border: 0;
  border-radius: 7px;
}

.map-footprints-photos img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.18s ease;
}

.map-footprints-photos .map-footprints-photo:hover img {
  transform: scale(1.04);
}

.map-footprints-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 0.4rem;
  margin-top: 0.6rem;
  padding-top: 0.55rem;
  border-top: 1px solid var(--nn-line);
}

.map-footprints-actions > span {
  flex: 1;
  color: var(--nn-text-muted);
  font-size: 0.65rem;
}

.map-footprints-delete,
.map-footprints-confirm-delete,
.map-footprints-cancel-delete {
  display: inline-flex;
  min-height: 29px;
  align-items: center;
  gap: 0.28rem;
  padding: 0 0.45rem;
  font: inherit;
  font-size: 0.64rem;
  cursor: pointer;
  background: transparent;
  border: 1px solid var(--nn-line);
  border-radius: 8px;
}

.map-footprints-delete {
  color: var(--nn-text-muted);
}

.map-footprints-confirm-delete {
  color: #fecaca;
  border-color: rgb(248 113 113 / 30%);
}

.map-footprints-cancel-delete {
  color: var(--nn-text-soft);
}

.map-footprints-actions button:disabled {
  cursor: wait;
  opacity: 0.55;
}

.map-footprints-spin {
  animation: map-footprints-spin 0.8s linear infinite;
}

@keyframes map-footprints-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 900px) {
  .map-footprints-page {
    padding: 0.85rem 0.9rem 1.5rem;
  }

  .map-footprints-header {
    padding-top: 0.6rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .map-footprints-spin {
    animation: none;
  }

  .map-footprints-photos img {
    transition: none;
  }
}
</style>
