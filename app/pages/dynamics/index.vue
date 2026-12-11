<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import { CloudOff, RefreshCw, Sparkles } from 'lucide-vue-next'
import {
  fetchDynamicCommentSummaries,
  fetchPublicDynamicsFeed,
  type DynamicCommentSummary,
  type DynamicItem
} from '@/api/dynamics'
import { useSystemConfig } from '@/api/system'
import {
  fetchCurrentUserRestriction,
  type UserRestrictionStatus
} from '@/api/users'
import DynamicFeedView from '@/components/dynamics/DynamicFeedView.vue'
import DynamicsHeader from '@/components/dynamics/DynamicsHeader.vue'
import DynamicsRestrictionBanner from '@/components/dynamics/DynamicsRestrictionBanner.vue'
import {
  resolveDynamicGridColumns,
  resolveDynamicGridGap
} from '@/utils/dynamics-layout'
import { parseApiDate } from '@/utils/api-time'

definePageMeta({
  titleKey: 'dynamics.pageTitle'
})

type ViewMode = 'grid' | 'list'
type PublishState = 'ready' | 'checking' | 'blocked'

const { t } = useI18n()
const { formatDateTime } = useLocaleIntl()
const { $api } = useNuxtApp()
const { isLoggedIn, accessToken } = useAuthSession()
const { data: systemConfig } = useSystemConfig()

/* ---------------- 账号限制 ---------------- */

const restriction = ref<UserRestrictionStatus | null>(null)
const restrictionLoading = ref(false)
const restrictionChecked = ref(false)
let restrictionRequestId = 0

const loadRestriction = async () => {
  const token = accessToken.value
  if (!isLoggedIn.value || !token) {
    restrictionRequestId += 1
    restriction.value = null
    restrictionLoading.value = false
    restrictionChecked.value = true
    return
  }

  const requestId = ++restrictionRequestId
  /* 切换账号或刷新令牌后必须重新确认，期间不提前放开发布入口。 */
  restrictionChecked.value = false
  restrictionLoading.value = true
  try {
    const response = await fetchCurrentUserRestriction($api, token)
    if (requestId !== restrictionRequestId) return
    restriction.value = response.data?.active ? response.data : null
  } catch {
    if (requestId !== restrictionRequestId) return
    restriction.value = null
  } finally {
    if (requestId === restrictionRequestId) {
      restrictionLoading.value = false
      restrictionChecked.value = true
    }
  }
}

/* ---------------- 视图模式（Cookie 偏好） ---------------- */

const viewModeCookie = useCookie<ViewMode | null>('dynamics-view', {
  default: () => null,
  sameSite: 'lax',
  maxAge: 60 * 60 * 24 * 365
})
const { allowPreferences } = useCookieSettings()
const storedViewMode: ViewMode = (
  allowPreferences.value && (viewModeCookie.value === 'grid' || viewModeCookie.value === 'list')
    ? viewModeCookie.value
    : 'grid'
)
const viewModeState = ref<ViewMode>(storedViewMode)
const viewMode = computed<ViewMode>({
  get: () => viewModeState.value,
  set: (value) => {
    viewModeState.value = value
    viewModeCookie.value = allowPreferences.value ? value : null
  }
})
const setViewMode = (mode: ViewMode) => {
  viewMode.value = mode
}

/* ---------------- 动态数据 ---------------- */

const {
  data: feedResponse,
  status,
  error,
  refresh
} = useAsyncData('public-dynamics-feed', () => (
  fetchPublicDynamicsFeed($api, 60)
), {
  server: false,
  lazy: true
})

const dynamics = computed<DynamicItem[]>(() => (
  Array.isArray(feedResponse.value?.data) ? feedResponse.value.data : []
))
const feedLoading = computed(() => (
  (status.value === 'idle' || status.value === 'pending') && !dynamics.value.length
))

/* 瀑布流容器由网格视图挂载，列数按容器真实宽度计算。 */
const dynamicGrid = ref<HTMLElement | null>(null)
const setDynamicGrid = (element: Element | ComponentPublicInstance | null) => {
  dynamicGrid.value = element instanceof HTMLElement ? element : null
}
useMasonryLayout(dynamicGrid, {
  columns: resolveDynamicGridColumns,
  gap: resolveDynamicGridGap
})

