<!-- eslint-disable @typescript-eslint/no-explicit-any -->
<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  Camera,
  ImagePlus,
  LoaderCircle,
  LocateFixed,
  MapPin,
  Search,
  Trash2,
  X
} from 'lucide-vue-next'
import {
  createMapCheckin,
  discardMapCheckinPhotos,
  uploadMapCheckinPhoto,
  type CheckinVisibility,
  type GatheringSpot,
  type MapCheckinTag,
  type UploadedMapCheckinPhoto,
  type UserFootprintItem
} from '@/api/mapCheckins'
import { gcj02ToWgs84, wgs84ToGcj02 } from '@/utils/geo'
import { alertService } from '@/utils/alertService'

declare global {
  interface Window {
    AMap?: any
  }
}

interface WgsCoordinates {
  latitude: number
  longitude: number
}

interface PlaceOption {
  id: string
  name: string
  category: string | null
  city: string | null
  address: string | null
  coordinates: WgsCoordinates
}

interface PhotoDraft {
  key: string
  file: File
  previewUrl: string
  assetId: number | null
  uploaded: UploadedMapCheckinPhoto | null
  progress: number
  status: 'UPLOADING' | 'READY' | 'FAILED'
  removed: boolean
}

const props = defineProps<{
  open: boolean
  accessToken: string
  initialCoordinates: WgsCoordinates | null
  presetSpot: GatheringSpot | null
  cityName: string
}>()

const emit = defineEmits<{
  close: []
  submitted: [footprint: UserFootprintItem]
  authRequired: []
}>()

const { $api } = useNuxtApp()
const { t } = useI18n()
const panel = ref<HTMLElement | null>(null)
const searchKeyword = ref('')
const spotName = ref('')
const spotId = ref<number | null>(null)
const poiId = ref<string | null>(null)
const category = ref<string | null>(null)
const address = ref<string | null>(null)
const city = ref<string | null>(null)
const coordinates = ref<WgsCoordinates | null>(null)
const note = ref('')
const visibility = ref<CheckinVisibility>('PUBLIC')
const selectedTags = ref<MapCheckinTag[]>([])
const places = ref<PlaceOption[]>([])
const placeSearching = ref(false)
const locating = ref(false)
const submitting = ref(false)
const formError = ref('')
const photoDrafts = ref<PhotoDraft[]>([])
let placeSearch: any
let searchRequestId = 0
let searchTimer = 0

const tagOptions: Array<{ value: MapCheckinTag, labelKey: string }> = [
  { value: 'EXPLORE', labelKey: 'map.checkin.tags.explore' },
  { value: 'MEETUP', labelKey: 'map.checkin.tags.meetup' },
  { value: 'CONVENTION', labelKey: 'map.checkin.tags.convention' },
  { value: 'WALK', labelKey: 'map.checkin.tags.walk' },
  { value: 'MEMORIAL', labelKey: 'map.checkin.tags.memorial' }
]

const visibilityOptions: Array<{
  value: CheckinVisibility
  titleKey: string
  descriptionKey: string
}> = [
  {
    value: 'PUBLIC',
    titleKey: 'map.checkin.privacy.public.title',
    descriptionKey: 'map.checkin.privacy.public.description'
  },
  {
    value: 'ANONYMOUS',
    titleKey: 'map.checkin.privacy.anonymous.title',
    descriptionKey: 'map.checkin.privacy.anonymous.description'
  },
  {
    value: 'PRIVATE',
    titleKey: 'map.checkin.privacy.private.title',
    descriptionKey: 'map.checkin.privacy.private.description'
  }
]

const locationReady = computed(() => (
  Number.isFinite(coordinates.value?.latitude)
  && Number.isFinite(coordinates.value?.longitude)
))
const noteLength = computed(() => Array.from(note.value).length)
const canSubmit = computed(() => (
  spotName.value.trim().length > 0
  && locationReady.value
  && noteLength.value <= 150
  && photoDrafts.value.every(photo => photo.status === 'READY')
  && !submitting.value
))
const uploadingPhotos = computed(() => (
  photoDrafts.value.some(photo => photo.status === 'UPLOADING')
))

function notifyFormError(message: string, type: 'warning' | 'error' = 'warning') {
  formError.value = message
  if (type === 'error') alertService.error(message)
  else alertService.warning(message)
}

useBodyScrollLock(() => props.open)
useEscapeKey(requestClose, () => props.open)

