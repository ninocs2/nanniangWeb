<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  Heart,
  LocateFixed,
  MapPin,
  Save,
  Share2,
  Star,
  Trash2,
  UserPlus,
  Users
} from 'lucide-vue-next'
import {
  reverseGeocodeUserLocation,
  updateCurrentUserPrivacy,
  type PrivacySettingsRequest
} from '@/api/users'
import { isAuthSuccess } from '@/api/auth'
import {
  fetchMyVerification,
  isVerificationSuccess,
  updateVerificationPrivacy,
  useVerificationConfig,
  type VerificationStatus
} from '@/api/verification'
import { alertService } from '@/utils/alertService'
import SettingsNav from '@/components/settings/SettingsNav.vue'

definePageMeta({
  titleKey: 'settings.privacy.pageTitle',
  middleware: 'require-auth'
})

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { $api } = useNuxtApp()
const { session, isLoggedIn, accessToken, setSession } = useAuthSession()
const userInfo = computed(() => session.value?.user ?? null)
const saving = ref(false)
const locating = ref(false)

/*
 * 市级 IP 属地展示：属于同好认证模块的设置，单独保存（修改立即生效），
 * 不走本页的批量保存接口。
 */
const { data: verificationConfig } = useVerificationConfig({ lazy: true })
const verificationEnabled = computed(() => verificationConfig.value?.enabled === true)
const verificationStatus = ref<VerificationStatus | null>(null)
const verificationStatusLabel = ref('')
const cityIpEnabled = ref(false)
const cityIpSaving = ref(false)
const cityIpReady = ref(false)
const location = ref<{ latitude: number, longitude: number } | null>(null)
const form = reactive<PrivacySettingsRequest>({
  showLikes: true,
  showFavorites: true,
  showFollowers: true,
  showFollowing: true,
  showLocation: false,
  showSocialLinks: false,
  latitude: null,
  longitude: null,
  ipLocation: null
})

const locationSummary = computed(() => {
  if (!location.value) return t('settings.privacy.locationPanel.empty')
  return form.ipLocation || t('settings.privacy.locationPanel.resolved')
})

/** 表单当前值快照：用来区分「用户已经改过」和「后台同步回来的用户信息」。 */
const formSignature = () => JSON.stringify([
  form.showLikes,
  form.showFavorites,
  form.showFollowers,
  form.showFollowing,
  form.showLocation,
  form.showSocialLinks,
  form.latitude,
  form.longitude,
  form.ipLocation
])

let formBaseline = ''

const fillForm = () => {
  if (!userInfo.value) return
  form.showLikes = userInfo.value.showLikes !== false
  form.showFavorites = userInfo.value.showFavorites !== false
  form.showFollowers = userInfo.value.showFollowers !== false
  form.showFollowing = userInfo.value.showFollowing !== false
  form.showLocation = userInfo.value.showLocation === true
  form.showSocialLinks = userInfo.value.showSocialLinks === true
  let latitude = typeof userInfo.value.latitude === 'number'
    && Number.isFinite(userInfo.value.latitude)
    ? userInfo.value.latitude
    : null
  let longitude = typeof userInfo.value.longitude === 'number'
    && Number.isFinite(userInfo.value.longitude)
    ? userInfo.value.longitude
    : null
  if (latitude !== null && longitude !== null
    && Math.abs(latitude) > 90 && Math.abs(longitude) <= 90) {
    [latitude, longitude] = [longitude, latitude]
  }
  form.latitude = latitude
  form.longitude = longitude
  form.ipLocation = null
  location.value = latitude !== null && longitude !== null
    ? {
        latitude,
        longitude
      }
    : null
  formBaseline = formSignature()
}

/*
 * auth-sync 插件在每次 page:finish 后都会把服务端的用户对象写回会话，
 * 直接 watch(userInfo, fillForm) 会把用户尚未保存的开关静默回滚。
 * 这里只在表单没有未保存改动时才重新填充。
 */
watch(userInfo, () => {
  if (!userInfo.value) return
  if (formSignature() === formBaseline) fillForm()
}, { immediate: true })

const redirectToLogin = () => {
  void router.replace({
    path: '/taffy',
    query: { login: '1', return_to: route.fullPath }
  })
}

onMounted(() => {
  if (!isLoggedIn.value) redirectToLogin()
})

watch(isLoggedIn, (loggedIn) => {
  if (!loggedIn) redirectToLogin()
})