const defaultAvatar = computed(() => systemConfig.value?.defaultAvatarUrl || '/emoji_u1f365.svg')
const feedError = computed(() => {
  if (error.value) return t('dynamics.feed.errorDescription')
  if (feedResponse.value && !['0', '200'].includes(String(feedResponse.value.code))) {
    return feedResponse.value.message || feedResponse.value.msg || t('dynamics.feed.errorShort')
  }
  return ''
})

/* ---------------- 评论摘要 ---------------- */

const dynamicIds = computed(() => dynamics.value.map(item => item.id))
const {
  data: commentSummariesData,
  status: commentSummariesStatus,
  refresh: refreshCommentSummaries
} = useAsyncData(
  'public-dynamic-comment-summaries',
  async () => {
    if (!dynamicIds.value.length) return []
    const response = await fetchDynamicCommentSummaries($api, dynamicIds.value)
    return Array.isArray(response.data) ? response.data : []
  },
  {
    server: false,
    lazy: true
  }
)
const commentSummaryMap = computed(() => new Map<number, DynamicCommentSummary>(
  (commentSummariesData.value ?? []).map(summary => [summary.dynamicId, summary])
))
const commentSummaryFor = (dynamicId: number) => commentSummaryMap.value.get(dynamicId)
const commentSummariesPending = computed(() => (
  (commentSummariesStatus.value === 'idle' || commentSummariesStatus.value === 'pending')
  && !commentSummariesData.value
))

watch(dynamicIds, (ids) => {
  if (ids.length) void refreshCommentSummaries()
}, { immediate: true })

/* ---------------- 展示辅助 ---------------- */

/* 信息流里的绝对时间：解析 UTC 后按当前语言格式化，分隔符与文案都交给 Intl。 */
const FEED_TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Shanghai'
}
const formatTime = (value: string) => {
  const date = parseApiDate(value)
  return date ? formatDateTime(date, FEED_TIME_OPTIONS) : t('dynamics.time.unknown')
}

const locationText = (item: DynamicItem) => (
  item.address
  || [item.province, item.city, item.district].filter(Boolean).join(' ')
)

const restrictionDeadline = computed(() => (
  restriction.value?.expiresAt
    ? t('dynamics.restriction.deadline', { time: formatTime(restriction.value.expiresAt) })
    : t('dynamics.restriction.longTerm')
))

/*
 * 权限查询完成前不展示可点击的发布入口；
 * 未登录访客仍然保留入口，由发布页自行处理登录。
 */
const publishState = computed<PublishState>(() => {
  if (isLoggedIn.value && !restrictionChecked.value) return 'checking'
  if (restriction.value && !restriction.value.canPublish) return 'blocked'
  return 'ready'
})

onMounted(loadRestriction)
watch([isLoggedIn, accessToken], loadRestriction)

