<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { ChevronRight, MapPin, Search, Users } from 'lucide-vue-next'
import {
  fetchDiscoverUsers,
  fetchDiscoverUsersByRegion,
  fetchRecommendedUsers,
  publicProfilePath,
  type DiscoverUser,
  type RecommendedUser
} from '@/api/users'
import { useSystemConfig } from '@/api/system'
import type { RegionSelection } from '@/components/RegionPickerDialog.vue'
import {
  useOnlinePresenceState,
  type OnlinePresenceUser
} from '@/composables/realtime/useOnlinePresence'

definePageMeta({
  titleKey: 'discover.pageTitle'
})

const { t } = useI18n()
const { formatNumber } = useLocaleIntl()

type DiscoverMode = 'nearby' | 'search'

const router = useRouter()
const route = useRoute()
const { $api } = useNuxtApp()
const { session, isLoggedIn, accessToken } = useAuthSession()
const { data: systemConfig } = useSystemConfig()

const queryText = (value: unknown) => {
  const current = Array.isArray(value) ? value[0] : value
  return typeof current === 'string' ? current : ''
}

const initialQuery = queryText(route.query.q)
const initialProvince = queryText(route.query.province)
const initialCity = queryText(route.query.city)
const initialDistrict = queryText(route.query.district)
const initialAdcode = queryText(route.query.adcode)
const initialMode = queryText(route.query.mode)
const initialNearbyValue = queryText(route.query.nearby)
const initialHasSearchCriteria = Boolean(initialQuery || initialProvince
  || initialCity || initialDistrict || initialAdcode)
const initialNearbySearch = initialNearbyValue === '1'
  || (initialMode === 'search'
    && initialNearbyValue !== '0'
    && !initialHasSearchCriteria)
const mode = ref<DiscoverMode>(
  initialMode === 'search'
  || initialNearbySearch
  || initialHasSearchCriteria
    ? 'search'
    : 'nearby'
)
const query = ref(initialQuery)
const province = ref(initialProvince)
const city = ref(initialCity)
const district = ref(initialDistrict)
const regionAdcode = ref(initialAdcode)
const searchNearby = ref(initialNearbySearch)
const regionPickerOpen = ref(false)
const searchUsers = ref<DiscoverUser[]>([])
const recommendedUsers = ref<RecommendedUser[]>([])
const skeletonCards = [0, 1, 2, 3, 4, 5]
const loading = ref(false)
const recommendedLoading = ref(false)
const recommendedLoaded = ref(false)
const searched = ref(false)
const errorMessage = ref('')
const errorKey = ref('')
/** 后端错误原文优先；没有原文时按 i18n 键渲染，切换语言会立即跟随。 */
const error = computed(() => (
  errorMessage.value || (errorKey.value ? t(errorKey.value) : '')
))
const clearError = () => {
  errorMessage.value = ''
  errorKey.value = ''
}
let requestController: AbortController | undefined
let recommendedController: AbortController | undefined
const {
  onlineUsers,
  connected: onlinePresenceConnected
} = useOnlinePresenceState()

const defaultAvatar = computed(() => systemConfig.value?.defaultAvatarUrl || '/yuban.png')
const hiddenBanners = ref<Record<string, true>>({})
const toDiscoverUser = (user: OnlinePresenceUser): DiscoverUser => ({
  account: user.account,
  userName: user.userName,
  avatarUrl: user.avatarUrl,
  bannerUrl: user.bannerUrl,
  bio: user.bio,
  ipLocation: null,
  distanceLabel: null
})
const ownAccount = computed(() => session.value?.user.account?.toLowerCase() || '')
const visibleOnlineUsers = computed(() => (
  onlineUsers.value.filter(user => user.account.toLowerCase() !== ownAccount.value)
))
const onlineAccounts = computed(() => (
  new Set(visibleOnlineUsers.value.map(user => user.account.toLowerCase()))
))
const isOnline = (account: string) => onlineAccounts.value.has(account.toLowerCase())
const recommendedDiscoverUsers = computed<DiscoverUser[]>(() => (
  recommendedUsers.value.filter(user => (
    user.account.toLowerCase() !== ownAccount.value
    && !onlineAccounts.value.has(user.account.toLowerCase())
  ))
))
const nearbyRecommendations = computed<DiscoverUser[]>(() => [
  ...visibleOnlineUsers.value.map(toDiscoverUser),
  ...recommendedDiscoverUsers.value
])
const users = computed<DiscoverUser[]>(() => (
  mode.value === 'nearby'
    ? nearbyRecommendations.value
    : searchUsers.value
))
const displayLoading = computed(() => (
  mode.value === 'nearby'
    ? !users.value.length
    && (recommendedLoading.value || (!recommendedLoaded.value && !onlinePresenceConnected.value))
    : loading.value
))
const displaySearched = computed(() => (
  mode.value === 'nearby'
    ? onlinePresenceConnected.value || recommendedLoaded.value
    : searched.value
))
const displayedUserCount = computed(() => (
  users.value.length
))