watch(() => props.open, (open) => {
  if (!open) return
  resetForm()
  void nextTick(async () => {
    panel.value?.focus()
    if (props.presetSpot) {
      applyPresetSpot(props.presetSpot)
      return
    }
    await initializeNearbySearch()
  })
})

watch(searchKeyword, (value) => {
  if (searchTimer) window.clearTimeout(searchTimer)
  searchTimer = window.setTimeout(() => {
    if (props.open && value.trim().length >= 2) {
      void searchPlaces(value.trim())
    }
  }, 380)
})

onBeforeUnmount(() => {
  searchRequestId += 1
  if (searchTimer) window.clearTimeout(searchTimer)
  discardDraftsOnUnmount()
})

function resetForm() {
  searchKeyword.value = ''
  spotName.value = ''
  spotId.value = null
  poiId.value = null
  category.value = null
  address.value = null
  city.value = props.cityName || null
  coordinates.value = props.initialCoordinates
    ? { ...props.initialCoordinates }
    : null
  note.value = ''
  visibility.value = 'PUBLIC'
  selectedTags.value = []
  releasePhotoDrafts(true)
  places.value = []
  placeSearching.value = false
  locating.value = false
  submitting.value = false
  formError.value = ''
}

function applyPresetSpot(spot: GatheringSpot) {
  spotName.value = spot.name
  searchKeyword.value = spot.name
  spotId.value = spot.id
  poiId.value = spot.poiId
  category.value = spot.category
  address.value = spot.address
  city.value = spot.city || props.cityName || null
  coordinates.value = {
    latitude: spot.latitude,
    longitude: spot.longitude
  }
  places.value = []
}

async function initializeNearbySearch() {
  locating.value = true
  try {
    const browser = await browserCoordinates()
    if (browser) {
      coordinates.value = browser
    }
  } finally {
    if (props.open) locating.value = false
  }
  await searchPlaces('')
}

function browserCoordinates(): Promise<WgsCoordinates | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(null)
      return
    }
    navigator.geolocation.getCurrentPosition(
      position => resolve({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude
      }),
      () => resolve(null),
      {
        enableHighAccuracy: false,
        timeout: 7000,
        maximumAge: 300000
      }
    )
  })
}

function ensurePlaceSearch(): Promise<any> {
  if (!window.AMap) return Promise.reject(new Error('AMAP_MISSING'))
  if (window.AMap.PlaceSearch) return Promise.resolve(window.AMap)
  return new Promise((resolve, reject) => {
    window.AMap.plugin(['AMap.PlaceSearch'], () => {
      if (window.AMap?.PlaceSearch) resolve(window.AMap)
      else reject(new Error('PLACE_SEARCH_MISSING'))
    })
  })
}

async function searchPlaces(keyword: string) {
  const requestId = ++searchRequestId
  placeSearching.value = true
  formError.value = ''
  try {
    await ensurePlaceSearch()
    if (requestId !== searchRequestId || !props.open) return
    const searchCity = city.value || props.cityName || ''
    if (!placeSearch) {
      placeSearch = new window.AMap.PlaceSearch({
        pageIndex: 1,
        pageSize: 10,
        city: searchCity || undefined,
        citylimit: Boolean(searchCity),
        extensions: 'all'
      })
    } else {
      placeSearch.setCity(searchCity || '全国')
      placeSearch.setCityLimit(Boolean(searchCity))
    }

    const gcjCenter = coordinates.value
      ? wgs84ToGcj02(coordinates.value.longitude, coordinates.value.latitude)
      : null
    const normalizedKeyword = keyword.trim()
    const response = await new Promise<any>((resolve) => {
      const callback = (status: string, result: any) => {
        resolve(status === 'complete' ? result : null)
      }
      try {
        if (gcjCenter && !normalizedKeyword) {
          placeSearch.searchNearBy('', gcjCenter, 50000, callback)
        } else if (gcjCenter && normalizedKeyword) {
          placeSearch.searchNearBy(normalizedKeyword, gcjCenter, 50000, callback)
        } else {
          placeSearch.search(normalizedKeyword, callback)
        }
      } catch {
        resolve(null)
      }
    })
    if (requestId !== searchRequestId || !props.open) return
    places.value = normalizePlaces(response?.poiList?.pois)
  } catch {
    if (requestId === searchRequestId && props.open) {
      places.value = []
      notifyFormError(t('map.checkin.errors.searchFailed'))
    }
  } finally {
    if (requestId === searchRequestId && props.open) placeSearching.value = false
  }
}