useSeoMeta({
  description: () => t('dynamics.seo.feedDescription'),
  ogDescription: () => t('dynamics.seo.feedDescription')
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="dynamics-home">
    <div class="dynamics-shell">
      <DynamicsHeader
        :view-mode="viewMode"
        :publish-state="publishState"
        :blocked-reason="restriction?.reason || ''"
        @update:view-mode="setViewMode"
      />

      <DynamicsRestrictionBanner
        v-if="restriction"
        :restriction="restriction"
        :deadline="restrictionDeadline"
      />

      <div class="dynamics-feed">
        <div
          v-if="feedError"
          class="feed-empty feed-empty--error"
          role="alert"
        >
          <span class="feed-empty-icon">
            <CloudOff
              :size="22"
              aria-hidden="true"
            />
          </span>
          <strong class="feed-empty-title">
            {{ t('dynamics.feed.errorTitle') }}
          </strong>
          <p class="feed-empty-description">
            {{ feedError }}
          </p>
          <button
            type="button"
            class="feed-empty-action"
            @click="refresh()"
          >
            <RefreshCw
              :size="14"
              aria-hidden="true"
            />
            {{ t('common.reload') }}
          </button>
        </div>

        <div
          v-else-if="!feedLoading && !dynamics.length"
          class="feed-empty feed-empty--empty"
        >
          <span class="feed-empty-icon">
            <Sparkles
              :size="22"
              aria-hidden="true"
            />
          </span>
          <strong class="feed-empty-title">
            {{ t('dynamics.feed.emptyTitle') }}
          </strong>
          <p class="feed-empty-description">
            {{ t('dynamics.feed.emptyDescription') }}
          </p>
          <NuxtLink
            to="/activities/new"
            class="feed-empty-action"
          >
            {{ t('dynamics.feed.emptyAction') }}
          </NuxtLink>
        </div>

        <Transition
          v-else
          name="feed-switch"
          mode="out-in"
        >
          <DynamicFeedView
            :key="viewMode"
            :variant="viewMode"
            :items="dynamics"
            :loading="feedLoading"
            :default-avatar="defaultAvatar"
            :set-container="setDynamicGrid"
            :summary-for="commentSummaryFor"
            :comments-pending="commentSummariesPending"
            :format-time="formatTime"
            :location-text="locationText"
          />
        </Transition>
      </div>
    </div>
  </main>
</template>

<style scoped>
.dynamics-home {
  min-height: 100vh;
  min-height: 100dvh;
  padding: 2rem 1.5rem calc(3.5rem + env(safe-area-inset-bottom));
  color: var(--nn-text-soft);
  overflow-x: clip;
}

.dynamics-shell {
  width: min(100%, 1680px);
  margin: 0 auto;
}

/*
 * 瀑布流与列表的断点都基于这个容器的真实宽度：
 * 宽屏下站点带有 260px 侧边栏，同一窗口宽度下容器宽度会明显不同。
 */
.dynamics-feed {
  container-type: inline-size;
  container-name: dynamics-feed;
  min-width: 0;
}

.feed-switch-enter-active,
.feed-switch-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}

.feed-switch-enter-from,
.feed-switch-leave-to {
  opacity: 0;
  transform: translateY(6px);
}

@media (max-width: 900px) {
  .dynamics-home {
    padding: 1.25rem 1rem calc(2.75rem + env(safe-area-inset-bottom));
  }
}

@media (max-width: 560px) {
  .dynamics-home {
    padding: 1.1rem 0.875rem calc(2.5rem + env(safe-area-inset-bottom));
  }
}

.feed-empty {
  display: grid;
  min-height: 300px;
  align-content: center;
  justify-items: center;
  gap: 0.55rem;
  padding: 2.5rem 1.25rem;
  margin-top: 1.15rem;
  color: var(--nn-text-muted);
  text-align: center;
  background: var(--nn-card);
  border: 1px solid var(--nn-line);
  border-radius: 18px;
}

.feed-empty--error {
  border-color: rgb(248 113 113 / 28%);
}

.feed-empty-icon {
  display: grid;
  width: 46px;
  height: 46px;
  margin-bottom: 0.15rem;
  color: var(--nn-sky);
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
  border-radius: 50%;
  place-items: center;
}

.feed-empty--error .feed-empty-icon {
  color: var(--nn-danger);
  border-color: rgb(248 113 113 / 32%);
}

.feed-empty-title {
  color: var(--nn-text);
  font-size: 1rem;
  font-weight: 650;
}

.feed-empty-description {
  max-width: 32rem;
  margin: 0;
  font-size: 0.84rem;
  line-height: 1.6;
}

.feed-empty-action {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  gap: 0.35rem;
  padding: 0 1rem;
  margin-top: 0.5rem;
  color: var(--nn-sky);
  font: inherit;
  font-size: 0.82rem;
  font-weight: 650;
  text-decoration: none;
  cursor: pointer;
  background: rgb(91 206 250 / 10%);
  border: 1px solid var(--nn-line-sky);
  border-radius: 12px;
  transition:
    background-color 0.2s ease,
    transform 0.16s ease;
}

.feed-empty-action:hover {
  background: rgb(91 206 250 / 18%);
}

.feed-empty-action:active {
  transform: scale(0.98);
}

@media (prefers-reduced-motion: reduce) {
  .feed-switch-enter-active,
  .feed-switch-leave-active,
  .feed-empty-action {
    transition: none;
  }

  .feed-switch-enter-from,
  .feed-switch-leave-to {
    transform: none;
  }
}
</style>
