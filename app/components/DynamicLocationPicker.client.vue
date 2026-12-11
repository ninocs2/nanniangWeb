<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<!-- eslint-disable @typescript-eslint/no-explicit-any -->
<script setup lang="ts">
import { LocateFixed, MapPin, Search } from 'lucide-vue-next'
import type { DynamicLocation } from '@/api/dynamics'

declare global {
  interface Window {
    AMap?: any
    _AMapSecurityConfig?: { securityJsCode?: string }
  }
}

const props = defineProps<{
  amapKey: string
  amapSecurityCode: string
  modelValue: DynamicLocation | null
}>()

const emit = defineEmits<{
  'update:modelValue': [value: DynamicLocation | null]
}>()

const { t } = useI18n()
const { formatNumber } = useLocaleIntl()

interface SearchResult {
  id: string
  name: string
  address: string
  distance: number | null
  longitude: number
  latitude: number
  adcode: string
}

const container = ref<HTMLDivElement | null>(null)
const keyword = ref('')
const results = ref<SearchResult[]>([])
const loading = ref(false)
const locating = ref(false)
const searching = ref(false)
/** 错误提示只存 i18n 键，切换语言时文案跟着变。 */
const errorKey = ref('')
const errorMessage = computed(() => (errorKey.value ? t(errorKey.value) : ''))
let map: any
let marker: any
let geocoder: any
let placeSearch: any
let amapPromise: Promise<any> | null = null
let disposed = false

const selectedText = computed(() => (
  props.modelValue?.address
  || [props.modelValue?.province, props.modelValue?.city, props.modelValue?.district]
    .filter(Boolean)
    .join(' ')
))

function loadAMap(): Promise<any> {
  if (window.AMap) return Promise.resolve(window.AMap)
  if (!props.amapKey) return Promise.reject(new Error('NO_KEY'))
  if (!amapPromise) {
    amapPromise = new Promise((resolve, reject) => {
      if (props.amapSecurityCode) {
        window._AMapSecurityConfig = { securityJsCode: props.amapSecurityCode }
      }
      const script = document.createElement('script')
      script.src = `https://webapi.amap.com/maps?v=2.0&key=${encodeURIComponent(props.amapKey)}`
      script.async = true
      script.onload = () => {
        if (window.AMap) resolve(window.AMap)
        else reject(new Error('AMAP_MISSING'))
      }
      script.onerror = () => reject(new Error('AMAP_SCRIPT'))
      document.head.appendChild(script)
    })
  }
  return amapPromise
}

