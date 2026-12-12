<script setup lang="ts">
/* eslint-disable better-tailwindcss/no-unknown-classes */
import {
  CalendarHeart,
  ChevronRight,
  LoaderCircle,
  MapPin,
  MessageCircle,
  Sparkles,
  Users,
  X
} from 'lucide-vue-next'
import {
  fetchSpotCheckins,
  type GatheringSpot,
  type MapCheckinItem,
  type MapCheckinPage,
  type MapCheckinTag
} from '@/api/mapCheckins'

const props = defineProps<{
  open: boolean
  spot: GatheringSpot | null
}>()

const emit = defineEmits<{
  close: []
  checkin: [spot: GatheringSpot]
}>()

const { $api } = useNuxtApp()
const { t, locale } = useI18n()
const loading = ref(false)
const loadingMore = ref(false)
const loadFailed = ref(false)
const timeline = ref<MapCheckinPage | null>(null)
let controller: AbortController | undefined

const publicCheckins = computed(() => timeline.value?.items ?? [])
const hasCheckins = computed(() => publicCheckins.value.length > 0)

useBodyScrollLock(() => props.open)
useEscapeKey(() => emit('close'), () => props.open)

watch(
  () => [props.open, props.spot?.id] as const,
  ([open]) => {
    if (open && props.spot) {
      void loadFirstPage()
    }
  }
)

onBeforeUnmount(() => controller?.abort())

async function loadFirstPage() {
  if (!props.spot) return
  controller?.abort()
  controller = new AbortController()
  loading.value = true
  loadFailed.value = false
  timeline.value = null
  try {
    timeline.value = await fetchSpotCheckins(
      $api,
      props.spot.id,
      1,
      20,
      controller.signal
    )
  } catch {
    if (!controller.signal.aborted) loadFailed.value = true
  } finally {
    if (!controller.signal.aborted) loading.value = false
  }
}

async function loadMore() {
  if (!props.spot || !timeline.value?.hasNext || loadingMore.value) return
  loadingMore.value = true
  try {
    const next = await fetchSpotCheckins(
      $api,
      props.spot.id,
      timeline.value.page + 1,
      timeline.value.size
    )
    timeline.value = {
      ...next,
      items: [...timeline.value.items, ...next.items]
    }
  } catch {
    loadFailed.value = true
  } finally {
    loadingMore.value = false
  }
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return value
  return new Intl.DateTimeFormat(locale.value, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date)
}

function tagLabel(value: MapCheckinTag | string): string {
  const key = `map.checkin.tags.${value.toLowerCase()}`
  const translated = t(key)
  return translated === key ? value : translated
}

function visibilityLabel(value: MapCheckinItem['visibility']): string {
  return t(`map.checkin.privacy.${value.toLowerCase()}.title`)
}

function initial(value: string): string {
  return Array.from(value.trim())[0]?.toUpperCase() || '•'
}
</script>

