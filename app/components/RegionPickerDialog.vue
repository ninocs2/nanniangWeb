<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { Check, ChevronRight, MapPin, RotateCcw, X } from 'lucide-vue-next'
import {
  fetchAmapDistrictOptions,
  type AmapDistrictLevel,
  type AmapDistrictOption
} from '@/api/users'

export interface RegionSelection {
  province: string
  city: string
  district: string
  adcode: string
  level: Exclude<AmapDistrictLevel, 'country'>
}

const props = withDefaults(defineProps<{
  show: boolean
  province?: string
  city?: string
  district?: string
}>(), {
  province: '',
  city: '',
  district: ''
})

const emit = defineEmits<{
  'update:show': [value: boolean]
  'confirm': [selection: RegionSelection | null]
}>()
const { $api } = useNuxtApp()
const { accessToken } = useAuthSession()
const { t } = useI18n()

const provinces = ref<AmapDistrictOption[]>([])
const cities = ref<AmapDistrictOption[]>([])
const districts = ref<AmapDistrictOption[]>([])
const selectedProvince = ref<AmapDistrictOption | null>(null)
const selectedCity = ref<AmapDistrictOption | null>(null)
const selectedDistrict = ref<AmapDistrictOption | null>(null)
const loading = ref(false)
/** 错误提示只存 i18n 键，切换语言时文案跟着变。 */
const errorKey = ref('')
const error = computed(() => (errorKey.value ? t(errorKey.value) : ''))
let requestVersion = 0

const normalizeName = (value: string) => (
  value.trim().replace(/(特别行政区|自治区|自治州|省|市|盟|区|县|旗)$/, '')
)

const summary = computed(() => (
  [selectedProvince.value?.name, selectedCity.value?.name, selectedDistrict.value?.name]
    .filter(Boolean)
    .join(' / ')
))

const canConfirm = computed(() => Boolean(selectedProvince.value))

const close = () => {
  emit('update:show', false)
}

const loadOptions = async (
  keyword: string,
  level: AmapDistrictLevel
): Promise<AmapDistrictOption[]> => {
  if (!accessToken.value) return []
  return fetchAmapDistrictOptions($api, accessToken.value, keyword, level)
}

const initialize = async () => {
  const version = ++requestVersion
  loading.value = true
  errorKey.value = ''
  selectedProvince.value = null
  selectedCity.value = null
  selectedDistrict.value = null
  cities.value = []
  districts.value = []
  try {
    provinces.value = await loadOptions('中国', 'country')
    if (version !== requestVersion) return
    const provinceName = normalizeName(props.province)
    const province = provinces.value.find(option => (
      normalizeName(option.name) === provinceName
    ))
    if (province) {
      selectedProvince.value = province
      cities.value = await loadOptions(province.adcode, 'province')
      if (version !== requestVersion) return
      const cityName = normalizeName(props.city)
      const city = cities.value.find(option => (
        normalizeName(option.name) === cityName
      ))
      if (city) {
        selectedCity.value = city
        districts.value = await loadOptions(city.adcode, 'city')
        if (version !== requestVersion) return
        const districtName = normalizeName(props.district)
        selectedDistrict.value = districts.value.find(option => (
          normalizeName(option.name) === districtName
        )) ?? null
      }
    }
  } catch {
    if (version === requestVersion) errorKey.value = 'map.region.loadFailed'
  } finally {
    if (version === requestVersion) loading.value = false
  }
}

const selectProvince = async (option: AmapDistrictOption) => {
  selectedProvince.value = option
  selectedCity.value = null
  selectedDistrict.value = null
  cities.value = []
  districts.value = []
  loading.value = true
  errorKey.value = ''
  const version = ++requestVersion
  try {
    const options = await loadOptions(option.adcode, 'province')
    if (version === requestVersion) cities.value = options
  } finally {
    if (version === requestVersion) loading.value = false
  }
}