function toCoordinate(value: unknown): number | null {
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function normalizeAdcode(value: unknown) {
  const code = String(value ?? '').replace(/^156/, '')
  return /^\d{6}$/.test(code) ? code : ''
}

function setMarker(longitude: number, latitude: number) {
  if (!window.AMap || !map) return
  if (!marker) {
    marker = new window.AMap.Marker({
      position: [longitude, latitude],
      draggable: true,
      map
    })
    marker.on('dragend', (event: any) => {
      const lng = toCoordinate(event?.lnglat?.getLng?.() ?? event?.lnglat?.lng)
      const lat = toCoordinate(event?.lnglat?.getLat?.() ?? event?.lnglat?.lat)
      if (lng !== null && lat !== null) void reverseGeocode(lng, lat)
    })
  } else {
    marker.setPosition([longitude, latitude])
  }
  map.setZoomAndCenter(16, [longitude, latitude])
}

function reverseGeocode(longitude: number, latitude: number): Promise<DynamicLocation> {
  return new Promise((resolve) => {
    const fallback = (): DynamicLocation => ({
      longitude,
      latitude,
      address: '',
      province: '',
      city: '',
      district: '',
      adcode: ''
    })
    if (!geocoder) {
      resolve(fallback())
      return
    }
    geocoder.getAddress([longitude, latitude], (status: string, result: any) => {
      if (status !== 'complete') {
        resolve(fallback())
        return
      }
      const component = result?.regeocode?.addressComponent ?? {}
      resolve({
        longitude,
        latitude,
        address: String(result?.regeocode?.formattedAddress ?? ''),
        province: String(component.province ?? ''),
        city: String(component.city ?? ''),
        district: String(component.district ?? ''),
        adcode: normalizeAdcode(component.adcode)
      })
    })
  })
}

async function applyCoordinates(longitude: number, latitude: number) {
  const location = await reverseGeocode(longitude, latitude)
  if (disposed) return
  setMarker(longitude, latitude)
  emit('update:modelValue', location)
}

function locateCurrent() {
  if (locating.value || !window.AMap) return
  locating.value = true
  errorKey.value = ''
  window.AMap.plugin(['AMap.Geolocation'], () => {
    try {
      const geolocation = new window.AMap.Geolocation({
        enableHighAccuracy: true,
        timeout: 10000,
        needAddress: true,
        extensions: 'base',
        showButton: false,
        showMarker: false,
        showCircle: false,
        panToLocation: false,
        zoomToAccuracy: false
      })
      geolocation.getCurrentPosition((status: string, result: any) => {
        if (status !== 'complete') {
          locating.value = false
          errorKey.value = 'map.picker.geolocationFailed'
          return
        }
        const longitude = toCoordinate(result?.position?.getLng?.() ?? result?.position?.lng)
        const latitude = toCoordinate(result?.position?.getLat?.() ?? result?.position?.lat)
        if (longitude === null || latitude === null) {
          locating.value = false
          errorKey.value = 'map.picker.invalidLocation'
          return
        }
        const component = result?.addressComponent ?? {}
        const province = String(component.province ?? '')
        const city = String(component.city ?? '')
        const district = String(component.district ?? '')
        const location = {
          longitude,
          latitude,
          address: String(result?.formattedAddress ?? `${province}${city}${district}`),
          province,
          city,
          district,
          adcode: normalizeAdcode(component.adcode)
        }
        emit('update:modelValue', location)
        setMarker(longitude, latitude)
        locating.value = false
      })
    } catch {
      locating.value = false
      errorKey.value = 'map.picker.locateFailed'
    }
  })
}

function searchNearby() {
  const text = keyword.value.trim()
  if (!text || searching.value || !window.AMap) return
  searching.value = true
  errorKey.value = ''
  const center = props.modelValue
    ? [props.modelValue.longitude, props.modelValue.latitude]
    : (() => {
        const value = map?.getCenter?.()
        return [
          toCoordinate(value?.getLng?.() ?? value?.lng) ?? 104.2,
          toCoordinate(value?.getLat?.() ?? value?.lat) ?? 36
        ]
      })()
  try {
    placeSearch.searchNearBy(text, center, 5000, (status: string, result: any) => {
      searching.value = false
      if (status !== 'complete') {
        results.value = []
        errorKey.value = 'map.picker.searchFailed'
        return
      }
      const pois = Array.isArray(result?.poiList?.pois) ? result.poiList.pois : []
      results.value = pois.flatMap((poi: any, index: number) => {
        const longitude = toCoordinate(poi?.location?.getLng?.() ?? poi?.location?.lng)
        const latitude = toCoordinate(poi?.location?.getLat?.() ?? poi?.location?.lat)
        if (longitude === null || latitude === null) return []
        return [{
          id: String(poi.id ?? `${longitude}-${latitude}-${index}`),
          name: String(poi.name ?? t('map.picker.untitled')),
          address: [poi.pname, poi.cityname, poi.adname, poi.address]
            .filter(Boolean)
            .join(' '),
          distance: Number.isFinite(Number(poi.distance)) ? Number(poi.distance) : null,
          longitude,
          latitude,
          adcode: normalizeAdcode(poi.adcode)
        }]
      })
      if (!results.value.length) errorKey.value = 'map.picker.searchEmpty'
    })
  } catch {
    searching.value = false
    errorKey.value = 'map.picker.searchFailed'
  }
}

function selectResult(result: SearchResult) {
  const location: DynamicLocation = {
    longitude: result.longitude,
    latitude: result.latitude,
    address: result.address || result.name,
    province: '',
    city: '',
    district: '',
    adcode: result.adcode
  }
  emit('update:modelValue', location)
  setMarker(result.longitude, result.latitude)
  results.value = []
}

async function initialize() {
  if (!container.value) return
  if (!props.amapKey) {
    errorKey.value = 'map.picker.missingKey'
    return
  }
  loading.value = true
  try {
    const AMap = await loadAMap()
    if (disposed || !container.value) return
    await new Promise<void>((resolve) => {
      AMap.plugin(
        ['AMap.Geolocation', 'AMap.Geocoder', 'AMap.PlaceSearch'],
        () => resolve()
      )
    })
    if (disposed || !container.value) return
    geocoder = new AMap.Geocoder({ radius: 1000, extensions: 'base' })
    placeSearch = new AMap.PlaceSearch({ pageSize: 12, extensions: 'base' })
    map = new AMap.Map(container.value, {
      zoom: 4,
      center: props.modelValue
        ? [props.modelValue.longitude, props.modelValue.latitude]
        : [104.2, 36],
      viewMode: '2D',
      mapStyle: 'amap://styles/dark',
      resizeEnable: true
    })
    map.on('click', (event: any) => {
      const longitude = toCoordinate(event?.lnglat?.getLng?.() ?? event?.lnglat?.lng)
      const latitude = toCoordinate(event?.lnglat?.getLat?.() ?? event?.lnglat?.lat)
      if (longitude !== null && latitude !== null) void applyCoordinates(longitude, latitude)
    })
    if (props.modelValue) {
      setMarker(props.modelValue.longitude, props.modelValue.latitude)
    } else {
      locateCurrent()
    }
  } catch {
    errorKey.value = 'map.picker.mapLoadFailed'
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  void initialize()
})

onBeforeUnmount(() => {
  disposed = true
  marker?.setMap(null)
  map?.destroy()
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <section class="location-picker">
    <div class="location-search">
      <div class="search-input">
        <Search
          :size="16"
          class="search-icon"
        />
        <input
          v-model="keyword"
          type="search"
          :placeholder="t('map.picker.searchPlaceholder')"
          :aria-label="t('map.picker.searchLabel')"
          @keydown.enter.prevent="searchNearby"
        >
      </div>
      <button
        type="button"
        class="search-button"
        :disabled="searching || !keyword.trim()"
        @click="searchNearby"
      >
        <Search :size="15" />
        {{ searching ? t('map.picker.searching') : t('map.picker.search') }}
      </button>
      <button
        type="button"
        class="locate-button"
        :disabled="locating"
        @click="locateCurrent"
      >
        <LocateFixed :size="15" />
        {{ locating ? t('map.picker.locating') : t('map.picker.locate') }}
      </button>
    </div>

    <div class="location-content">
      <aside
        v-if="results.length || errorMessage"
        class="search-results"
      >
        <button
          v-for="result in results"
          :key="result.id"
          type="button"
          @click="selectResult(result)"
        >
          <MapPin :size="14" />
          <span>
            <strong>{{ result.name }}</strong>
            <small>{{ result.address }}</small>
            <em v-if="result.distance !== null">{{ t('map.picker.distanceMeters', { distance: formatNumber(result.distance) }) }}</em>
          </span>
        </button>
        <p
          v-if="errorMessage"
          class="search-error"
          role="status"
        >
          {{ errorMessage }}
        </p>
      </aside>

      <div class="map-wrap">
        <div
          ref="container"
          class="location-map"
          role="application"
          :aria-label="t('map.picker.mapLabel')"
        />
        <div
          v-if="loading"
          class="map-overlay"
        >
          {{ t('map.mapLoading') }}
        </div>
      </div>
    </div>

    <p
      v-if="modelValue"
      class="selected-location"
    >
      <MapPin :size="15" />
      {{ selectedText || `${modelValue.longitude}, ${modelValue.latitude}` }}
    </p>
    <p
      v-else
      class="selected-location selected-location--empty"
    >
      {{ t('map.picker.hint') }}
    </p>
  </section>
</template>

<style scoped>
.location-picker {
  border-radius: 12px;
  overflow: hidden;
}

.location-search {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.7rem;
  border-bottom: 1px solid rgb(148 163 184 / 10%);
}

.search-input {
  display: flex;
  height: 40px;
  min-width: 0;
  flex: 1 1 auto;
  align-items: center;
  gap: 0.4rem;
  padding: 0 0.65rem;
  overflow: hidden;
  color: var(--nn-text-muted);
  background: var(--nn-field);
  border: 1px solid rgb(148 163 184 / 16%);
  border-radius: 9px;
  transition:
    border-color 0.18s ease,
    box-shadow 0.18s ease;
}

.search-input:focus-within {
  border-color: var(--nn-sky);
  box-shadow: 0 0 0 3px rgb(91 206 250 / 24%);
}

.search-icon {
  width: 16px;
  height: 16px;
  flex: 0 0 auto;
  color: var(--nn-text-muted);
}

.search-input input {
  min-width: 0;
  width: 100%;
  height: 38px;
  padding: 0;
  color: var(--nn-text);
  font: inherit;
  font-size: 0.8rem;
  line-height: 1;
  appearance: none;
  background: transparent;
  border: 0;
  outline: none;
}

.search-input input::placeholder {
  color: var(--nn-text-muted);
}

.search-input input::-webkit-search-cancel-button {
  display: none;
}

.location-search > button {
  display: inline-flex;
  height: 40px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  gap: 0.3rem;
  padding: 0 0.7rem;
  color: var(--nn-sky);
  font: inherit;
  font-size: 0.74rem;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  appearance: none;
  cursor: pointer;
  background: rgb(91 206 250 / 14%);
  border: 0;
  border-radius: 8px;
  transition:
    color 0.18s ease,
    background-color 0.18s ease,
    border-color 0.18s ease;
}

.location-search > button:hover:not(:disabled) {
  color: var(--nn-text);
  background: rgb(91 206 250 / 24%);
}

.location-search > button:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

.location-search > button:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.location-search .locate-button {
  color: var(--nn-sky);
  background: rgb(14 116 144 / 14%);
  border: 1px solid rgb(34 211 238 / 18%);
}

.search-button svg,
.locate-button svg {
  width: 15px;
  height: 15px;
  flex: 0 0 auto;
}

.location-content {
  display: flex;
  min-height: 350px;
}

.search-results {
  width: 260px;
  max-height: 420px;
  flex: 0 0 auto;
  padding: 0.25rem 0.5rem 0.5rem;
  overflow-y: auto;
  border-right: 1px solid rgb(148 163 184 / 12%);
}

.search-results > button {
  display: flex;
  width: 100%;
  align-items: flex-start;
  gap: 0.4rem;
  padding: 0.6rem 0.45rem;
  color: var(--nn-sky);
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-bottom: 1px solid rgb(148 163 184 / 8%);
}

.search-results > button:hover {
  background: rgb(91 206 250 / 10%);
}

.search-results > button span {
  display: grid;
  min-width: 0;
  gap: 0.15rem;
}

.search-results strong {
  color: var(--nn-text-soft);
  font-size: 0.78rem;
}

.search-results small {
  color: var(--nn-text-muted);
  font-size: 0.68rem;
  line-height: 1.4;
}

.search-results em {
  color: var(--nn-sky);
  font-size: 0.66rem;
  font-style: normal;
}

.search-error {
  padding: 0.6rem 0.45rem;
  color: #fca5a5;
  font-size: 0.72rem;
}

.map-wrap {
  position: relative;
  min-width: 0;
  flex: 1 1 auto;
}

.location-map {
  width: 100%;
  height: 420px;
  background: var(--nn-well);
}

.map-overlay {
  display: grid;
  position: absolute;
  inset: 0;
  color: var(--nn-text-muted);
  font-size: 0.8rem;
  background: color-mix(in srgb, var(--nn-raised) 82%, transparent);
  place-items: center;
}

.selected-location {
  display: flex;
  align-items: flex-start;
  gap: 0.35rem;
  margin: 0;
  padding: 0.7rem;
  color: var(--nn-sky);
  font-size: 0.74rem;
  line-height: 1.5;
  border-top: 1px solid rgb(148 163 184 / 12%);
}

.selected-location--empty {
  color: var(--nn-text-muted);
}

@media (max-width: 720px) {
  .location-search {
    flex-wrap: wrap;
  }

  .search-input {
    flex: 1 1 100%;
    flex-basis: 100%;
  }

  .location-search > button {
    flex: 1 1 0;
    min-width: 0;
  }

  .location-content {
    flex-direction: column;
  }

  .search-results {
    width: 100%;
    max-height: 180px;
    border-right: 0;
    border-bottom: 1px solid rgb(148 163 184 / 12%);
  }

  .location-map {
    height: 300px;
  }
}
</style>
