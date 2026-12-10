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
  title: '账户-隐私设置',
  middleware: 'require-auth'
})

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
  if (!location.value) return '尚未设置地图位置'
  return form.ipLocation || '已获取当前位置'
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
  if (!verificationEnabled.value) return '同好认证当前未开启，此项不会生效。'
  if (!cityIpReady.value) return '正在读取当前认证状态…'
  if (verificationStatus.value === 'APPROVED') return '你已通过同好认证，开关修改后立即生效。'
  return `认证通过后生效；当前状态：${verificationStatusLabel.value || '尚未申请'}。`
})

const toggleCityIp = async () => {
  if (!verificationEnabled.value || cityIpSaving.value) return
  if (!accessToken.value) {
    alertService.error('登录状态已失效，请重新登录')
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
      throw new Error(response.message || response.msg || '属地展示设置保存失败')
    }
    cityIpEnabled.value = response.data.showCityIpLocation === true
    alertService.success(cityIpEnabled.value ? '已开启市级属地展示' : '已关闭市级属地展示')
  } catch {
    cityIpEnabled.value = !next
  } finally {
    cityIpSaving.value = false
  }
}

const handleSave = async () => {
  if (saving.value || !session.value || !accessToken.value) return
  if (form.showLocation && (form.latitude === null || form.longitude === null)) {
    alertService.warning('请先获取当前位置')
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
        alertService.error('无法查询当前位置，请检查地图配置后重试')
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
      throw new Error(response.message || response.msg || '隐私设置保存失败')
    }
    setSession({
      ...session.value,
      user: response.data
    })
    fillForm()
    alertService.success('隐私设置已保存')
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
    alertService.error('当前浏览器不支持获取位置')
    return
  }
  if (!window.isSecureContext) {
    alertService.error('获取位置需要 HTTPS 安全连接')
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
      alertService.success('当前位置已获取，保存后生效')
    },
    (error) => {
      locating.value = false
      const message = error.code === error.PERMISSION_DENIED
        ? '定位权限被拒绝，请在浏览器设置中允许定位'
        : error.code === error.TIMEOUT
          ? '定位超时，请稍后重试'
          : '无法获取当前位置，请稍后重试'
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
          <h1>隐私设置</h1>
          <span>分别决定其他用户能否查看你的关系列表、公开内容和地图位置</span>
        </header>

        <div class="privacy-options">
          <section
            class="privacy-option"
          >
            <span class="option-icon likes">
              <Heart :size="20" />
            </span>
            <div class="option-copy">
              <h2>允许查看我的喜欢</h2>
              <p>开启后，其他用户可以查看你公开喜欢的动态；关闭后仅你自己可见。</p>
            </div>
            <button
              type="button"
              class="privacy-switch"
              :class="{ active: form.showLikes }"
              role="switch"
              :aria-checked="form.showLikes"
              aria-label="允许查看我的喜欢"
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
              <h2>允许查看我的收藏</h2>
              <p>开启后，其他用户可以查看你公开收藏的动态；关闭后仅你自己可见。</p>
            </div>
            <button
              type="button"
              class="privacy-switch"
              :class="{ active: form.showFavorites }"
              role="switch"
              :aria-checked="form.showFavorites"
              aria-label="允许查看我的收藏"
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
              <h2>允许查看我的关注列表</h2>
              <p>关闭后，其他用户无法查看你关注了哪些用户，仅你自己可见。</p>
            </div>
            <button
              type="button"
              class="privacy-switch"
              :class="{ active: form.showFollowing }"
              role="switch"
              :aria-checked="form.showFollowing"
              aria-label="允许查看我的关注列表"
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
              <h2>允许查看我的粉丝列表</h2>
              <p>关闭后，其他用户无法查看关注你的用户列表，仅你自己可见。</p>
            </div>
            <button
              type="button"
              class="privacy-switch"
              :class="{ active: form.showFollowers }"
              role="switch"
              :aria-checked="form.showFollowers"
              aria-label="允许查看我的粉丝列表"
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
              <h2>在聚集地地图显示我的位置</h2>
              <p>开启后，后续接入的聚集地地图可以根据你保存的经纬度显示位置；关闭后坐标保留但不会对外展示。</p>
            </div>
            <button
              type="button"
              class="privacy-switch"
              :class="{ active: form.showLocation }"
              role="switch"
              :aria-checked="form.showLocation"
              aria-label="在聚集地地图显示我的位置"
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
              <h2>公开我的 GitHub 与 X 主页</h2>
              <p>开启后，其他用户可以在你的空间看到已绑定的 GitHub/X 主页链接；关闭后不会公开展示第三方主页。</p>
            </div>
            <button
              type="button"
              class="privacy-switch"
              :class="{ active: form.showSocialLinks }"
              role="switch"
              :aria-checked="form.showSocialLinks"
              aria-label="公开我的 GitHub 与 X 主页"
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
              <h2>市级 IP 属地展示</h2>
              <p>即使完成同好认证，未开启此项时其他用户仍只能看到省级属地；开启后属地展示精确到城市。</p>
              <small class="option-note">{{ cityIpHint }}</small>
            </div>
            <button
              type="button"
              class="privacy-switch"
              :class="{ active: cityIpEnabled }"
              role="switch"
              :aria-checked="cityIpEnabled"
              aria-label="市级 IP 属地展示"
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
                地图位置
              </span>
              <strong>{{ locationSummary }}</strong>
              <p>需要获取定位权限,公开您的定位我们会在此定位上加模糊定位</p>
            </div>
            <div class="location-panel-actions">
              <button
                type="button"
                class="location-edit-btn"
                :disabled="saving || locating"
                @click="locateCurrentPosition"
              >
                <LocateFixed :size="15" />
                {{ locating ? '定位中…' : location ? '重新获取位置' : '获取当前位置' }}
              </button>
              <button
                v-if="location"
                type="button"
                class="location-clear-btn"
                :disabled="saving"
                @click="clearLocation"
              >
                <Trash2 :size="15" />
                清除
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
            {{ saving ? '保存中…' : '保存隐私设置' }}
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