const selectCity = async (option: AmapDistrictOption) => {
  selectedCity.value = option
  selectedDistrict.value = null
  districts.value = []
  loading.value = true
  errorKey.value = ''
  const version = ++requestVersion
  try {
    const options = await loadOptions(option.adcode, 'city')
    if (version === requestVersion) districts.value = options
  } finally {
    if (version === requestVersion) loading.value = false
  }
}

const confirm = () => {
  const target = selectedDistrict.value || selectedCity.value || selectedProvince.value
  if (!target) return
  emit('confirm', {
    province: selectedProvince.value?.name ?? '',
    city: selectedCity.value?.name ?? '',
    district: selectedDistrict.value?.name ?? '',
    adcode: target.adcode,
    level: target.level
  })
  close()
}

const clear = () => {
  emit('confirm', null)
  close()
}

watch(() => props.show, (show) => {
  if (show) void initialize()
}, { immediate: true })
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <Teleport to="body">
    <Transition name="region-picker">
      <div
        v-if="show"
        class="region-picker-overlay"
        @click.self="close"
      >
        <section
          class="region-picker-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="region-picker-title"
        >
          <header class="region-picker-header">
            <div>
              <p><MapPin :size="14" /> {{ t('map.region.eyebrow') }}</p>
              <h2 id="region-picker-title">
                {{ t('map.region.title') }}
              </h2>
            </div>
            <button
              type="button"
              :aria-label="t('map.region.closeLabel')"
              @click="close"
            >
              <X :size="19" />
            </button>
          </header>

          <div class="region-picker-summary">
            {{ summary || t('map.region.summaryPlaceholder') }}
          </div>

          <div
            v-if="error"
            class="region-picker-error"
            role="alert"
          >
            {{ error }}
          </div>

          <div class="region-picker-columns">
            <section>
              <h3>{{ t('map.region.province') }}</h3>
              <div class="region-picker-list">
                <button
                  v-for="option in provinces"
                  :key="option.adcode"
                  type="button"
                  :class="{ active: selectedProvince?.adcode === option.adcode }"
                  @click="selectProvince(option)"
                >
                  {{ option.name }}
                  <ChevronRight :size="14" />
                </button>
              </div>
            </section>

            <section>
              <h3>{{ t('map.region.city') }}</h3>
              <div class="region-picker-list">
                <button
                  v-for="option in cities"
                  :key="option.adcode"
                  type="button"
                  :class="{ active: selectedCity?.adcode === option.adcode }"
                  @click="selectCity(option)"
                >
                  {{ option.name }}
                  <ChevronRight :size="14" />
                </button>
                <p v-if="!cities.length">
                  {{ selectedProvince ? t('map.region.cityEmpty') : t('map.region.cityHint') }}
                </p>
              </div>
            </section>

            <section>
              <h3>{{ t('map.region.district') }}</h3>
              <div class="region-picker-list">
                <button
                  v-for="option in districts"
                  :key="option.adcode"
                  type="button"
                  :class="{ active: selectedDistrict?.adcode === option.adcode }"
                  @click="selectedDistrict = option"
                >
                  {{ option.name }}
                  <Check
                    v-if="selectedDistrict?.adcode === option.adcode"
                    :size="14"
                  />
                </button>
                <p v-if="!districts.length">
                  {{ selectedCity ? t('map.region.districtEmpty') : t('map.region.districtHint') }}
                </p>
              </div>
            </section>
          </div>

          <footer class="region-picker-actions">
            <span
              v-if="loading"
              class="region-picker-loading"
            >
              {{ t('map.region.loading') }}
            </span>
            <button
              type="button"
              class="region-picker-clear"
              @click="clear"
            >
              <RotateCcw :size="15" />
              {{ t('map.region.clear') }}
            </button>
            <button
              type="button"
              class="region-picker-confirm"
              :disabled="!canConfirm || loading"
              @click="confirm"
            >
              {{ t('map.region.confirm') }}
            </button>
          </footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.region-picker-overlay {
  display: grid;
  position: fixed;
  inset: 0;
  z-index: 2100;
  padding: 1rem;
  background: var(--nn-overlay);
  backdrop-filter: blur(6px);
  place-items: center;
}