const avatarFor = (user: DiscoverUser) => user.avatarUrl || defaultAvatar.value
const selectedRegionLabel = computed(() => (
  [province.value, city.value, district.value].filter(Boolean).join(' / ')
  || t('discover.search.regionPlaceholder')
))

const bannerFor = (user: DiscoverUser) => {
  const url = user.bannerUrl?.trim()
  if (!url || hiddenBanners.value[user.account]) return ''
  return url
}

const hideBanner = (account: string) => {
  hiddenBanners.value = { ...hiddenBanners.value, [account]: true }
}

const redirectToLogin = () => {
  void router.replace({
    path: '/taffy',
    query: { login: '1', return_to: route.fullPath }
  })
}

const syncFromRoute = () => {
  const nextQuery = queryText(route.query.q)
  const nextProvince = queryText(route.query.province)
  const nextCity = queryText(route.query.city)
  const nextDistrict = queryText(route.query.district)
  const nextAdcode = queryText(route.query.adcode)
  const nextMode = queryText(route.query.mode)
  const nextNearbyValue = queryText(route.query.nearby)
  const hasSearchCriteria = Boolean(nextQuery || nextProvince
    || nextCity || nextDistrict || nextAdcode)
  const nextNearbySearch = nextNearbyValue === '1'
    || (nextMode === 'search'
      && nextNearbyValue !== '0'
      && !hasSearchCriteria)
  mode.value = nextMode === 'search'
    || nextNearbySearch
    || hasSearchCriteria
    ? 'search'
    : 'nearby'
  query.value = nextQuery
  province.value = nextProvince
  city.value = nextCity
  district.value = nextDistrict
  regionAdcode.value = nextAdcode
  searchNearby.value = nextNearbySearch
}

const updateRouteQuery = async () => {
  const nextQuery: Record<string, string> = { mode: mode.value }
  if (mode.value === 'search') {
    if (query.value.trim()) nextQuery.q = query.value.trim()
    if (province.value.trim()) nextQuery.province = province.value.trim()
    if (city.value.trim()) nextQuery.city = city.value.trim()
    if (district.value.trim()) nextQuery.district = district.value.trim()
    if (regionAdcode.value.trim()) nextQuery.adcode = regionAdcode.value.trim()
    nextQuery.nearby = searchNearby.value ? '1' : '0'
  }
  const next = { ...route.query, ...nextQuery }
  if (mode.value === 'nearby') {
    delete next.q
    delete next.province
    delete next.city
    delete next.district
    delete next.adcode
    delete next.nearby
  }
  if (JSON.stringify(next) === JSON.stringify(route.query)) {
    void loadUsers()
    return
  }
  await router.push({ query: next })
}

const loadRecommendedUsers = async () => {
  if (!accessToken.value || recommendedLoading.value) return
  recommendedController?.abort()
  const controller = new AbortController()
  recommendedController = controller
  recommendedLoading.value = true
  try {
    recommendedUsers.value = await fetchRecommendedUsers(
      $api,
      accessToken.value,
      30,
      controller.signal
    )
  } catch {
    if (controller.signal.aborted) return
  } finally {
    if (recommendedController === controller) {
      recommendedLoading.value = false
      recommendedLoaded.value = true
    }
  }
}