<template>
  <Teleport to="body">
    <Transition name="map-drawer">
      <div
        v-if="open && spot"
        class="map-drawer-overlay"
        @click.self="emit('close')"
      >
        <aside
          class="map-spot-drawer"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="'map-spot-drawer-title'"
        >
          <header class="map-drawer-header">
            <div>
              <p>{{ t('map.spot.eyebrow') }}</p>
              <h2 id="map-spot-drawer-title">
                {{ spot.name }}
              </h2>
            </div>
            <button
              type="button"
              class="map-drawer-close"
              :aria-label="t('map.spot.close')"
              @click="emit('close')"
            >
              <X :size="19" />
            </button>
          </header>

          <div class="map-drawer-scroll">
            <div class="map-spot-summary">
              <p>
                <MapPin :size="16" />
                <span>{{ spot.address || spot.city || t('map.spot.addressFallback') }}</span>
              </p>
              <div class="map-spot-meta">
                <span>
                  <Users :size="16" />
                  {{ t('map.spot.checkinCount', { count: spot.checkinCount }) }}
                </span>
                <span v-if="spot.category">
                  <Sparkles :size="16" />
                  {{ spot.category }}
                </span>
              </div>
            </div>

            <div
              v-if="spot.latestCheckin"
              class="map-spot-latest"
            >
              <span class="map-spot-quote-mark">“</span>
              <p>{{ spot.latestCheckin.note || t('map.spot.noteOnlyTags') }}</p>
              <small>
                {{ spot.latestCheckin.userName }}
                · {{ visibilityLabel(spot.latestCheckin.visibility) }}
              </small>
            </div>

            <div class="map-spot-timeline-heading">
              <div>
                <p class="map-drawer-kicker">
                  {{ t('map.spot.timelineEyebrow') }}
                </p>
                <h3>{{ t('map.spot.timelineTitle') }}</h3>
              </div>
              <MessageCircle :size="19" />
            </div>

            <div
              v-if="loading"
              class="map-timeline-skeletons"
              aria-hidden="true"
            >
              <article
                v-for="index in 3"
                :key="index"
              >
                <span class="nn-skeleton map-timeline-avatar" />
                <div>
                  <span class="nn-skeleton" />
                  <span class="nn-skeleton" />
                </div>
              </article>
            </div>

            <div
              v-else-if="loadFailed && !hasCheckins"
              class="map-timeline-state"
              role="alert"
            >
              <p>{{ t('map.spot.loadFailed') }}</p>
              <button
                type="button"
                @click="loadFirstPage"
              >
                {{ t('map.spot.retry') }}
              </button>
            </div>

            <div
              v-else-if="!hasCheckins"
              class="map-timeline-state"
              role="status"
            >
              <CalendarHeart :size="26" />
              <p>{{ t('map.spot.emptyTitle') }}</p>
              <small>{{ t('map.spot.emptyHint') }}</small>
            </div>

            <ol
              v-else
              class="map-timeline"
            >
              <li
                v-for="checkin in publicCheckins"
                :key="checkin.id"
              >
                <div class="map-timeline-avatar">
                  <img
                    v-if="checkin.avatarUrl"
                    :src="checkin.avatarUrl"
                    :alt="checkin.userName"
                    loading="lazy"
                  >
                  <span v-else>{{ initial(checkin.userName) }}</span>
                </div>
                <article>
                  <header>
                    <strong>{{ checkin.userName }}</strong>
                    <time :datetime="checkin.createdAt">{{ formatDate(checkin.createdAt) }}</time>
                  </header>
                  <p v-if="checkin.note">
                    {{ checkin.note }}
                  </p>
                  <div
                    v-if="checkin.tags.length"
                    class="map-timeline-tags"
                  >
                    <span
                      v-for="tag in checkin.tags"
                      :key="tag"
                    >
                      {{ tagLabel(tag) }}
                    </span>
                  </div>
                  <div
                    v-if="checkin.photos.length"
                    class="map-timeline-photos"
                  >
                    <a
                      v-for="photo in checkin.photos"
                      :key="photo.id"
                      :href="photo.url"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <img
                        :src="photo.url"
                        :alt="t('map.checkin.photos.previewAlt')"
                        loading="lazy"
                      >
                    </a>
                  </div>
                </article>
              </li>
            </ol>

            <button
              v-if="timeline?.hasNext"
              type="button"
              class="map-timeline-more"
              :disabled="loadingMore"
              @click="loadMore"
            >
              <LoaderCircle
                v-if="loadingMore"
                :size="16"
                class="map-drawer-spin"
              />
              <ChevronRight
                v-else
                :size="16"
              />
              {{ loadingMore ? t('map.spot.loadingMore') : t('map.spot.loadMore') }}
            </button>
          </div>

          <footer class="map-spot-footer">
            <div class="map-spot-users">
              <span
                v-for="user in spot.recentUsers.slice(0, 5)"
                :key="user.account"
                class="map-spot-user-avatar"
                :title="user.userName"
              >
                <img
                  v-if="user.avatarUrl"
                  :src="user.avatarUrl"
                  :alt="user.userName"
                  loading="lazy"
                >
                <span v-else>{{ initial(user.userName) }}</span>
              </span>
              <small v-if="spot.recentUsers.length">
                {{ t('map.spot.recentUsers') }}
              </small>
            </div>
            <button
              type="button"
              class="map-spot-checkin-button"
              @click="emit('checkin', spot)"
            >
              <MapPin :size="17" />
              {{ t('map.spot.checkinAction') }}
            </button>
          </footer>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.map-drawer-overlay {
  display: flex;
  position: fixed;
  z-index: 110;
  inset: 0;
  justify-content: flex-end;
  background: rgb(2 6 18 / 34%);
  backdrop-filter: blur(2px);
}

.map-spot-drawer {
  display: flex;
  width: min(410px, 100vw);
  height: 100%;
  flex-direction: column;
  color: var(--nn-text-soft);
  background:
    radial-gradient(circle at 100% 0%, rgb(245 169 184 / 10%), transparent 20rem),
    var(--nn-surface);
  border-left: 1px solid var(--nn-line-sky);
  box-shadow: -24px 0 70px rgb(2 6 18 / 38%);
}

.map-drawer-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding: max(1.2rem, env(safe-area-inset-top)) 1.25rem 1rem;
  border-bottom: 1px solid var(--nn-line);
}