.region-picker-dialog {
  display: flex;
  width: min(100%, 880px);
  min-height: 0;
  max-height: min(86dvh, 720px);
  flex-direction: column;
  overflow: hidden;
  color: var(--nn-text-soft);
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: 18px;
  box-shadow: var(--nn-shadow);
}

.region-picker-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.2rem 1.25rem 0.9rem;
  border-bottom: 1px solid var(--nn-line);
}

.region-picker-header p {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  margin: 0 0 0.25rem;
  color: var(--nn-sky);
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.region-picker-header h2 {
  margin: 0;
  color: var(--nn-text);
  font-size: 1.2rem;
}

.region-picker-header > button {
  display: inline-flex;
  width: 34px;
  height: 34px;
  align-items: center;
  justify-content: center;
  color: var(--nn-text-muted);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 9px;
}

.region-picker-header > button:hover {
  color: var(--nn-text);
  background: var(--nn-fill);
}

.region-picker-summary {
  padding: 0.7rem 1.25rem;
  color: var(--nn-sky);
  font-size: 0.82rem;
  background: rgb(91 206 250 / 8%);
  border-bottom: 1px solid var(--nn-line);
}

.region-picker-error {
  padding: 0.65rem 1.25rem;
  color: #fca5a5;
  font-size: 0.78rem;
  background: rgb(239 68 68 / 10%);
}

.region-picker-columns {
  display: grid;
  min-height: 0;
  overflow: hidden;
  flex: 1;
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.region-picker-columns > section {
  display: flex;
  min-width: 0;
  min-height: 0;
  flex-direction: column;
  overflow: hidden;
  border-right: 1px solid var(--nn-line);
}

.region-picker-columns > section:last-child {
  border-right: 0;
}

.region-picker-columns h3 {
  margin: 0;
  padding: 0.7rem 0.85rem 0.55rem;
  color: var(--nn-text-muted);
  font-size: 0.72rem;
}

.region-picker-list {
  min-height: 0;
  flex: 1;
  padding: 0 0.45rem 0.6rem;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-y;
}

.region-picker-list button {
  display: flex;
  width: 100%;
  min-height: 36px;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
  padding: 0 0.55rem;
  color: var(--nn-text-soft);
  font: inherit;
  font-size: 0.8rem;
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 8px;
}

.region-picker-list button:hover,
.region-picker-list button.active {
  color: var(--nn-text);
  background: rgb(91 206 250 / 14%);
}

.region-picker-list p {
  margin: 0.8rem 0.5rem;
  color: var(--nn-text-muted);
  font-size: 0.75rem;
  line-height: 1.5;
}

.region-picker-actions {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.9rem 1.25rem;
  border-top: 1px solid var(--nn-line);
}

.region-picker-loading {
  margin-right: auto;
  color: var(--nn-text-muted);
  font-size: 0.75rem;
}

.region-picker-actions button {
  display: inline-flex;
  min-height: 38px;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 0 0.85rem;
  font: inherit;
  font-size: 0.8rem;
  font-weight: 650;
  cursor: pointer;
  border-radius: 9px;
}

.region-picker-clear {
  margin-left: auto;
  color: var(--nn-text-soft);
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
}

.region-picker-confirm {
  color: var(--nn-ink);
  background: var(--nn-brand);
  border: 0;
}

.region-picker-confirm:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.region-picker-enter-active,
.region-picker-leave-active {
  transition: opacity 0.18s ease;
}

.region-picker-enter-from,
.region-picker-leave-to {
  opacity: 0;
}

@media (max-width: 720px) {
  .region-picker-overlay {
    overflow-y: auto;
    align-items: start;
  }

  .region-picker-columns {
    grid-template-columns: 1fr;
    grid-template-rows: repeat(3, minmax(130px, 1fr));
    overflow-y: auto;
  }

  .region-picker-columns > section {
    max-height: none;
    min-height: 0;
    border-right: 0;
    border-bottom: 1px solid var(--nn-line);
  }

  .region-picker-list {
    min-height: 0;
  }
}
</style>