const loadVerificationPrivacy = async () => {
  if (!import.meta.client || !accessToken.value || !verificationEnabled.value) return
  try {
    const response = await fetchMyVerification($api, accessToken.value)
    if (!isVerificationSuccess(response) || !response.data) return
    verificationStatus.value = response.data.status
    verificationStatusLabel.value = response.data.statusLabel || ''
    cityIpEnabled.value = response.data.showCityIpLocation === true
    cityIpReady.value = true
  } catch {
    // 认证状态读取失败不影响其它隐私项，静默降级。
  }
}

watch(verificationEnabled, (enabled) => {
  if (enabled) void loadVerificationPrivacy()
}, { immediate: true })

const cityIpHint = computed(() => {
  if (!verificationEnabled.value) return t('settings.privacy.cityIp.disabled')
  if (!cityIpReady.value) return t('settings.privacy.cityIp.loading')
  if (verificationStatus.value === 'APPROVED') return t('settings.privacy.cityIp.approved')
  return t('settings.privacy.cityIp.pending', {
    status: verificationStatusLabel.value || t('settings.privacy.cityIp.statusFallback')
  })
})

const toggleCityIp = async () => {
  if (!verificationEnabled.value || cityIpSaving.value) return
  if (!accessToken.value) {
    alertService.error(t('settings.privacy.toast.sessionExpired'))
    return
  }
  const next = !cityIpEnabled.value
  cityIpSaving.value = true
  cityIpEnabled.value = next
  try {
    const response = await updateVerificationPrivacy($api, accessToken.value, {
      showCityIpLocation: next
    })
    if (!isVerificationSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || t('settings.privacy.cityIp.errorSave'))
    }
    cityIpEnabled.value = response.data.showCityIpLocation === true
    alertService.success(cityIpEnabled.value
      ? t('settings.privacy.cityIp.toastEnabled')
      : t('settings.privacy.cityIp.toastDisabled'))
  } catch {
    cityIpEnabled.value = !next
  } finally {
    cityIpSaving.value = false
  }
}

const handleSave = async () => {
  if (saving.value || !session.value || !accessToken.value) return
  if (form.showLocation && (form.latitude === null || form.longitude === null)) {
    alertService.warning(t('settings.privacy.locationPanel.toastNeedLocation'))
    return
  }
  saving.value = true
  try {
    if (form.showLocation && form.latitude !== null && form.longitude !== null
      && !form.ipLocation) {
      const resolved = await resolveAdministrativeLocation(
        form.latitude,
        form.longitude
      )
      if (!resolved) {
        alertService.error(t('settings.privacy.locationPanel.errorResolve'))
        return
      }
    }
    const response = await updateCurrentUserPrivacy($api, accessToken.value, {
      showLikes: form.showLikes,
      showFavorites: form.showFavorites,
      showFollowers: form.showFollowers,
      showFollowing: form.showFollowing,
      showLocation: form.showLocation,
      showSocialLinks: form.showSocialLinks,
      latitude: form.latitude,
      longitude: form.longitude,
      ipLocation: form.ipLocation
    })
    if (!isAuthSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || t('settings.privacy.toast.errorSave'))
    }
    setSession({
      ...session.value,
      user: response.data
    })
    fillForm()
    alertService.success(t('settings.privacy.toast.saved'))
  } catch {
    // 全局 $api 已展示服务端错误。
  } finally {
    saving.value = false
  }
}

const toggleLocationPrivacy = () => {
  form.showLocation = !form.showLocation
}

const clearLocation = () => {
  location.value = null
  form.latitude = null
  form.longitude = null
  form.ipLocation = null
  form.showLocation = false
}

const resolveAdministrativeLocation = async (latitude: number, longitude: number) => {
  if (!accessToken.value) return false
  try {
    const administrative = await reverseGeocodeUserLocation(
      $api,
      accessToken.value,
      latitude,
      longitude
    )
    if (!administrative) return false
    form.ipLocation = [
      administrative.country,
      administrative.province,
      administrative.city,
      administrative.district,
      administrative.formattedAddress
    ]
      .map(value => value.replace(/\|/g, ' ').trim())
      .filter(Boolean)
      .join('|')
      .slice(0, 512) || null
    return Boolean(form.ipLocation)
  } catch {
    return false
  }
}