const loadUsers = async () => {
  if (mode.value !== 'search' || !accessToken.value || loading.value) return
  const keyword = query.value.trim()
  const hasRegion = Boolean(
    province.value.trim()
    || city.value.trim()
    || district.value.trim()
    || regionAdcode.value.trim()
  )
  if (!keyword && !hasRegion && !searchNearby.value) {
    searchUsers.value = []
    searched.value = false
    clearError()
    return
  }

  requestController?.abort()
  const controller = new AbortController()
  requestController = controller
  loading.value = true
  clearError()
  try {
    if (searchNearby.value) {
      searchUsers.value = await fetchDiscoverUsers($api, accessToken.value, {
        q: keyword,
        nearby: true,
        limit: 30
      }, controller.signal)
    } else if (hasRegion) {
      searchUsers.value = await fetchDiscoverUsersByRegion($api, accessToken.value, {
        q: query.value.trim() || undefined,
        province: province.value.trim() || undefined,
        city: city.value.trim() || undefined,
        district: district.value.trim() || undefined,
        adcode: regionAdcode.value.trim() || undefined,
        limit: 30
      }, controller.signal)
    } else {
      searchUsers.value = await fetchDiscoverUsers($api, accessToken.value, {
        q: keyword,
        nearby: false,
        limit: 30
      }, controller.signal)
    }
    searched.value = true
    hiddenBanners.value = {}
  } catch (cause) {
    if (controller.signal.aborted) return
    searchUsers.value = []
    searched.value = true
    const payload = typeof cause === 'object' && cause !== null && 'data' in cause
      ? cause.data as { message?: string, msg?: string } | null
      : null
    // 后端返回的提示是业务数据，原样展示；没有原文时用本地 i18n 文案兜底。
    const backendMessage = payload?.message || payload?.msg || ''
    if (backendMessage) {
      errorMessage.value = backendMessage
    } else {
      errorKey.value = searchNearby.value
        ? 'discover.errors.nearbyFailed'
        : 'discover.errors.searchFailed'
    }
  } finally {
    if (requestController === controller) loading.value = false
  }
}

const applyRegion = (selection: RegionSelection | null) => {
  province.value = selection?.province ?? ''
  city.value = selection?.city ?? ''
  district.value = selection?.district ?? ''
  regionAdcode.value = selection?.adcode ?? ''
  void updateRouteQuery()
}

const switchMode = (nextMode: DiscoverMode) => {
  if (mode.value === nextMode) return
  requestController?.abort()
  loading.value = false
  mode.value = nextMode
  searched.value = false
  clearError()
  searchUsers.value = []
  if (nextMode === 'search'
    && !query.value.trim()
    && !province.value.trim()
    && !city.value.trim()
    && !district.value.trim()
    && !regionAdcode.value.trim()) {
    searchNearby.value = true
  }
  if (nextMode === 'nearby' && !recommendedLoaded.value) {
    void loadRecommendedUsers()
  }
  void updateRouteQuery()
}

const submitSearch = () => {
  if (!query.value.trim()
    && !province.value.trim()
    && !city.value.trim()
    && !district.value.trim()
    && !regionAdcode.value.trim()
    && !searchNearby.value) {
    clearError()
    errorKey.value = 'discover.errors.criteriaRequired'
    return
  }
  void updateRouteQuery()
}

const toggleNearbySearch = () => {
  searchNearby.value = !searchNearby.value
  if (searchNearby.value) {
    province.value = ''
    city.value = ''
    district.value = ''
    regionAdcode.value = ''
  }
  void updateRouteQuery()
}

onMounted(() => {
  if (!isLoggedIn.value) {
    redirectToLogin()
    return
  }
  void updateRouteQuery()
  void loadRecommendedUsers()
})

watch(
  () => [
    route.query.mode,
    route.query.q,
    route.query.province,
    route.query.city,
    route.query.district,
    route.query.adcode,
    route.query.nearby
  ],
  () => {
    syncFromRoute()
    if (isLoggedIn.value) void loadUsers()
  }
)

watch(isLoggedIn, (loggedIn) => {
  if (!loggedIn) {
    redirectToLogin()
    return
  }
  void loadUsers()
  void loadRecommendedUsers()
})