function normalizePlaces(values: any): PlaceOption[] {
  if (!Array.isArray(values)) return []
  const normalized: PlaceOption[] = []
  for (const value of values) {
    const location = value?.location
    const gcjLongitude = Number(location?.getLng?.() ?? location?.lng)
    const gcjLatitude = Number(location?.getLat?.() ?? location?.lat)
    if (!Number.isFinite(gcjLongitude) || !Number.isFinite(gcjLatitude)) continue
    const [longitude, latitude] = gcj02ToWgs84(gcjLongitude, gcjLatitude)
    const name = typeof value?.name === 'string' ? value.name.trim() : ''
    if (!name) continue
    normalized.push({
      id: typeof value.id === 'string' ? value.id : '',
      name,
      category: typeof value.type === 'string' ? value.type : null,
      city: typeof value.cityname === 'string' ? value.cityname : null,
      address: typeof value.address === 'string' ? value.address : null,
      coordinates: { latitude, longitude }
    })
  }
  return normalized
}

function selectPlace(place: PlaceOption) {
  spotName.value = place.name
  searchKeyword.value = place.name
  spotId.value = null
  poiId.value = place.id || null
  category.value = place.category
  address.value = place.address
  city.value = place.city || city.value
  coordinates.value = { ...place.coordinates }
  places.value = []
  formError.value = ''
}

function onSpotNameInput() {
  if (props.presetSpot && spotName.value.trim() !== props.presetSpot.name) {
    spotId.value = null
    poiId.value = null
  } else if (!places.value.some(place => place.name === spotName.value.trim())) {
    spotId.value = null
  }
}

function toggleTag(tag: MapCheckinTag) {
  selectedTags.value = selectedTags.value.includes(tag)
    ? selectedTags.value.filter(value => value !== tag)
    : [...selectedTags.value, tag]
}

function onPhotosSelected(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  if (!files.length) return
  formError.value = ''
  const remaining = 9 - photoDrafts.value.length
  if (files.length > remaining) {
    notifyFormError(t('map.checkin.photos.maxCount'))
  }
  for (const file of files.slice(0, remaining)) {
    if (!file.type.startsWith('image/')) {
      notifyFormError(t('map.checkin.photos.invalidType'))
      continue
    }
    if (file.size > 10 * 1024 * 1024) {
      notifyFormError(t('map.checkin.photos.maxSize'))
      continue
    }
    const draft: PhotoDraft = {
      key: `${Date.now()}-${crypto.randomUUID()}`,
      file,
      previewUrl: URL.createObjectURL(file),
      assetId: null,
      uploaded: null,
      progress: 0,
      status: 'UPLOADING',
      removed: false
    }
    photoDrafts.value.push(draft)
    const reactiveDraft = photoDrafts.value[photoDrafts.value.length - 1]
    if (reactiveDraft) void uploadPhotoDraft(reactiveDraft)
  }
}

async function uploadPhotoDraft(draft: PhotoDraft) {
  draft.status = 'UPLOADING'
  draft.progress = 0
  try {
    const uploaded = await uploadMapCheckinPhoto(
      $api,
      props.accessToken,
      draft.file,
      (progress) => {
        draft.progress = progress
      }
    )
    if (draft.removed) {
      void discardMapCheckinPhotos(
        $api,
        props.accessToken,
        [uploaded.assetId]
      ).catch(() => undefined)
      return
    }
    draft.uploaded = uploaded
    draft.assetId = uploaded.assetId
    draft.progress = 100
    draft.status = 'READY'
  } catch {
    if (!draft.removed) {
      draft.status = 'FAILED'
      notifyFormError(t('map.checkin.photos.uploadFailed'), 'error')
    }
  }
}

function retryPhoto(draft: PhotoDraft) {
  if (draft.status !== 'FAILED' || submitting.value) return
  void uploadPhotoDraft(draft)
}

function removePhoto(draft: PhotoDraft) {
  draft.removed = true
  photoDrafts.value = photoDrafts.value.filter(item => item.key !== draft.key)
  URL.revokeObjectURL(draft.previewUrl)
  if (draft.assetId) {
    void discardMapCheckinPhotos(
      $api,
      props.accessToken,
      [draft.assetId]
    ).catch(() => undefined)
  }
}