const locateCurrentPosition = () => {
  if (locating.value) return
  if (!import.meta.client || !navigator.geolocation) {
    alertService.error(t('settings.privacy.locationPanel.errorUnsupported'))
    return
  }
  if (!window.isSecureContext) {
    alertService.error(t('settings.privacy.locationPanel.errorInsecure'))
    return
  }

  locating.value = true
  navigator.geolocation.getCurrentPosition(
    (position) => {
      const latitude = position.coords.latitude
      const longitude = position.coords.longitude
      location.value = { latitude, longitude }
      form.latitude = latitude
      form.longitude = longitude
      void resolveAdministrativeLocation(latitude, longitude)
      locating.value = false
      alertService.success(t('settings.privacy.locationPanel.toastLocated'))
    },
    (error) => {
      locating.value = false
      const message = error.code === error.PERMISSION_DENIED
        ? t('settings.privacy.locationPanel.errorDenied')
        : error.code === error.TIMEOUT
          ? t('settings.privacy.locationPanel.errorTimeout')
          : t('settings.privacy.locationPanel.errorUnknown')
      alertService.error(message)
    },
    {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 60000
    }
  )
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="settings-shell">
    <div class="settings-shell-layout">
      <SettingsNav />
      <section class="privacy-card settings-shell-content">
        <header class="privacy-header">
          <p>Privacy</p>
          <h1>{{ t('settings.privacy.title') }}</h1>
          <span>{{ t('settings.privacy.lead') }}</span>
        </header>

        <div class="privacy-options">
          <section
            class="privacy-option"
          >
            <span class="option-icon likes">
              <Heart :size="20" />
            </span>
            <div class="option-copy">
              <h2>{{ t('settings.privacy.likes.title') }}</h2>
              <p>{{ t('settings.privacy.likes.lead') }}</p>
            </div>
            <button
              type="button"
              class="privacy-switch"
              :class="{ active: form.showLikes }"
              role="switch"
              :aria-checked="form.showLikes"
              :aria-label="t('settings.privacy.likes.title')"
              :disabled="saving"
              @click="form.showLikes = !form.showLikes"
            >
              <span />
            </button>
          </section>

          <section
            class="privacy-option"
          >
            <span class="option-icon favorites">
              <Star :size="20" />
            </span>
            <div class="option-copy">
              <h2>{{ t('settings.privacy.favorites.title') }}</h2>
              <p>{{ t('settings.privacy.favorites.lead') }}</p>
            </div>
            <button
              type="button"
              class="privacy-switch"
              :class="{ active: form.showFavorites }"
              role="switch"
              :aria-checked="form.showFavorites"
              :aria-label="t('settings.privacy.favorites.title')"
              :disabled="saving"
              @click="form.showFavorites = !form.showFavorites"
            >
              <span />
            </button>
          </section>

          <section
            class="privacy-option"
          >
            <span class="option-icon following">
              <UserPlus :size="20" />
            </span>
            <div class="option-copy">
              <h2>{{ t('settings.privacy.following.title') }}</h2>
              <p>{{ t('settings.privacy.following.lead') }}</p>
            </div>
            <button
              type="button"
              class="privacy-switch"
              :class="{ active: form.showFollowing }"
              role="switch"
              :aria-checked="form.showFollowing"
              :aria-label="t('settings.privacy.following.title')"
              :disabled="saving"
              @click="form.showFollowing = !form.showFollowing"
            >
              <span />
            </button>
          </section>

          <section
            class="privacy-option"
          >
            <span class="option-icon followers">
              <Users :size="20" />
            </span>
            <div class="option-copy">
              <h2>{{ t('settings.privacy.followers.title') }}</h2>
              <p>{{ t('settings.privacy.followers.lead') }}</p>
            </div>
            <button
              type="button"
              class="privacy-switch"
              :class="{ active: form.showFollowers }"
              role="switch"
              :aria-checked="form.showFollowers"
              :aria-label="t('settings.privacy.followers.title')"
              :disabled="saving"
              @click="form.showFollowers = !form.showFollowers"
            >
              <span />
            </button>
          </section>

          <section
            class="privacy-option"
          >
            <span class="option-icon location">
              <MapPin :size="20" />
            </span>
            <div class="option-copy">
              <h2>{{ t('settings.privacy.location.title') }}</h2>
              <p>{{ t('settings.privacy.location.lead') }}</p>
            </div>
            <button
              type="button"
              class="privacy-switch"
              :class="{ active: form.showLocation }"
              role="switch"
              :aria-checked="form.showLocation"
              :aria-label="t('settings.privacy.location.title')"
              :disabled="saving"
              @click="toggleLocationPrivacy"
            >
              <span />
            </button>
          </section>

          <section
            class="privacy-option"
          >
            <span class="option-icon social">
              <Share2 :size="20" />
            </span>
            <div class="option-copy">
              <h2>{{ t('settings.privacy.social.title') }}</h2>
              <p>{{ t('settings.privacy.social.lead') }}</p>
            </div>
            <button
              type="button"
              class="privacy-switch"
              :class="{ active: form.showSocialLinks }"
              role="switch"
              :aria-checked="form.showSocialLinks"
              :aria-label="t('settings.privacy.social.title')"
              :disabled="saving"
              @click="form.showSocialLinks = !form.showSocialLinks"
            >
              <span />
            </button>
          </section>

          <section
            v-if="verificationEnabled"
            class="privacy-option"
          >
            <span class="option-icon location">
              <MapPin :size="20" />
            </span>
            <div class="option-copy">
              <h2>{{ t('settings.privacy.cityIp.title') }}</h2>
              <p>{{ t('settings.privacy.cityIp.lead') }}</p>
              <small class="option-note">{{ cityIpHint }}</small>
            </div>
            <button
              type="button"
              class="privacy-switch"
              :class="{ active: cityIpEnabled }"
              role="switch"
              :aria-checked="cityIpEnabled"
              :aria-label="t('settings.privacy.cityIp.title')"
              :disabled="cityIpSaving"
              @click="toggleCityIp"
            >
              <span />
            </button>
          </section>
        </div>

        <section class="location-panel">
          <div class="location-panel-heading">
            <div>
              <span class="location-panel-label">
                <LocateFixed :size="16" />
                {{ t('settings.privacy.locationPanel.label') }}
              </span>
              <strong>{{ locationSummary }}</strong>
              <p>{{ t('settings.privacy.locationPanel.hint') }}</p>
            </div>
            <div class="location-panel-actions">
              <button
                type="button"
                class="location-edit-btn"
                :disabled="saving || locating"
                @click="locateCurrentPosition"
              >
                <LocateFixed :size="15" />
                {{ locating
                  ? t('settings.privacy.locationPanel.locating')
                  : location
                    ? t('settings.privacy.locationPanel.relocate')
                    : t('settings.privacy.locationPanel.locate') }}
              </button>
              <button
                v-if="location"
                type="button"
                class="location-clear-btn"
                :disabled="saving"
                @click="clearLocation"
              >
                <Trash2 :size="15" />
                {{ t('settings.privacy.locationPanel.clear') }}
              </button>
            </div>
          </div>
        </section>

        <footer class="privacy-actions">
          <button
            type="button"
            class="save-btn"
            :disabled="saving"
            @click="handleSave"
          >
            <Save :size="17" />
            {{ saving ? t('common.saving') : t('settings.privacy.save') }}
          </button>
        </footer>
      </section>
    </div>
  </main>
</template>

<style scoped>
.privacy-card {
  min-width: 0;
}

.privacy-header {
  padding-bottom: 1.25rem;
  border-bottom: 1px solid var(--nn-line);
}

.privacy-header p {
  margin: 0 0 0.35rem;
  color: var(--nn-sky);
  font-size: 12px;
  font-weight: 650;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.privacy-header h1 {
  margin: 0;
  color: var(--nn-text);
  font-size: clamp(1.75rem, 3vw, 2rem);
  font-weight: 650;
  line-height: 1.2;
}

.privacy-header span {
  display: block;
  margin-top: 0.35rem;
  color: var(--nn-text-muted);
  font-size: 0.94rem;
  line-height: 1.65;
}

.privacy-options {
  display: grid;
  gap: 0.75rem;
  margin-top: 1.25rem;
}

.privacy-option {
  display: grid;
  grid-template-columns: 42px minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.9rem;
  padding: 1rem 1.15rem;
  background: var(--nn-card);
  border: 1px solid var(--nn-line);
  border-radius: var(--nn-radius-md);
}

.option-icon {
  display: grid;
  width: 42px;
  height: 42px;
  color: var(--nn-pink);
  background: rgb(245 169 184 / 12%);
  border: 1px solid var(--nn-line-pink);
  border-radius: 11px;
  place-items: center;
}

.option-icon.following,
.option-icon.followers,
.option-icon.location {
  color: var(--nn-sky);
  background: rgb(91 206 250 / 12%);
  border-color: var(--nn-line-sky);
}

.option-icon.social {
  color: #93c5fd;
  background: rgb(59 130 246 / 12%);
  border-color: rgb(59 130 246 / 22%);
}

.option-copy h2 {
  margin: 0;
  color: var(--nn-text);
  font-size: 1rem;
  font-weight: 600;
}

.option-copy p {
  margin: 0.35rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
  line-height: 1.6;
}

.option-note {
  display: block;
  margin-top: 0.3rem;
  color: var(--nn-sky);
  font-size: 0.72rem;
  line-height: 1.5;
}

.privacy-switch {
  display: flex;
  width: 46px;
  height: 26px;
  align-items: center;
  padding: 3px;
  cursor: pointer;
  background: var(--nn-surface-hover);
  border: 0;
  border-radius: 999px;
  transition: background-color 0.16s ease;
}

.privacy-switch:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

.privacy-switch span {
  display: block;
  width: 20px;
  height: 20px;
  background: var(--nn-white);
  border-radius: 50%;
  box-shadow: 0 1px 4px rgb(0 0 0 / 28%);
  transition: transform 0.16s ease;
}

.privacy-switch.active {
  background: var(--nn-brand);
}

.privacy-switch.active span {
  transform: translateX(20px);
}

.privacy-switch:disabled {
  cursor: wait;
  opacity: 0.6;
}

.location-panel {
  display: grid;
  gap: 1rem;
  padding: 1.15rem;
  margin-top: 0.75rem;
  background: var(--nn-card);
  border: 1px solid var(--nn-line);
  border-radius: var(--nn-radius-md);
}

.location-panel-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.location-panel-heading > div:first-child {
  display: grid;
  min-width: 0;
  gap: 0.3rem;
}

.location-panel-label {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  color: var(--nn-sky);
  font-size: 0.75rem;
  font-weight: 650;
}

.location-panel-heading strong {
  overflow: hidden;
  color: var(--nn-text);
  font-size: 0.9rem;
  text-overflow: ellipsis;
}

.location-panel-heading p {
  margin: 0;
  color: var(--nn-text-muted);
  font-size: 0.76rem;
  line-height: 1.55;
}

.location-panel-actions {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.5rem;
}

.location-edit-btn,
.location-clear-btn {
  display: inline-flex;
  min-height: 36px;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 0 0.75rem;
  font: inherit;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  border-radius: 9px;
}

.location-edit-btn,
.location-clear-btn {
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease;
}

.location-edit-btn {
  color: var(--nn-sky);
  background: transparent;
  border: 1px solid var(--nn-line-sky);
}

.location-edit-btn:hover:not(:disabled) {
  background: rgb(91 206 250 / 12%);
}

.location-clear-btn {
  color: #fecaca;
  background: rgb(248 113 113 / 12%);
  border: 1px solid rgb(248 113 113 / 42%);
}

.location-edit-btn:focus-visible,
.location-clear-btn:focus-visible,
.save-btn:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

.location-edit-btn:disabled,
.location-clear-btn:disabled {
  cursor: wait;
  opacity: 0.55;
}

.privacy-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 1rem;
  padding-top: 1.2rem;
  margin-top: 1.2rem;
  border-top: 1px solid var(--nn-line);
}

.privacy-actions p {
  margin: 0;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
}

.save-btn {
  display: inline-flex;
  min-width: 150px;
  height: 42px;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 0 1rem;
  color: var(--nn-ink);
  font: inherit;
  font-size: 0.86rem;
  font-weight: 650;
  cursor: pointer;
  background: var(--nn-brand);
  border: 0;
  border-radius: 10px;
}

.save-btn:disabled {
  cursor: wait;
  opacity: 0.55;
}

@media (max-width: 900px) {
  .privacy-option {
    grid-template-columns: 38px minmax(0, 1fr) auto;
    gap: 0.65rem;
    padding: 0.9rem;
  }

  .location-panel-heading {
    flex-direction: column;
  }

  .location-panel-actions {
    width: 100%;
    justify-content: flex-start;
  }

  .option-icon {
    width: 38px;
    height: 38px;
  }

  .privacy-actions {
    align-items: stretch;
    flex-direction: column;
  }

  .save-btn {
    width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .privacy-switch,
  .privacy-switch span,
  .location-edit-btn,
  .location-clear-btn {
    transition: none;
  }
}
</style>