onBeforeUnmount(() => {
  requestController?.abort()
  recommendedController?.abort()
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="discover-page">
    <section class="discover-shell">
      <header class="discover-header">
        <h1>{{ t('discover.header.title') }}</h1>
        <p>{{ t('discover.header.description') }}</p>
      </header>

      <div class="discover-toolbar">
        <div
          class="discover-tabs"
          role="tablist"
          :aria-label="t('discover.tabs.ariaLabel')"
        >
          <button
            type="button"
            role="tab"
            :aria-selected="mode === 'nearby'"
            :class="{ active: mode === 'nearby' }"
            @click="switchMode('nearby')"
          >
            <Users :size="16" />
            {{ t('discover.tabs.recommended') }}
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="mode === 'search'"
            :class="{ active: mode === 'search' }"
            @click="switchMode('search')"
          >
            <Search :size="16" />
            {{ t('discover.tabs.search') }}
          </button>
        </div>
        <span
          v-if="displaySearched && !displayLoading"
          class="discover-count"
        >
          {{ mode === 'nearby'
            ? t('discover.count.recommended', { count: formatNumber(displayedUserCount) })
            : t('discover.count.users', { count: formatNumber(displayedUserCount) }) }}
        </span>
      </div>

      <Transition name="discover-panel">
        <form
          v-if="mode === 'search'"
          class="discover-search"
          @submit.prevent="submitSearch"
        >
          <div class="discover-query">
            <Search :size="18" />
            <input
              v-model="query"
              type="search"
              maxlength="64"
              :placeholder="t('discover.search.placeholder')"
              :aria-label="t('discover.search.inputAria')"
              autocomplete="off"
            >
            <button
              type="submit"
              class="discover-submit"
              :disabled="loading"
            >
              {{ loading ? t('discover.search.submitting') : t('discover.search.submit') }}
            </button>
          </div>
          <button
            type="button"
            class="discover-region-trigger"
            :class="{ active: !searchNearby }"
            :disabled="searchNearby"
            @click="regionPickerOpen = true"
          >
            <MapPin :size="16" />
            <span>{{ selectedRegionLabel }}</span>
            <ChevronRight :size="16" />
          </button>
          <button
            type="button"
            class="discover-nearby-trigger"
            :class="{ active: searchNearby }"
            :aria-pressed="searchNearby"
            @click="toggleNearbySearch"
          >
            <MapPin :size="16" />
            {{ t('discover.search.nearby') }}
          </button>
        </form>
      </Transition>

      <div
        v-if="error"
        class="discover-notice"
        role="alert"
      >
        <span>{{ error }}</span>
        <NuxtLink
          v-if="mode === 'search' && searchNearby"
          to="/settings/privacy"
        >
          {{ t('discover.notice.privacySettings') }}
        </NuxtLink>
      </div>

      <div
        v-if="displayLoading && !users.length"
        class="discover-grid"
        role="status"
        aria-busy="true"
      >
        <span class="discover-sr-only">
          {{ mode === 'nearby'
            ? t('discover.loading.connectingOnline')
            : t('discover.loading.searching') }}
        </span>
        <article
          v-for="(item, index) in skeletonCards"
          :key="item"
          class="discover-user-card discover-skeleton-card"
          :style="{ '--discover-i': index }"
          aria-hidden="true"
        >
          <span class="nn-skeleton discover-skeleton-cover" />
          <span class="discover-card-body">
            <span class="discover-card-id">
              <span class="discover-avatar-slot">
                <span class="nn-skeleton discover-skeleton-avatar" />
              </span>
              <span class="discover-user-copy">
                <span class="nn-skeleton discover-skeleton-name" />
                <span class="nn-skeleton discover-skeleton-account" />
              </span>
            </span>
            <span class="nn-skeleton discover-skeleton-bio" />
            <span class="discover-user-meta">
              <span class="nn-skeleton discover-skeleton-chip" />
            </span>
          </span>
        </article>
      </div>

      <div
        v-else-if="users.length"
        class="discover-grid"
        :class="{ 'is-refreshing': displayLoading }"
        :aria-busy="displayLoading"
      >
        <NuxtLink
          v-for="(user, index) in users"
          :key="user.account"
          :to="publicProfilePath(user.account)"
          class="discover-user-card"
          :class="{ 'has-banner': Boolean(bannerFor(user)) }"
          :style="{ '--discover-i': Math.min(index, 8) }"
        >
          <span class="discover-card-cover">
            <img
              v-if="bannerFor(user)"
              :src="bannerFor(user)"
              alt=""
              class="discover-card-banner"
              @error="hideBanner(user.account)"
            >
            <span
              class="discover-card-shade"
              aria-hidden="true"
            />
          </span>
          <span class="discover-card-body">
            <span class="discover-card-id">
              <span class="discover-avatar-slot">
                <img
                  :src="avatarFor(user)"
                  :alt="t('discover.user.avatarAlt', { name: user.userName || user.account })"
                  class="discover-avatar nn-ring"
                >
              </span>
              <span class="discover-user-copy">
                <strong>{{ user.userName || user.account }}</strong>
                <span class="discover-account">@{{ user.account }}</span>
              </span>
            </span>
            <span
              v-if="user.bio"
              class="discover-bio"
            >{{ user.bio }}</span>
            <span
              v-if="isOnline(user.account)
                || user.followerCount
                || user.ipLocation
                || user.distanceLabel"
              class="discover-user-meta"
            >
              <span
                v-if="isOnline(user.account)"
                class="discover-online-chip"
              >{{ t('discover.user.online') }}</span>
              <span v-if="user.followerCount">{{
                t('discover.user.followers', { count: formatNumber(user.followerCount) })
              }}</span>
              <span v-if="user.ipLocation">{{ user.ipLocation }}</span>
              <span v-if="user.distanceLabel">
                {{ t('discover.user.distance', { distance: user.distanceLabel }) }}
              </span>
            </span>
          </span>
        </NuxtLink>
      </div>

      <div
        v-else-if="displaySearched && !error"
        class="discover-empty"
      >
        <strong>
          {{ mode === 'nearby'
            ? t('discover.empty.nearby.title')
            : searchNearby
              ? t('discover.empty.nearbySearch.title')
              : t('discover.empty.noResult.title') }}
        </strong>
        <p>
          {{ mode === 'nearby'
            ? t('discover.empty.nearby.description')
            : searchNearby
              ? t('discover.empty.nearbySearch.description')
              : t('discover.empty.noResult.description') }}
        </p>
      </div>

      <div
        v-else-if="mode === 'search'"
        class="discover-empty"
      >
        <strong>{{ t('discover.empty.idle.title') }}</strong>
        <p>{{ t('discover.empty.idle.description') }}</p>
      </div>
    </section>
    <RegionPickerDialog
      v-model:show="regionPickerOpen"
      :province="province"
      :city="city"
      :district="district"
      @confirm="applyRegion"
    />
  </main>
</template>

<style scoped>
.discover-page {
  min-height: 100vh;
  min-height: 100dvh;
  padding: 1.5rem 1.25rem 2.5rem;
  color: var(--nn-text-soft);
}

.discover-shell {
  width: min(100%, 1080px);
  margin: 0 auto;
}

.discover-header,
.discover-toolbar {
  animation: discover-rise 0.38s ease both;
}

.discover-toolbar {
  animation-delay: 0.05s;
}

.discover-header h1 {
  margin: 0;
  color: var(--nn-text);
  font-size: clamp(1.75rem, 2.6vw, 2rem);
  font-weight: 650;
  line-height: 1.2;
}

.discover-header p {
  margin: 0.45rem 0 0;
  color: var(--nn-text-muted);
  font-size: 15px;
  line-height: 1.65;
}

.discover-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-top: 1.25rem;
}

.discover-count {
  padding: 0.28rem 0.65rem;
  color: var(--nn-text-muted);
  font-size: 13px;
  white-space: nowrap;
  background: var(--nn-fill);
  border-radius: 999px;
}

.discover-tabs {
  display: inline-flex;
  gap: 0.25rem;
  padding: 0.25rem;
  background: var(--nn-well);
  border: 1px solid var(--nn-line);
  border-radius: 12px;
}

.discover-tabs button {
  display: inline-flex;
  min-height: 40px;
  align-items: center;
  gap: 0.4rem;
  padding: 0 0.9rem;
  color: var(--nn-text-muted);
  font: inherit;
  font-size: 0.86rem;
  font-weight: 650;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 10px;
  transition:
    color 0.16s ease,
    background-color 0.16s ease,
    box-shadow 0.16s ease;
}

.discover-tabs button:hover {
  color: var(--nn-text);
}

.discover-tabs button.active {
  color: var(--nn-text);
  background: rgb(91 206 250 / 14%);
  box-shadow: inset 0 0 0 1px var(--nn-line-sky);
}

.discover-tabs button:focus-visible,
.discover-submit:focus-visible,
.discover-region-trigger:focus-visible,
.discover-nearby-trigger:focus-visible,
.discover-user-card:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

.discover-search {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(190px, 0.6fr) auto;
  gap: 0.65rem;
  margin-top: 0.85rem;
}

.discover-query {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.65rem;
  padding: 0.3rem 0.35rem 0.3rem 0.85rem;
  color: var(--nn-text-muted);
  background: var(--nn-field);
  border: 1px solid var(--nn-line);
  border-radius: 12px;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease;
}

.discover-query:focus-within {
  border-color: var(--nn-sky);
  box-shadow: 0 0 0 3px rgb(91 206 250 / 24%);
}

.discover-query input {
  min-width: 0;
  height: 44px;
  color: var(--nn-text);
  font: inherit;
  font-size: 15px;
  background: transparent;
  border: 0;
  outline: none;
}

.discover-submit {
  min-width: 76px;
  height: 40px;
  color: var(--nn-ink);
  font: inherit;
  font-size: 0.86rem;
  font-weight: 650;
  cursor: pointer;
  background: var(--nn-brand);
  border: 0;
  border-radius: 10px;
}

.discover-submit:disabled {
  cursor: wait;
  opacity: 0.55;
}

.discover-region-trigger {
  display: flex;
  min-width: 0;
  min-height: 50px;
  align-items: center;
  gap: 0.45rem;
  padding: 0 0.85rem;
  color: var(--nn-sky);
  font: inherit;
  font-size: 0.86rem;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: 12px;
  transition:
    border-color 0.16s ease,
    background-color 0.16s ease;
}

.discover-region-trigger span {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.discover-region-trigger:hover {
  background: var(--nn-surface-hover);
  border-color: var(--nn-line-sky);
}

.discover-region-trigger:disabled {
  color: var(--nn-text-muted);
  cursor: not-allowed;
  opacity: 0.5;
}

.discover-nearby-trigger {
  display: inline-flex;
  min-height: 50px;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0 0.9rem;
  color: var(--nn-text-muted);
  font: inherit;
  font-size: 0.86rem;
  font-weight: 650;
  white-space: nowrap;
  cursor: pointer;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: 12px;
  transition:
    color 0.16s ease,
    border-color 0.16s ease,
    background-color 0.16s ease;
}

.discover-nearby-trigger:hover,
.discover-nearby-trigger.active {
  color: var(--nn-sky);
  background: rgb(91 206 250 / 12%);
  border-color: var(--nn-line-sky);
}

.discover-notice {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.8rem 0.95rem;
  margin-top: 0.85rem;
  color: #fecaca;
  font-size: 13px;
  line-height: 1.55;
  background: rgb(248 113 113 / 12%);
  border: 1px solid rgb(248 113 113 / 42%);
  border-radius: 10px;
}

.discover-notice a {
  flex: 0 0 auto;
  color: #fecaca;
  font-weight: 650;
  text-decoration: none;
}

.discover-empty {
  display: grid;
  gap: 0.35rem;
  justify-items: center;
  margin-top: 1.25rem;
  padding: 2.25rem 1.25rem;
  color: var(--nn-text-muted);
  text-align: center;
  background: var(--nn-well);
  border: 1px dashed var(--nn-line);
  border-radius: var(--nn-radius-md);
  animation: discover-rise 0.32s ease both;
}

.discover-empty strong {
  color: var(--nn-text);
  font-size: 16px;
  font-weight: 650;
}

.discover-empty p {
  margin: 0;
  font-size: 14px;
  line-height: 1.65;
}

.discover-skeleton-card,
.discover-skeleton-card:hover {
  border-color: var(--nn-line);
  pointer-events: none;
}

.discover-skeleton-cover {
  height: 84px;
  border-radius: 0;
}

.discover-skeleton-avatar {
  position: absolute;
  top: -22px;
  left: 0;
  width: 48px;
  height: 48px;
  border-radius: 50%;
}

.discover-skeleton-name,
.discover-skeleton-account,
.discover-skeleton-bio,
.discover-skeleton-chip {
  border-radius: 999px;
}

.discover-skeleton-name {
  width: 46%;
  height: 14px;
}

.discover-skeleton-account {
  width: 32%;
  height: 12px;
}

.discover-skeleton-bio {
  width: 86%;
  height: 13px;
}

.discover-skeleton-chip {
  width: 72px;
  height: 18px;
}

.discover-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.discover-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.85rem;
  align-items: stretch;
  margin-top: 1rem;
}

.discover-grid.is-refreshing {
  opacity: 0.72;
  pointer-events: none;
}

.discover-user-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  color: inherit;
  text-decoration: none;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: var(--nn-radius-md);
  animation: discover-card-in 0.42s ease both;
  animation-delay: calc(var(--discover-i, 0) * 42ms);
  transition:
    border-color 0.18s ease,
    transform 0.18s ease,
    box-shadow 0.18s ease;
}