.map-drawer-header p,
.map-drawer-kicker {
  margin: 0 0 0.3rem;
  color: var(--nn-pink);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.15em;
  text-transform: uppercase;
}

.map-drawer-header h2 {
  margin: 0;
  color: var(--nn-text);
  font-size: 1.35rem;
  line-height: 1.3;
}

.map-drawer-close {
  display: grid;
  width: 38px;
  height: 38px;
  flex: 0 0 auto;
  place-items: center;
  color: var(--nn-text-muted);
  cursor: pointer;
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
  border-radius: 11px;
}

.map-drawer-scroll {
  min-height: 0;
  flex: 1;
  padding: 1.05rem 1.25rem 1.5rem;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.map-spot-summary {
  padding: 0.85rem;
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
  border-radius: 13px;
}

.map-spot-summary p,
.map-spot-meta span {
  display: flex;
  align-items: flex-start;
  gap: 0.4rem;
  margin: 0;
  color: var(--nn-text-soft);
  font-size: 0.78rem;
  line-height: 1.5;
}

.map-spot-summary p svg {
  flex: 0 0 auto;
  margin-top: 0.14rem;
  color: var(--nn-sky);
}

.map-spot-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem 0.85rem;
  margin-top: 0.55rem;
  color: var(--nn-text-muted);
}

.map-spot-meta span {
  color: var(--nn-text-muted);
  font-size: 0.72rem;
}

.map-spot-meta svg {
  color: var(--nn-pink);
}

.map-spot-latest {
  position: relative;
  margin-top: 0.8rem;
  padding: 0.9rem 0.95rem 0.8rem 1.55rem;
  overflow: hidden;
  background: linear-gradient(130deg, rgb(91 206 250 / 9%), rgb(245 169 184 / 7%));
  border: 1px solid var(--nn-line-sky);
  border-radius: 13px;
}

.map-spot-latest p {
  margin: 0;
  color: var(--nn-text);
  font-size: 0.82rem;
  line-height: 1.6;
}

.map-spot-latest small {
  display: block;
  margin-top: 0.42rem;
  color: var(--nn-text-muted);
  font-size: 0.68rem;
}

.map-spot-quote-mark {
  position: absolute;
  top: 0.35rem;
  left: 0.55rem;
  color: var(--nn-sky);
  font-family: Georgia, serif;
  font-size: 1.7rem;
  line-height: 1;
}

.map-spot-timeline-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin: 1.4rem 0 0.85rem;
}

.map-spot-timeline-heading h3 {
  margin: 0;
  color: var(--nn-text);
  font-size: 1rem;
}

.map-spot-timeline-heading > svg {
  color: var(--nn-sky);
}

.map-timeline-skeletons {
  display: grid;
  gap: 0.8rem;
}

.map-timeline-skeletons article {
  display: flex;
  gap: 0.7rem;
}

.map-timeline-skeletons article > div {
  display: grid;
  flex: 1;
  gap: 0.35rem;
}

.map-timeline-skeletons article > div span:first-child {
  width: 45%;
  height: 13px;
}

.map-timeline-skeletons article > div span:last-child {
  height: 44px;
}

.map-timeline-avatar {
  display: grid;
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  place-items: center;
  overflow: hidden;
  color: var(--nn-ink);
  font-size: 0.72rem;
  font-weight: 750;
  background: linear-gradient(135deg, var(--nn-sky), var(--nn-pink));
  border-radius: 50%;
}

.map-timeline-avatar img,
.map-spot-user-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.map-timeline {
  position: relative;
  display: grid;
  gap: 1rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.map-timeline::before {
  position: absolute;
  top: 1rem;
  bottom: 1rem;
  left: 17px;
  width: 1px;
  content: '';
  background: var(--nn-line);
}

.map-timeline > li {
  display: flex;
  position: relative;
  align-items: flex-start;
  gap: 0.7rem;
}

.map-timeline article {
  min-width: 0;
  flex: 1;
  padding: 0.72rem 0.78rem;
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
  border-radius: 11px;
}

.map-timeline article header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.2rem 0.55rem;
}

.map-timeline article strong {
  color: var(--nn-text);
  font-size: 0.76rem;
}

.map-timeline article time {
  color: var(--nn-text-muted);
  font-size: 0.63rem;
}

.map-timeline article p {
  margin: 0.42rem 0 0;
  color: var(--nn-text-soft);
  font-size: 0.75rem;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.map-timeline-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.28rem;
  margin-top: 0.45rem;
}