function releasePhotoDrafts(discardRemote: boolean) {
  const assetIds = photoDrafts.value
    .map(photo => photo.assetId)
    .filter((id): id is number => Number.isSafeInteger(id) && (id ?? 0) > 0)
  for (const photo of photoDrafts.value) {
    photo.removed = true
    URL.revokeObjectURL(photo.previewUrl)
  }
  photoDrafts.value = []
  if (discardRemote && assetIds.length && props.accessToken) {
    void discardMapCheckinPhotos(
      $api,
      props.accessToken,
      assetIds
    ).catch(() => undefined)
  }
}

function discardDraftsOnUnmount() {
  releasePhotoDrafts(true)
}

function requestClose() {
  if (submitting.value) return
  releasePhotoDrafts(true)
  emit('close')
}

async function submit() {
  if (submitting.value) return
  formError.value = ''
  if (!props.accessToken) {
    emit('authRequired')
    return
  }
  if (!spotName.value.trim()) {
    notifyFormError(t('map.checkin.errors.spotNameRequired'))
    return
  }
  if (!coordinates.value
    || !Number.isFinite(coordinates.value.latitude)
    || !Number.isFinite(coordinates.value.longitude)) {
    notifyFormError(t('map.checkin.errors.locationRequired'))
    return
  }
  if (noteLength.value > 150) {
    notifyFormError(t('map.checkin.errors.noteTooLong'))
    return
  }
  if (uploadingPhotos.value) {
    notifyFormError(t('map.checkin.photos.stillUploading'))
    return
  }
  if (photoDrafts.value.some(photo => photo.status !== 'READY')) {
    notifyFormError(t('map.checkin.photos.uploadFailed'), 'error')
    return
  }

  submitting.value = true
  try {
    const photoAssetIds = photoDrafts.value
      .map(photo => photo.assetId)
      .filter((id): id is number => id !== null)
    const footprint = await createMapCheckin($api, props.accessToken, {
      spotId: spotId.value,
      poiId: poiId.value,
      spotName: spotName.value,
      category: category.value,
      city: city.value,
      address: address.value,
      latitude: coordinates.value.latitude,
      longitude: coordinates.value.longitude,
      tags: selectedTags.value,
      photoAssetIds,
      note: note.value,
      visibility: visibility.value
    })
    releasePhotoDrafts(false)
    emit('submitted', footprint)
  } catch {
    notifyFormError(t('map.checkin.errors.submitFailed'), 'error')
  } finally {
    if (props.open) submitting.value = false
  }
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <Teleport to="body">
    <Transition name="map-checkin-panel">
      <div
        v-if="open"
        class="map-checkin-overlay"
        @click.self="requestClose"
      >
        <section
          ref="panel"
          class="map-checkin-panel"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="'map-checkin-title'"
          tabindex="-1"
        >
          <header class="map-checkin-header">
            <div>
              <p class="map-checkin-eyebrow">
                {{ t('map.checkin.eyebrow') }}
              </p>
              <h2 id="map-checkin-title">
                {{ t('map.checkin.title') }}
              </h2>
              <p>{{ t('map.checkin.description') }}</p>
            </div>
            <button
              type="button"
              class="map-checkin-icon-button"
              :aria-label="t('map.checkin.close')"
              @click="requestClose"
            >
              <X :size="19" />
            </button>
          </header>

          <form
            class="map-checkin-form"
            @submit.prevent="submit"
          >
            <fieldset>
              <legend>{{ t('map.checkin.place.title') }}</legend>
              <label
                class="map-checkin-field"
                for="map-checkin-place-name"
              >
                <span>{{ t('map.checkin.place.name') }}</span>
                <div class="map-checkin-name-row">
                  <MapPin :size="16" />
                  <input
                    id="map-checkin-place-name"
                    v-model="spotName"
                    type="text"
                    maxlength="120"
                    :placeholder="t('map.checkin.place.namePlaceholder')"
                    autocomplete="off"
                    @input="onSpotNameInput"
                  >
                </div>
              </label>

              <div class="map-checkin-search">
                <input
                  v-model="searchKeyword"
                  type="search"
                  maxlength="80"
                  :placeholder="t('map.checkin.place.searchPlaceholder')"
                  :aria-label="t('map.checkin.place.searchLabel')"
                  @keydown.enter.prevent="searchPlaces(searchKeyword)"
                >
                <button
                  type="button"
                  :disabled="placeSearching || locating"
                  @click="searchPlaces(searchKeyword)"
                >
                  <LoaderCircle
                    v-if="placeSearching"
                    :size="16"
                    class="map-checkin-spin"
                  />
                  <Search
                    v-else
                    :size="16"
                  />
                  {{ placeSearching ? t('map.checkin.place.searching') : t('map.checkin.place.search') }}
                </button>
              </div>

              <p class="map-checkin-hint">
                <LocateFixed :size="14" />
                {{ locating ? t('map.checkin.place.locating') : t('map.checkin.place.hint') }}
              </p>

              <div
                v-if="placeSearching && !places.length"
                class="map-checkin-place-skeletons"
                aria-hidden="true"
              >
                <span class="nn-skeleton" />
                <span class="nn-skeleton" />
              </div>
              <ul
                v-else-if="places.length"
                class="map-checkin-places"
              >
                <li
                  v-for="place in places"
                  :key="`${place.id}-${place.name}-${place.address}`"
                >
                  <button
                    type="button"
                    @click="selectPlace(place)"
                  >
                    <MapPin :size="16" />
                    <span>
                      <strong>{{ place.name }}</strong>
                      <small>{{ place.address || place.city || t('map.checkin.place.nearby') }}</small>
                    </span>
                  </button>
                </li>
              </ul>
            </fieldset>

            <fieldset>
              <legend>{{ t('map.checkin.tags.title') }}</legend>
              <div class="map-checkin-tags">
                <button
                  v-for="tag in tagOptions"
                  :key="tag.value"
                  type="button"
                  :aria-pressed="selectedTags.includes(tag.value)"
                  @click="toggleTag(tag.value)"
                >
                  {{ t(tag.labelKey) }}
                </button>
              </div>
            </fieldset>

            <fieldset class="map-checkin-photos">
              <div class="map-checkin-legend-row">
                <legend>{{ t('map.checkin.photos.title') }}</legend>
                <small>{{ photoDrafts.length }}/9</small>
              </div>
              <input
                id="map-checkin-photo-input"
                class="map-checkin-photo-input"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                multiple
                :aria-label="t('map.checkin.photos.add')"
                @change="onPhotosSelected"
              >
              <div
                v-if="photoDrafts.length"
                class="map-checkin-photo-grid"
              >
                <figure
                  v-for="photo in photoDrafts"
                  :key="photo.key"
                >
                  <img
                    :src="photo.previewUrl"
                    :alt="t('map.checkin.photos.previewAlt')"
                  >
                  <button
                    type="button"
                    class="map-checkin-photo-remove"
                    :aria-label="t('map.checkin.photos.remove')"
                    @click="removePhoto(photo)"
                  >
                    <Trash2 :size="13" />
                  </button>
                  <div
                    v-if="photo.status === 'UPLOADING'"
                    class="map-checkin-photo-status"
                  >
                    <LoaderCircle
                      :size="17"
                      class="map-checkin-spin"
                    />
                    <span>{{ photo.progress }}%</span>
                  </div>
                  <button
                    v-else-if="photo.status === 'FAILED'"
                    type="button"
                    class="map-checkin-photo-status is-error"
                    @click="retryPhoto(photo)"
                  >
                    {{ t('map.checkin.photos.retry') }}
                  </button>
                </figure>
                <label
                  v-if="photoDrafts.length < 9"
                  class="map-checkin-photo-add"
                  for="map-checkin-photo-input"
                >
                  <ImagePlus :size="20" />
                  <span>{{ t('map.checkin.photos.addMore') }}</span>
                </label>
              </div>
              <label
                v-else
                class="map-checkin-photo-empty"
                for="map-checkin-photo-input"
              >
                <Camera :size="22" />
                <span>
                  <strong>{{ t('map.checkin.photos.add') }}</strong>
                  <small>{{ t('map.checkin.photos.hint') }}</small>
                </span>
              </label>
              <p class="map-checkin-hint">
                {{ t('map.checkin.photos.privacyHint') }}
              </p>
            </fieldset>

            <fieldset>
              <div class="map-checkin-legend-row">
                <legend>{{ t('map.checkin.note.title') }}</legend>
                <small>{{ noteLength }}/150</small>
              </div>
              <textarea
                v-model="note"
                rows="3"
                maxlength="150"
                :placeholder="t('map.checkin.note.placeholder')"
              />
            </fieldset>

            <fieldset>
              <legend>{{ t('map.checkin.privacy.title') }}</legend>
              <div class="map-checkin-privacy">
                <label
                  v-for="option in visibilityOptions"
                  :key="option.value"
                >
                  <input
                    v-model="visibility"
                    type="radio"
                    name="map-checkin-visibility"
                    :value="option.value"
                  >
                  <span>
                    <strong>{{ t(option.titleKey) }}</strong>
                    <small>{{ t(option.descriptionKey) }}</small>
                  </span>
                </label>
              </div>
            </fieldset>

            <p
              v-if="formError"
              class="map-checkin-error"
              role="alert"
            >
              {{ formError }}
            </p>

            <footer class="map-checkin-footer">
              <button
                type="button"
                class="map-checkin-cancel"
                :disabled="submitting"
                @click="requestClose"
              >
                {{ t('map.checkin.cancel') }}
              </button>
              <button
                type="submit"
                class="map-checkin-submit"
                :disabled="!canSubmit"
              >
                <LoaderCircle
                  v-if="submitting"
                  :size="17"
                  class="map-checkin-spin"
                />
                <MapPin
                  v-else
                  :size="17"
                />
                {{ submitting ? t('map.checkin.submitting') : t('map.checkin.submit') }}
              </button>
            </footer>
          </form>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.map-checkin-overlay {
  display: flex;
  position: fixed;
  z-index: 120;
  inset: 0;
  align-items: flex-start;
  justify-content: flex-end;
  padding: max(1rem, env(safe-area-inset-top)) max(1.2rem, env(safe-area-inset-right)) 1rem;
  background: linear-gradient(90deg, transparent 45%, rgb(2 6 18 / 24%));
}

.map-checkin-panel {
  display: flex;
  width: min(360px, calc(100vw - 2rem));
  max-height: calc(100dvh - 2rem - env(safe-area-inset-top));
  flex-direction: column;
  overflow: hidden;
  color: var(--nn-text-soft);
  background:
    linear-gradient(155deg, rgb(17 27 48 / 92%), rgb(8 14 29 / 94%));
  border: 1px solid var(--nn-line-sky);
  border-radius: 20px;
  box-shadow: 0 26px 80px rgb(2 6 18 / 58%);
  outline: none;
  backdrop-filter: blur(22px) saturate(1.15);
}

html.light .map-checkin-panel {
  background:
    linear-gradient(155deg, rgb(255 255 255 / 96%), rgb(239 246 253 / 94%));
  box-shadow: 0 26px 80px rgb(42 61 76 / 20%);
}

.map-checkin-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.15rem 1.15rem 0.9rem;
  border-bottom: 1px solid var(--nn-line);
}