.discover-user-card:hover {
  border-color: var(--nn-line-sky);
  box-shadow: var(--nn-shadow);
  transform: translateY(-3px);
}

.discover-card-cover {
  position: relative;
  height: 84px;
  overflow: hidden;
  background:
    radial-gradient(circle at 18% 18%, rgb(91 206 250 / 34%), transparent 42%),
    radial-gradient(circle at 86% 10%, rgb(245 169 184 / 28%), transparent 36%),
    var(--nn-well);
}

.discover-card-banner,
.discover-card-shade {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.discover-card-banner {
  object-fit: cover;
  object-position: center;
  transition: transform 0.35s ease;
}

.discover-user-card:hover .discover-card-banner {
  transform: scale(1.05);
}

.has-banner .discover-card-shade {
  background: linear-gradient(180deg, transparent 42%, rgb(2 6 23 / 36%) 100%);
}

.discover-card-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.4rem;
  align-content: start;
  padding: 0 0.8rem 0.75rem;
}

.discover-card-id {
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr);
  gap: 0.6rem;
  align-items: end;
}

.discover-avatar-slot {
  position: relative;
  width: 48px;
  height: 24px;
}

.discover-avatar {
  position: absolute;
  top: -22px;
  left: 0;
  width: 48px;
  height: 48px;
  object-fit: cover;
  border-radius: 50%;
  box-shadow: 0 8px 18px rgb(2 6 18 / 38%);
}