.map-timeline-tags span {
  padding: 0.2rem 0.4rem;
  color: var(--nn-sky);
  font-size: 0.62rem;
  background: rgb(91 206 250 / 9%);
  border-radius: 999px;
}

.map-timeline-photos {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.3rem;
  margin-top: 0.5rem;
}

.map-timeline-photos a {
  display: block;
  aspect-ratio: 1;
  overflow: hidden;
  background: var(--nn-well);
  border-radius: 7px;
}

.map-timeline-photos img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.18s ease;
}

.map-timeline-photos a:hover img {
  transform: scale(1.04);
}

.map-timeline-state {
  display: grid;
  justify-items: center;
  gap: 0.45rem;
  padding: 1.8rem 1rem;
  color: var(--nn-text-muted);
  text-align: center;
  background: var(--nn-fill);
  border: 1px dashed var(--nn-line);
  border-radius: 12px;
}

.map-timeline-state svg {
  color: var(--nn-pink);
}

.map-timeline-state p {
  margin: 0;
  color: var(--nn-text);
  font-size: 0.78rem;
}

.map-timeline-state small {
  max-width: 16rem;
  font-size: 0.68rem;
  line-height: 1.5;
}

.map-timeline-state button,
.map-timeline-more {
  display: inline-flex;
  min-height: 36px;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  color: var(--nn-sky);
  font: inherit;
  font-size: 0.72rem;
  font-weight: 650;
  cursor: pointer;
  background: transparent;
  border: 1px solid var(--nn-line-sky);
  border-radius: 9px;
}

.map-timeline-more {
  width: 100%;
  margin-top: 0.85rem;
}

.map-spot-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
  padding: 0.85rem 1.25rem max(0.85rem, env(safe-area-inset-bottom));
  background: color-mix(in srgb, var(--nn-surface) 94%, transparent);
  border-top: 1px solid var(--nn-line);
  backdrop-filter: blur(14px);
}

.map-spot-users {
  display: flex;
  min-width: 0;
  align-items: center;
}

.map-spot-user-avatar {
  display: grid;
  width: 29px;
  height: 29px;
  place-items: center;
  overflow: hidden;
  color: var(--nn-ink);
  font-size: 0.62rem;
  font-weight: 750;
  background: linear-gradient(135deg, var(--nn-pink), var(--nn-sky));
  border: 2px solid var(--nn-surface);
  border-radius: 50%;
}

.map-spot-user-avatar + .map-spot-user-avatar {
  margin-left: -0.45rem;
}

.map-spot-users small {
  max-width: 5rem;
  margin-left: 0.4rem;
  color: var(--nn-text-muted);
  font-size: 0.62rem;
  line-height: 1.3;
}

.map-spot-checkin-button {
  display: inline-flex;
  min-height: 42px;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0 0.9rem;
  color: var(--nn-ink);
  font: inherit;
  font-size: 0.76rem;
  font-weight: 750;
  white-space: nowrap;
  cursor: pointer;
  background: linear-gradient(110deg, var(--nn-sky), var(--nn-pink));
  border: 0;
  border-radius: 11px;
}

.map-drawer-spin {
  animation: map-drawer-spin 0.8s linear infinite;
}

.map-drawer-enter-active,
.map-drawer-leave-active {
  transition: opacity 0.2s ease;
}

.map-drawer-enter-active .map-spot-drawer,
.map-drawer-leave-active .map-spot-drawer {
  transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}

.map-drawer-enter-from,
.map-drawer-leave-to {
  opacity: 0;
}

.map-drawer-enter-from .map-spot-drawer,
.map-drawer-leave-to .map-spot-drawer {
  transform: translateX(36px);
}

@keyframes map-drawer-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 900px) {
  .map-drawer-overlay {
    align-items: flex-end;
  }

  .map-spot-drawer {
    width: 100%;
    height: min(82dvh, 760px);
    border-top: 1px solid var(--nn-line-sky);
    border-left: 0;
    border-radius: 22px 22px 0 0;
  }

  .map-drawer-header {
    padding-top: 1rem;
  }

  .map-drawer-enter-from .map-spot-drawer,
  .map-drawer-leave-to .map-spot-drawer {
    transform: translateY(38px);
  }
}

@media (max-width: 420px) {
  .map-spot-footer {
    align-items: stretch;
    flex-direction: column;
  }

  .map-spot-checkin-button {
    width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .map-drawer-enter-active,
  .map-drawer-leave-active,
  .map-drawer-enter-active .map-spot-drawer,
  .map-drawer-leave-active .map-spot-drawer {
    transition: none;
  }

  .map-drawer-spin {
    animation: none;
  }

  .map-timeline-photos img {
    transition: none;
  }
}
</style>