.map-checkin-header h2 {
  margin: 0;
  color: var(--nn-text);
  font-size: 1.18rem;
  line-height: 1.3;
}

.map-checkin-header p:not(.map-checkin-eyebrow) {
  margin: 0.35rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
  line-height: 1.55;
}

.map-checkin-eyebrow {
  margin: 0 0 0.25rem;
  color: var(--nn-pink);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.map-checkin-icon-button {
  display: grid;
  width: 36px;
  height: 36px;
  flex: 0 0 auto;
  place-items: center;
  color: var(--nn-text-muted);
  cursor: pointer;
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
  border-radius: 11px;
}

.map-checkin-form {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  gap: 0.9rem;
  padding: 1rem 1.15rem max(1rem, env(safe-area-inset-bottom));
  overflow-y: auto;
  overscroll-behavior: contain;
}

.map-checkin-form fieldset {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.map-checkin-form legend,
.map-checkin-field > span {
  display: block;
  margin-bottom: 0.45rem;
  color: var(--nn-text);
  font-size: 0.78rem;
  font-weight: 650;
}

.map-checkin-name-row,
.map-checkin-search {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.map-checkin-name-row {
  padding: 0 0.7rem;
  color: var(--nn-sky);
  background: var(--nn-field);
  border: 1px solid var(--nn-line);
  border-radius: 11px;
}

.map-checkin-name-row input,
.map-checkin-search input,
.map-checkin-form textarea {
  width: 100%;
  min-width: 0;
  color: var(--nn-text);
  font: inherit;
  font-size: 0.82rem;
  background: transparent;
  border: 0;
  outline: 0;
}

.map-checkin-name-row input {
  min-height: 42px;
}

.map-checkin-search {
  margin-top: 0.5rem;
}

.map-checkin-search input {
  min-height: 50px;
  padding: 0 0.75rem;
  background: var(--nn-field);
  border: 1px solid var(--nn-line);
  border-radius: 11px;
}

.map-checkin-search button,
.map-checkin-tags button {
  display: inline-flex;
  min-height: 38px;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 0 0.7rem;
  color: var(--nn-sky);
  font: inherit;
  font-size: 0.75rem;
  font-weight: 650;
  white-space: nowrap;
  cursor: pointer;
  background: rgb(91 206 250 / 8%);
  border: 1px solid var(--nn-line-sky);
  border-radius: 10px;
}

.map-checkin-search button {
  min-height: 50px;
}

.map-checkin-search button:disabled {
  cursor: wait;
  opacity: 0.65;
}

.map-checkin-hint {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  margin: 0.45rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.7rem;
  line-height: 1.5;
}

.map-checkin-place-skeletons {
  display: grid;
  gap: 0.4rem;
  margin-top: 0.55rem;
}

.map-checkin-place-skeletons span {
  height: 42px;
  border-radius: 10px;
}

.map-checkin-places {
  display: grid;
  max-height: 13rem;
  gap: 0.35rem;
  margin: 0.55rem 0 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
}

.map-checkin-places button {
  display: flex;
  width: 100%;
  align-items: flex-start;
  gap: 0.5rem;
  padding: 0.62rem 0.68rem;
  color: var(--nn-text-soft);
  text-align: left;
  cursor: pointer;
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
  border-radius: 10px;
}

.map-checkin-places button:hover {
  background: var(--nn-fill-hover);
  border-color: var(--nn-line-sky);
}

.map-checkin-places svg {
  flex: 0 0 auto;
  margin-top: 0.12rem;
  color: var(--nn-pink);
}

.map-checkin-places span {
  display: grid;
  min-width: 0;
  gap: 0.16rem;
}

.map-checkin-places strong {
  overflow: hidden;
  color: var(--nn-text);
  font-size: 0.77rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.map-checkin-places small {
  overflow: hidden;
  color: var(--nn-text-muted);
  font-size: 0.68rem;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.map-checkin-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.map-checkin-tags button[aria-pressed='true'] {
  color: var(--nn-ink);
  background: var(--nn-sky);
  border-color: transparent;
}

.map-checkin-photo-input {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  opacity: 0;
  pointer-events: none;
}

.map-checkin-photo-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.42rem;
}

.map-checkin-photo-grid figure,
.map-checkin-photo-add {
  position: relative;
  aspect-ratio: 1;
  margin: 0;
  overflow: hidden;
  background: var(--nn-field);
  border: 1px solid var(--nn-line);
  border-radius: 11px;
}

.map-checkin-photo-grid figure img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.map-checkin-photo-remove {
  display: grid;
  position: absolute;
  z-index: 2;
  top: 0.3rem;
  right: 0.3rem;
  width: 25px;
  height: 25px;
  place-items: center;
  color: var(--nn-white);
  cursor: pointer;
  background: rgb(7 11 24 / 72%);
  border: 1px solid rgb(255 255 255 / 20%);
  border-radius: 50%;
  backdrop-filter: blur(8px);
}

.map-checkin-photo-status {
  display: flex;
  position: absolute;
  z-index: 1;
  inset: 0;
  align-items: center;
  justify-content: center;
  gap: 0.3rem;
  color: var(--nn-white);
  font: inherit;
  font-size: 0.66rem;
  font-weight: 650;
  background: rgb(7 11 24 / 58%);
  border: 0;
  backdrop-filter: blur(2px);
}

.map-checkin-photo-status.is-error {
  color: #fecaca;
  cursor: pointer;
}

.map-checkin-photo-add,
.map-checkin-photo-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.42rem;
  color: var(--nn-sky);
  font: inherit;
  font-size: 0.68rem;
  font-weight: 650;
  cursor: pointer;
  background: rgb(91 206 250 / 6%);
  border: 1px dashed var(--nn-line-sky);
  border-radius: 11px;
}

.map-checkin-photo-add {
  flex-direction: column;
}

.map-checkin-photo-empty {
  width: 100%;
  min-height: 72px;
  padding: 0.65rem 0.75rem;
  text-align: left;
}

.map-checkin-photo-empty > span {
  display: grid;
  gap: 0.15rem;
}

.map-checkin-photo-empty strong {
  color: var(--nn-text);
  font-size: 0.74rem;
}

.map-checkin-photo-empty small {
  color: var(--nn-text-muted);
  font-size: 0.65rem;
  font-weight: 400;
  line-height: 1.4;
}

.map-checkin-legend-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}

.map-checkin-legend-row legend {
  margin-bottom: 0.45rem;
}

.map-checkin-legend-row small {
  color: var(--nn-text-muted);
  font-size: 0.68rem;
}

.map-checkin-form textarea {
  box-sizing: border-box;
  min-height: 82px;
  padding: 0.65rem 0.72rem;
  line-height: 1.55;
  resize: vertical;
  background: var(--nn-field);
  border: 1px solid var(--nn-line);
  border-radius: 11px;
}

.map-checkin-form input::placeholder,
.map-checkin-form textarea::placeholder {
  color: color-mix(in srgb, var(--nn-text-muted) 78%, transparent);
}

.map-checkin-privacy {
  display: grid;
  gap: 0.4rem;
}

.map-checkin-privacy label {
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  padding: 0.62rem 0.68rem;
  cursor: pointer;
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
  border-radius: 10px;
}

.map-checkin-privacy label:has(input:checked) {
  background: rgb(91 206 250 / 9%);
  border-color: var(--nn-line-sky);
}

.map-checkin-privacy input {
  margin-top: 0.2rem;
  accent-color: var(--nn-sky);
}

.map-checkin-privacy span {
  display: grid;
  gap: 0.16rem;
}

.map-checkin-privacy strong {
  color: var(--nn-text);
  font-size: 0.75rem;
}

.map-checkin-privacy small {
  color: var(--nn-text-muted);
  font-size: 0.67rem;
  line-height: 1.45;
}

.map-checkin-error {
  margin: 0;
  padding: 0.55rem 0.65rem;
  color: #fecaca;
  font-size: 0.72rem;
  line-height: 1.45;
  background: rgb(248 113 113 / 10%);
  border: 1px solid rgb(248 113 113 / 24%);
  border-radius: 9px;
}

.map-checkin-footer {
  display: flex;
  position: sticky;
  bottom: calc(-1rem - env(safe-area-inset-bottom));
  gap: 0.55rem;
  margin: 0 -0.15rem calc(-1rem - env(safe-area-inset-bottom));
  padding: 0.8rem 0.15rem max(1rem, env(safe-area-inset-bottom));
  background: color-mix(in srgb, var(--nn-surface) 94%, transparent);
  backdrop-filter: blur(12px);
}

.map-checkin-footer button {
  display: inline-flex;
  min-height: 42px;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  font: inherit;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  border-radius: 11px;
}

.map-checkin-cancel {
  flex: 0 0 34%;
  color: var(--nn-text-muted);
  background: transparent;
  border: 1px solid var(--nn-line);
}

.map-checkin-submit {
  flex: 1;
  color: var(--nn-ink);
  background: linear-gradient(110deg, var(--nn-sky), var(--nn-pink));
  border: 0;
}

.map-checkin-footer button:disabled {
  cursor: wait;
  opacity: 0.55;
}

.map-checkin-spin {
  animation: map-checkin-spin 0.8s linear infinite;
}

.map-checkin-panel-enter-active,
.map-checkin-panel-leave-active {
  transition: opacity 0.2s ease;
}

.map-checkin-panel-enter-active .map-checkin-panel,
.map-checkin-panel-leave-active .map-checkin-panel {
  transition:
    transform 0.3s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.2s ease;
}

.map-checkin-panel-enter-from,
.map-checkin-panel-leave-to {
  opacity: 0;
}

.map-checkin-panel-enter-from .map-checkin-panel,
.map-checkin-panel-leave-to .map-checkin-panel {
  opacity: 0;
  transform: translateX(26px);
}

@keyframes map-checkin-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 900px) {
  .map-checkin-overlay {
    align-items: flex-end;
    padding: 0;
    background: rgb(2 6 18 / 54%);
  }

  .map-checkin-panel {
    width: 100%;
    max-height: min(88dvh, 760px);
    border-right: 0;
    border-bottom: 0;
    border-left: 0;
    border-radius: 22px 22px 0 0;
  }

  .map-checkin-header {
    padding-top: 1rem;
  }

  .map-checkin-form {
    padding-bottom: max(1rem, env(safe-area-inset-bottom));
  }

  .map-checkin-footer {
    bottom: calc(-1rem - env(safe-area-inset-bottom));
    margin-bottom: calc(-1rem - env(safe-area-inset-bottom));
  }

  .map-checkin-panel-enter-from .map-checkin-panel,
  .map-checkin-panel-leave-to .map-checkin-panel {
    transform: translateY(36px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .map-checkin-panel,
  .map-checkin-panel-enter-active,
  .map-checkin-panel-leave-active,
  .map-checkin-panel-enter-active .map-checkin-panel,
  .map-checkin-panel-leave-active .map-checkin-panel {
    transition: none;
  }

  .map-checkin-spin {
    animation: none;
  }
}
</style>