.discover-user-copy {
  display: grid;
  min-width: 0;
  padding-top: 0.2rem;
  gap: 0.08rem;
}

.discover-user-copy strong {
  overflow: hidden;
  color: var(--nn-text);
  font-size: 15px;
  font-weight: 650;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.discover-account {
  overflow: hidden;
  color: var(--nn-text-muted);
  font-size: 12px;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.discover-bio {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  color: var(--nn-text-soft);
  font-size: 13px;
  line-height: 1.45;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
}

.discover-user-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.discover-user-meta span {
  padding: 0.08rem 0.45rem;
  color: var(--nn-text-muted);
  font-size: 12px;
  line-height: 1.4;
  background: var(--nn-fill);
  border-radius: 999px;
}

.discover-user-meta .discover-online-chip {
  color: #86efac;
  background: rgb(34 197 94 / 12%);
  box-shadow: inset 0 0 0 1px rgb(34 197 94 / 24%);
}

@media (max-width: 1100px) {
  .discover-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 900px) {
  .discover-page {
    padding: 1rem 1rem 1.5rem;
  }

  .discover-search {
    grid-template-columns: minmax(0, 1fr);
  }

  .discover-notice {
    align-items: flex-start;
    flex-direction: column;
  }
}

@media (max-width: 680px) {
  .discover-toolbar {
    align-items: stretch;
    flex-direction: column;
  }

  .discover-count {
    align-self: flex-start;
  }

  .discover-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .discover-query {
    grid-template-columns: auto minmax(0, 1fr);
  }

  .discover-submit {
    grid-column: 1 / -1;
    width: 100%;
  }
}

.discover-panel-enter-active,
.discover-panel-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.discover-panel-enter-from,
.discover-panel-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

@keyframes discover-rise {
  from {
    translate: 0 8px;
  }

  to {
    translate: 0;
  }
}

@keyframes discover-card-in {
  from {
    translate: 0 8px;
  }

  to {
    translate: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .discover-header,
  .discover-toolbar,
  .discover-empty,
  .discover-user-card,
  .discover-card-banner,
  .discover-tabs button,
  .discover-query,
  .discover-region-trigger,
  .discover-panel-enter-active,
  .discover-panel-leave-active {
    transition: none;
    animation: none;
  }

  .discover-user-card:hover,
  .discover-user-card:hover .discover-card-banner,
  .discover-panel-enter-from,
  .discover-panel-leave-to {
    transform: none;
    translate: none;
  }

  .discover-grid.is-refreshing {
    opacity: 1;
  }
}
</style>
