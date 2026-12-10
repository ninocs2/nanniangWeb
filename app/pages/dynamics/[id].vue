<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  ArrowLeft,
  ArrowUp,
  ArrowUpRight,
  Bookmark,
  MapPin,
  Repeat2,
  ThumbsUp
} from 'lucide-vue-next'
import {
  createDynamicComment,
  deleteDynamic,
  deleteDynamicComment,
  dynamicVideoThumbnailUrl,
  fetchDynamicComments,
  fetchDynamicDetail,
  fetchDynamicInteractions,
  removeDynamicRepost,
  setDynamicPinned,
  setDynamicRepost,
  toggleDynamicInteraction,
  type DynamicComment,
  type DynamicMedia,
  type DynamicInteractionAction,
  type DynamicInteractionState,
  type DynamicItem
} from '@/api/dynamics'
import { useSystemConfig } from '@/api/system'
import { publicProfilePath } from '@/api/users'
import ConfirmDialog from '@/components/window/ConfirmDialog.vue'
import DynamicCommentSection from '@/components/dynamics/detail/DynamicCommentSection.vue'
import DynamicDetailHeader from '@/components/dynamics/detail/DynamicDetailHeader.vue'
import DynamicMediaGallery from '@/components/dynamics/detail/DynamicMediaGallery.vue'
import DynamicRepostDialog from '@/components/dynamics/detail/DynamicRepostDialog.vue'
import { alertService } from '@/utils/alertService'

const route = useRoute()
const { $api } = useNuxtApp()
const { session, isLoggedIn, accessToken } = useAuthSession()
const requestUrl = useRequestURL()
const loginRoute = computed(() => ({
  path: '/taffy',
  query: { login: '1', return_to: route.fullPath }
}))
const rawId = String(route.params.id ?? '')
if (!/^[1-9]\d*$/.test(rawId)) {
  throw createError({ statusCode: 404, statusMessage: '动态不存在' })
}

const { data: systemConfig } = await useSystemConfig()
const detailRequest = useAsyncData(
  `dynamic-detail:${rawId}`,
  () => fetchDynamicDetail($api, rawId),
  {
    server: true,
    lazy: false
  }
)
const commentsRequest = useAsyncData(
  `dynamic-comments:${rawId}`,
  () => fetchDynamicComments($api, rawId),
  {
    server: false,
    lazy: true
  }
)
const {
  data: commentsData,
  error: commentsError,
  status: commentsStatus,
  refresh: refreshComments
} = commentsRequest
const interactionsRequest = useAsyncData(
  `dynamic-interactions:${rawId}:${session.value?.user.id ?? 'guest'}`,
  () => fetchDynamicInteractions($api, rawId, accessToken.value || undefined),
  {
    server: true,
    lazy: false
  }
)
const [
  { data, error },
  { data: interactionsData }
] = await Promise.all([detailRequest, interactionsRequest])
if (error.value) {
  const statusCode = error.value.statusCode === 404 ? 404 : 502
  throw createError({
    statusCode,
    statusMessage: statusCode === 404 ? '动态不存在或已隐藏' : '动态加载失败'
  })
}
if (!data.value || !['0', '200'].includes(String(data.value.code)) || !data.value.data) {
  throw createError({ statusCode: 502, statusMessage: '动态数据无效' })
}

const dynamic = computed(() => data.value!.data as DynamicItem)
const interactionState = ref<DynamicInteractionState>(
  interactionsData.value?.data ?? {
    followingAuthor: false,
    followerCount: 0,
    likeCount: 0,
    liked: false,
    favoriteCount: 0,
    favorited: false,
    repostCount: 0,
    reposted: false,
    repostComment: null
  }
)
const interactionBusy = ref<DynamicInteractionAction | null>(null)
const unfollowDialogOpen = ref(false)
const pinning = ref(false)
const repostDialogOpen = ref(false)
const repostDraft = ref('')
const repostSubmitting = ref(false)
const comments = computed<DynamicComment[]>(() => (
  Array.isArray(commentsData.value?.data) ? commentsData.value.data : []
))
const commentsPending = computed(() => (
  (commentsStatus.value === 'idle' || commentsStatus.value === 'pending')
  && !comments.value.length
))
const commentDraft = ref('')
const replyTarget = ref<DynamicComment | null>(null)
const submittingComment = ref(false)
const commentSection = ref<InstanceType<typeof DynamicCommentSection> | null>(null)
const mediaViewerOpen = ref(false)
const mediaViewer = ref<{ src: string, mediaType: 'IMAGE' | 'VIDEO', alt: string } | null>(null)
const deleteDialogOpen = ref(false)
const deleting = ref(false)
interface PendingDelete {
  kind: 'dynamic' | 'comment'
  comment?: DynamicComment
}
const pendingDelete = ref<PendingDelete | null>(null)

/* 返回顶部：只在滚动一定距离后出现，避免占用首屏。 */
const showToTop = ref(false)
const prefersReducedMotion = () => (
  import.meta.client && window.matchMedia('(prefers-reduced-motion: reduce)').matches
)
const handleScroll = () => {
  showToTop.value = window.scrollY > 520
}
const scrollToTop = () => {
  window.scrollTo({
    top: 0,
    behavior: prefersReducedMotion() ? 'auto' : 'smooth'
  })
}

onMounted(() => {
  handleScroll()
  window.addEventListener('scroll', handleScroll, { passive: true })
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', handleScroll)
})

const openMediaViewer = (media: DynamicMedia) => {
  mediaViewer.value = {
    src: media.url,
    mediaType: media.mediaType,
    alt: media.mediaType === 'VIDEO' ? '动态视频' : '动态图片'
  }
  mediaViewerOpen.value = true
}

const commentCount = computed(() => {
  const count = (list: DynamicComment[]): number => list.reduce(
    (total, comment) => total + 1 + count(comment.replies ?? []),
    0
  )
  return count(comments.value)
})
const defaultAvatar = computed(() => systemConfig.value?.defaultAvatarUrl || '/emoji_u1f365.svg')
const isOwnDynamic = computed(() => (
  session.value?.user.account === dynamic.value.userAccount
))
const deleteDialogTitle = computed(() => (
  pendingDelete.value?.kind === 'dynamic' ? '删除动态' : '删除评论'
))
const deleteDialogMessage = computed(() => {
  if (pendingDelete.value?.kind === 'dynamic') {
    return '删除后，这条动态及其评论将不再公开显示，且无法恢复。'
  }
  return '删除后，这条评论及其回复将不再显示，且无法恢复。'
})
const formatInteractionCount = (value: number) => (
  value >= 10000
    ? new Intl.NumberFormat('zh-CN', {
        notation: 'compact',
        maximumFractionDigits: 1
      }).format(value)
    : new Intl.NumberFormat('zh-CN').format(value)
)

/* ---------------- 地理位置 ---------------- */

const locationText = computed(() => (
  dynamic.value.address
  || [dynamic.value.province, dynamic.value.city, dynamic.value.district]
    .filter(Boolean)
    .join(' ')
))

/**
 * 只有真实的数字坐标才生成地图链接：
 * null / undefined / NaN / 超出经纬度范围 / 默认的 0,0 都视为没有坐标。
 */
const coordinates = computed<{ latitude: number, longitude: number } | null>(() => {
  const rawLatitude = dynamic.value.latitude
  const rawLongitude = dynamic.value.longitude
  if (rawLatitude === null || rawLatitude === undefined) return null
  if (rawLongitude === null || rawLongitude === undefined) return null

  const latitude = Number(rawLatitude)
  const longitude = Number(rawLongitude)
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null
  if (latitude < -90 || latitude > 90) return null
  if (longitude < -180 || longitude > 180) return null
  if (latitude === 0 && longitude === 0) return null

  return { latitude, longitude }
})
const amapUrl = computed(() => {
  const point = coordinates.value
  if (!point) return ''
  return `https://uri.amap.com/marker?position=${point.longitude},${point.latitude}`
    + `&name=${encodeURIComponent(locationText.value || '动态位置')}`
    + '&src=nanniang&coordinate=gaode&callnative=1'
})

const parseDynamicDate = (value: string) => {
  const normalized = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : `${value}Z`
  const date = new Date(normalized)
  return Number.isFinite(date.getTime()) ? date : null
}

const formatTime = computed(() => {
  const date = parseDynamicDate(dynamic.value.createdAt)
  if (!date) return '时间未知'
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Shanghai'
  }).format(date)
})

const startReply = async (comment: DynamicComment) => {
  if (!isLoggedIn.value) {
    await navigateTo(loginRoute.value)
    return
  }
  replyTarget.value = comment
  await nextTick()
  commentSection.value?.focusComposer()
}

const cancelReply = () => {
  replyTarget.value = null
}

const submitComment = async () => {
  const content = commentDraft.value.trim()
  if (!content) {
    alertService.warning('请填写评论内容')
    return
  }
  if (!isLoggedIn.value || !accessToken.value) {
    await navigateTo(loginRoute.value)
    return
  }
  submittingComment.value = true
  try {
    const response = await createDynamicComment(
      $api,
      accessToken.value,
      rawId,
      content,
      replyTarget.value?.id ?? null
    )
    if (!['0', '200'].includes(String(response.code))) {
      throw new Error(response.message || response.msg || '评论发布失败')
    }
    commentDraft.value = ''
    replyTarget.value = null
    await refreshComments()
  } catch {
    alertService.error('评论发布失败，请稍后重试')
  } finally {
    submittingComment.value = false
  }
}

const requestDeleteDynamic = () => {
  if (!isOwnDynamic.value) return
  pendingDelete.value = { kind: 'dynamic' }
  deleteDialogOpen.value = true
}

const togglePinned = async () => {
  if (!isOwnDynamic.value || !accessToken.value || pinning.value) return
  pinning.value = true
  try {
    const response = await setDynamicPinned(
      $api,
      accessToken.value,
      rawId,
      !dynamic.value.pinned
    )
    if (!['0', '200'].includes(String(response.code)) || !response.data) {
      throw new Error(response.message || response.msg || '置顶操作失败')
    }
    if (data.value) {
      data.value = {
        ...data.value,
        data: response.data
      }
    }
    alertService.success(response.data.pinned ? '动态已置顶' : '已取消置顶')
  } catch {
    alertService.error('置顶操作失败，请稍后重试')
  } finally {
    pinning.value = false
  }
}

const requestDeleteComment = async (comment: DynamicComment) => {
  if (!isLoggedIn.value || !accessToken.value) {
    await navigateTo(loginRoute.value)
    return
  }
  pendingDelete.value = { kind: 'comment', comment }
  deleteDialogOpen.value = true
}

const confirmDelete = async () => {
  const target = pendingDelete.value
  if (!target || !accessToken.value || deleting.value) return
  deleting.value = true
  try {
    if (target.kind === 'dynamic') {
      const response = await deleteDynamic($api, accessToken.value, rawId)
      if (!['0', '200'].includes(String(response.code))) {
        throw new Error(response.message || response.msg || '动态删除失败')
      }
      alertService.success('动态已删除')
      const account = session.value?.user.account
      await navigateTo(account ? publicProfilePath(account) : '/')
      return
    }
    if (!target.comment) {
      throw new Error('评论数据无效')
    }
    const response = await deleteDynamicComment(
      $api,
      accessToken.value,
      rawId,
      target.comment.id
    )
    if (!['0', '200'].includes(String(response.code))) {
      throw new Error(response.message || response.msg || '评论删除失败')
    }
    alertService.success('评论已删除')
    await refreshComments()
  } catch {
    alertService.error(
      target.kind === 'dynamic' ? '动态删除失败，请稍后重试' : '评论删除失败，请稍后重试'
    )
  } finally {
    deleting.value = false
    pendingDelete.value = null
  }
}

const toggleInteraction = async (action: DynamicInteractionAction) => {
  if (!isLoggedIn.value || !accessToken.value) {
    await navigateTo(loginRoute.value)
    return
  }
  if (interactionBusy.value) return
  interactionBusy.value = action
  try {
    const response = await toggleDynamicInteraction(
      $api,
      accessToken.value,
      rawId,
      action
    )
    if (!['0', '200'].includes(String(response.code)) || !response.data) {
      throw new Error(response.message || response.msg || '操作失败')
    }
    interactionState.value = response.data
  } catch {
    alertService.error('操作失败，请稍后重试')
  } finally {
    interactionBusy.value = null
  }
}

const handleFollowClick = () => {
  if (interactionState.value.followingAuthor) {
    unfollowDialogOpen.value = true
    return
  }
  void toggleInteraction('follow')
}

const openRepostDialog = async () => {
  if (!isLoggedIn.value || !accessToken.value) {
    await navigateTo(loginRoute.value)
    return
  }
  repostDraft.value = interactionState.value.repostComment ?? ''
  repostDialogOpen.value = true
}

const closeRepostDialog = () => {
  if (repostSubmitting.value) return
  repostDialogOpen.value = false
}

const interactionLabel = (active: boolean, activeLabel: string, idleLabel: string) => (
  active ? activeLabel : idleLabel
)

/* 点击后把焦点留在按钮上，弹窗关闭时才能正确把焦点还给触发按钮。 */
const handleRepost = (event: MouseEvent) => {
  const target = event.currentTarget
  if (target instanceof HTMLElement) target.focus({ preventScroll: true })
  void openRepostDialog()
}

const submitRepost = async () => {
  if (!isLoggedIn.value || !accessToken.value || repostSubmitting.value) return
  const content = repostDraft.value.trim()
  if (content.length > 1000) {
    alertService.warning('转发想法不能超过 1000 个字符')
    return
  }
  repostSubmitting.value = true
  try {
    const response = await setDynamicRepost(
      $api, accessToken.value, rawId, content
    )
    if (!['0', '200'].includes(String(response.code)) || !response.data) {
      throw new Error(response.message || response.msg || '转发失败')
    }
    interactionState.value = response.data
    repostDialogOpen.value = false
    alertService.success(interactionState.value.reposted ? '已转发动态' : '转发失败')
  } catch {
    alertService.error('转发失败，请稍后重试')
  } finally {
    repostSubmitting.value = false
  }
}

const removeRepost = async () => {
  if (!isLoggedIn.value || !accessToken.value || repostSubmitting.value) return
  repostSubmitting.value = true
  try {
    const response = await removeDynamicRepost($api, accessToken.value, rawId)
    if (!['0', '200'].includes(String(response.code)) || !response.data) {
      throw new Error(response.message || response.msg || '撤销转发失败')
    }
    interactionState.value = response.data
    repostDraft.value = ''
    repostDialogOpen.value = false
    alertService.success('已撤销转发')
  } catch {
    alertService.error('撤销转发失败，请稍后重试')
  } finally {
    repostSubmitting.value = false
  }
}

/* ---------------- SEO ---------------- */

const SITE_NAME = '男娘❀femboy'
const authorName = computed(() => (
  dynamic.value.userName?.trim() || dynamic.value.userAccount
))
const plainContent = computed(() => (
  dynamic.value.content.replace(/\s+/g, ' ').trim()
))
const truncateSeoText = (value: string, maxLength: number) => {
  const characters = Array.from(value)
  return characters.length > maxLength
    ? `${characters.slice(0, maxLength).join('').trimEnd()}…`
    : value
}
const contentExcerpt = computed(() => (
  truncateSeoText(plainContent.value, 28) || '分享了一条新动态'
))
const seoHeading = computed(() => (
  `${authorName.value}的动态：${truncateSeoText(plainContent.value, 48) || '分享了一条新动态'}`
))
const seoTitle = computed(() => (
  `${authorName.value}的动态：${contentExcerpt.value}｜${SITE_NAME}`
))
const seoDescription = computed(() => {
  const parts = [
    `${authorName.value}在男娘社区发布的动态：`
    + (truncateSeoText(plainContent.value, 110) || '分享了一条新动态')
  ]
  if (locationText.value) parts.push(`位置：${locationText.value}`)
  return truncateSeoText(parts.join(' '), 160)
})
const canonicalUrl = computed(() => (
  new URL(route.path, requestUrl.origin).href
))
const publishedAt = computed(() => (
  parseDynamicDate(dynamic.value.createdAt)?.toISOString()
))
const toAbsoluteUrl = (value: string | null | undefined) => {
  if (!value) return undefined
  try {
    return new URL(value, requestUrl.origin).href
  } catch {
    return undefined
  }
}
const socialImage = computed(() => {
  const first = dynamic.value.media[0]
  if (first) {
    return toAbsoluteUrl(
      first.mediaType === 'VIDEO'
        ? dynamicVideoThumbnailUrl(first.id)
        : first.url
    )
  }
  return toAbsoluteUrl(dynamic.value.userAvatarUrl || systemConfig.value?.defaultAvatarUrl)
})
const structuredImages = computed(() => (
  dynamic.value.media
    .filter(media => media.mediaType === 'IMAGE')
    .map(media => toAbsoluteUrl(media.url))
    .filter((url): url is string => Boolean(url))
))
const profileUrl = computed(() => (
  new URL(publicProfilePath(dynamic.value.userAccount), requestUrl.origin).href
))
const structuredData = computed(() => {
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'SocialMediaPosting',
    '@id': `${canonicalUrl.value}#social-media-posting`,
    'url': canonicalUrl.value,
    'mainEntityOfPage': {
      '@type': 'WebPage',
      '@id': canonicalUrl.value
    },
    'headline': seoHeading.value,
    'articleBody': plainContent.value,
    'datePublished': publishedAt.value,
    'inLanguage': 'zh-CN',
    'isAccessibleForFree': true,
    'author': {
      '@type': 'Person',
      'name': authorName.value,
      'alternateName': `@${dynamic.value.userAccount}`,
      'url': profileUrl.value,
      'image': toAbsoluteUrl(dynamic.value.userAvatarUrl)
    },
    'interactionStatistic': [
      {
        '@type': 'LikeAction',
        'interactionType': 'https://schema.org/LikeAction',
        'userInteractionCount': interactionState.value.likeCount
      },
      {
        '@type': 'CommentAction',
        'interactionType': 'https://schema.org/CommentAction',
        'userInteractionCount': dynamic.value.commentCount
      },
      {
        '@type': 'ShareAction',
        'interactionType': 'https://schema.org/ShareAction',
        'userInteractionCount': interactionState.value.repostCount
      }
    ]
  }
  if (structuredImages.value.length) data.image = structuredImages.value
  if (locationText.value) {
    data.locationCreated = {
      '@type': 'Place',
      'name': locationText.value,
      ...(coordinates.value
        ? {
            geo: {
              '@type': 'GeoCoordinates',
              'latitude': coordinates.value.latitude,
              'longitude': coordinates.value.longitude
            }
          }
        : {})
    }
  }
  const videos = dynamic.value.media
    .filter(media => media.mediaType === 'VIDEO')
    .map(media => ({
      '@type': 'VideoObject',
      'name': `${authorName.value}发布的动态视频`,
      'description': contentExcerpt.value,
      'contentUrl': toAbsoluteUrl(media.url),
      'thumbnailUrl': [toAbsoluteUrl(dynamicVideoThumbnailUrl(media.id))],
      'uploadDate': publishedAt.value
    }))
  if (videos.length) data.video = videos
  return data
})

useSeoMeta({
  title: seoTitle,
  description: seoDescription,
  robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
  ogTitle: seoTitle,
  ogDescription: seoDescription,
  ogType: 'article',
  ogUrl: canonicalUrl,
  ogLocale: 'zh_CN',
  ogSiteName: SITE_NAME,
  ogImage: socialImage,
  ogImageAlt: seoHeading,
  articlePublishedTime: publishedAt,
  twitterCard: () => socialImage.value ? 'summary_large_image' : 'summary',
  twitterTitle: seoTitle,
  twitterDescription: seoDescription,
  twitterImage: socialImage,
  twitterImageAlt: seoHeading
})

useHead(() => ({
  link: [
    {
      rel: 'canonical',
      href: canonicalUrl.value
    }
  ],
  script: [
    {
      key: 'dynamic-social-media-posting',
      type: 'application/ld+json',
      innerHTML: JSON.stringify(structuredData.value).replace(/</g, '\\u003c')
    }
  ]
}))
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="dynamic-detail-page">
    <article class="dynamic-detail">
      <h1 class="dynamic-seo-heading">
        {{ seoHeading }}
      </h1>

      <div class="detail-topbar">
        <NuxtLink
          to="/dynamics"
          class="detail-back"
        >
          <ArrowLeft
            :size="16"
            aria-hidden="true"
          />
          返回动态
        </NuxtLink>

        <Transition name="to-top">
          <button
            v-if="showToTop"
            type="button"
            class="detail-to-top"
            aria-label="返回顶部"
            title="返回顶部"
            @click="scrollToTop"
          >
            <ArrowUp
              :size="18"
              aria-hidden="true"
            />
          </button>
        </Transition>
      </div>

      <DynamicDetailHeader
        :dynamic="dynamic"
        :default-avatar="defaultAvatar"
        :time-label="formatTime"
        :is-own-dynamic="isOwnDynamic"
        :following="interactionState.followingAuthor"
        :follower-count="interactionState.followerCount"
        :follow-busy="interactionBusy === 'follow'"
        :pinning="pinning"
        :deleting="deleting"
        @follow="handleFollowClick"
        @toggle-pin="togglePinned"
        @delete="requestDeleteDynamic"
      />

      <div
        v-if="dynamic.content?.trim()"
        class="detail-content"
      >
        <p class="detail-content-text">
          {{ dynamic.content }}
        </p>
      </div>

      <DynamicMediaGallery
        :media="dynamic.media"
        :author-name="authorName"
        @open="openMediaViewer"
      />

      <a
        v-if="locationText && amapUrl"
        :href="amapUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="detail-location detail-location--link"
        :aria-label="`在地图中查看动态位置：${locationText}`"
      >
        <span class="location-icon">
          <MapPin
            :size="17"
            aria-hidden="true"
          />
        </span>
        <span class="location-copy">
          <small>动态位置</small>
          <strong>{{ locationText }}</strong>
        </span>
        <ArrowUpRight
          :size="15"
          class="location-open"
          aria-hidden="true"
        />
      </a>

      <div
        v-else-if="locationText"
        class="detail-location detail-location--static"
      >
        <span class="location-icon">
          <MapPin
            :size="17"
            aria-hidden="true"
          />
        </span>
        <span class="location-copy">
          <small>动态位置</small>
          <strong>{{ locationText }}</strong>
        </span>
      </div>

      <div
        class="detail-interactions"
        role="group"
        aria-label="动态互动"
      >
        <button
          type="button"
          class="interaction tone-like"
          :class="{ 'is-active': interactionState.liked }"
          :disabled="interactionBusy === 'like'"
          :aria-pressed="interactionState.liked"
          :aria-label="interactionState.liked
            ? `取消点赞，当前 ${interactionState.likeCount} 个赞`
            : `点赞，当前 ${interactionState.likeCount} 个赞`"
          @click="toggleInteraction('like')"
        >
          <ThumbsUp
            :size="18"
            aria-hidden="true"
          />
          <span class="interaction-label">{{ interactionLabel(interactionState.liked, '已点赞', '点赞') }}</span>
          <strong class="interaction-count">{{ formatInteractionCount(interactionState.likeCount) }}</strong>
        </button>

        <button
          type="button"
          class="interaction tone-save"
          :class="{ 'is-active': interactionState.favorited }"
          :disabled="interactionBusy === 'favorite'"
          :aria-pressed="interactionState.favorited"
          :aria-label="interactionState.favorited
            ? `取消收藏，当前 ${interactionState.favoriteCount} 个收藏`
            : `收藏，当前 ${interactionState.favoriteCount} 个收藏`"
          @click="toggleInteraction('favorite')"
        >
          <Bookmark
            :size="18"
            aria-hidden="true"
          />
          <span class="interaction-label">{{ interactionLabel(interactionState.favorited, '已收藏', '收藏') }}</span>
          <strong class="interaction-count">{{ formatInteractionCount(interactionState.favoriteCount) }}</strong>
        </button>

        <button
          type="button"
          class="interaction tone-share"
          :class="{ 'is-active': interactionState.reposted }"
          :disabled="repostSubmitting"
          :aria-pressed="interactionState.reposted"
          :aria-label="interactionState.reposted
            ? `转发，已转发，当前 ${interactionState.repostCount} 次转发`
            : `转发，当前 ${interactionState.repostCount} 次转发`"
          @click="handleRepost"
        >
          <Repeat2
            :size="19"
            aria-hidden="true"
          />
          <span class="interaction-label">{{ interactionLabel(interactionState.reposted, '已转发', '转发') }}</span>
          <strong class="interaction-count">{{ formatInteractionCount(interactionState.repostCount) }}</strong>
        </button>
      </div>

      <DynamicCommentSection
        ref="commentSection"
        v-model:draft="commentDraft"
        :comments="comments"
        :comment-count="commentCount"
        :pending="commentsPending"
        :error="Boolean(commentsError)"
        :default-avatar="defaultAvatar"
        :current-user-account="session?.user.account || ''"
        :can-manage-dynamic="isOwnDynamic"
        :logged-in="isLoggedIn"
        :login-to="loginRoute"
        :reply-target="replyTarget"
        :submitting="submittingComment"
        @submit="submitComment"
        @cancel-reply="cancelReply"
        @retry="refreshComments()"
        @reply="startReply"
        @delete="requestDeleteComment"
      />
    </article>

    <DynamicRepostDialog
      v-model:draft="repostDraft"
      :open="repostDialogOpen"
      :submitting="repostSubmitting"
      :reposted="interactionState.reposted"
      :dynamic="dynamic"
      :default-avatar="defaultAvatar"
      @close="closeRepostDialog"
      @submit="submitRepost"
      @remove="removeRepost"
    />

    <ConfirmDialog
      v-model:show="deleteDialogOpen"
      :title="deleteDialogTitle"
      :message="deleteDialogMessage"
      confirm-text="确认删除"
      cancel-text="取消"
      danger
      @confirm="confirmDelete"
      @cancel="pendingDelete = null"
    />

    <ConfirmDialog
      v-model:show="unfollowDialogOpen"
      title="取消关注"
      :message="`确定要取消关注 @${dynamic.userAccount} 吗？`"
      confirm-text="确认取关"
      cancel-text="继续关注"
      danger
      @confirm="toggleInteraction('follow')"
    />

    <MediaLightbox
      v-model:show="mediaViewerOpen"
      :src="mediaViewer?.src"
      :media-type="mediaViewer?.mediaType"
      :alt="mediaViewer?.alt"
    />
  </main>
</template>

<style scoped>
.dynamic-detail-page {
  min-height: 100vh;
  min-height: 100dvh;
  padding: 1.5rem 1.25rem calc(3.75rem + env(safe-area-inset-bottom));
  color: var(--nn-text-soft);
  touch-action: pan-y pinch-zoom;
}

.dynamic-detail {
  width: min(100%, 880px);
  margin: 0 auto;
}

.dynamic-seo-heading {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  white-space: nowrap;
  border: 0;
  clip-path: inset(50%);
}

@media (max-width: 900px) {
  .dynamic-detail-page {
    padding: 1.2rem 1rem calc(3.25rem + env(safe-area-inset-bottom));
  }
}

@media (max-width: 560px) {
  .dynamic-detail-page {
    padding: 1rem 0.875rem calc(2.75rem + env(safe-area-inset-bottom));
  }
}

/* 返回入口与返回顶部 */
.detail-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 0.85rem;
}

.detail-back {
  display: inline-flex;
  min-height: 38px;
  align-items: center;
  gap: 0.38rem;
  padding: 0 0.7rem 0 0.6rem;
  color: var(--nn-text-muted);
  font-size: 0.8rem;
  font-weight: 600;
  text-decoration: none;
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
  border-radius: 10px;
  transition:
    color 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    transform 0.16s ease;
}

.detail-back:active {
  transform: scale(0.98);
}

.detail-to-top {
  display: inline-flex;
  position: fixed;
  right: 1rem;
  bottom: 1.5rem;
  z-index: 900;
  width: 42px;
  height: 42px;
  align-items: center;
  justify-content: center;
  padding: 0;
  color: var(--nn-text-soft);
  cursor: pointer;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: 50%;
  box-shadow: 0 10px 24px rgb(2 6 18 / 28%);
}

@media (hover: hover) and (pointer: fine) {
  .detail-back:hover {
    color: var(--nn-text);
    background: var(--nn-fill-hover);
    border-color: var(--nn-line-sky);
  }

  .detail-to-top:hover {
    color: var(--nn-text);
    border-color: var(--nn-line-sky);
  }
}

.detail-back:focus-visible,
.detail-to-top:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

.to-top-enter-active,
.to-top-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.to-top-enter-from,
.to-top-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

@media (max-width: 900px) {
  .detail-to-top {
    right: 0.9rem;
    bottom: calc(4.75rem + env(safe-area-inset-bottom));
  }
}

@media (max-width: 560px) {
  .detail-back {
    min-height: 44px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .detail-back,
  .detail-to-top,
  .to-top-enter-active,
  .to-top-leave-active {
    transition: none;
  }
}

/* 正文 */
.detail-content {
  margin-top: 1.15rem;
  animation: content-in 0.4s cubic-bezier(0.22, 1, 0.36, 1) backwards;
  animation-delay: 60ms;
}

.detail-content-text {
  margin: 0;
  color: var(--nn-text-soft);
  font-size: 1.02rem;
  line-height: 1.8;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  word-break: break-word;
}

@keyframes content-in {
  from {
    opacity: 0;
    transform: translate3d(0, 6px, 0);
  }

  to {
    opacity: 1;
    transform: none;
  }
}

@media (max-width: 560px) {
  .detail-content {
    margin-top: 1rem;
  }

  .detail-content-text {
    font-size: 0.98rem;
    line-height: 1.78;
  }
}

@media (prefers-reduced-motion: reduce) {
  .detail-content {
    animation: none;
  }
}

/* 地理位置 */
.detail-location {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  margin-top: 1rem;
  padding: 0.65rem 0.8rem;
  color: var(--nn-text-soft);
  text-decoration: none;
  background: var(--nn-fill);
  border: 1px solid transparent;
  border-radius: 12px;
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease;
}

.location-icon {
  display: grid;
  width: 28px;
  height: 28px;
  flex: 0 0 auto;
  color: var(--nn-sky);
  background: rgb(91 206 250 / 10%);
  border-radius: 8px;
  place-items: center;
}

.location-copy {
  display: grid;
  min-width: 0;
  gap: 0.1rem;
}

.location-copy small {
  color: var(--nn-text-muted);
  font-size: 0.68rem;
  line-height: 1.4;
}

.location-copy strong {
  color: var(--nn-text-soft);
  font-size: 0.85rem;
  font-weight: 550;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.detail-location--link .location-copy strong {
  color: var(--nn-text);
}

.location-open {
  flex: 0 0 auto;
  margin-left: auto;
  color: var(--nn-text-muted);
}

@media (hover: hover) and (pointer: fine) {
  .detail-location--link:hover {
    background: rgb(91 206 250 / 10%);
    border-color: var(--nn-line-sky);
  }

  .detail-location--link:hover .location-open {
    color: var(--nn-sky);
  }
}

.detail-location--link:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

@media (max-width: 560px) {
  .detail-location {
    align-items: flex-start;
    margin-top: 0.9rem;
    padding: 0.7rem 0.75rem;
  }

  .location-icon {
    width: 26px;
    height: 26px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .detail-location {
    transition: none;
  }
}

/* 互动工具栏 */
.detail-interactions {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.3rem;
  padding: 0.3rem;
  margin-top: 1.25rem;
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
  border-radius: 14px;
  animation: interactions-in 0.4s cubic-bezier(0.22, 1, 0.36, 1) backwards;
  animation-delay: 120ms;
}

.interaction {
  display: inline-flex;
  min-width: 0;
  min-height: 48px;
  align-items: center;
  justify-content: center;
  gap: 0.3rem;
  padding: 0 0.4rem;
  color: var(--nn-text-muted);
  font: inherit;
  font-size: 0.8rem;
  cursor: pointer;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 10px;
  transition:
    color 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    transform 0.16s ease;
}

.interaction:active {
  transform: scale(0.985);
}

.interaction:disabled {
  cursor: wait;
  opacity: 0.55;
}

.interaction-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.interaction-count {
  flex: 0 0 auto;
  color: var(--nn-text-muted);
  font-size: 0.72rem;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}

.interaction.tone-like.is-active,
.interaction.tone-save.is-active {
  color: var(--nn-pink);
  background: rgb(245 169 184 / 14%);
  border-color: var(--nn-line-pink);
}

.interaction.tone-share.is-active {
  color: var(--nn-sky);
  background: rgb(91 206 250 / 12%);
  border-color: var(--nn-line-sky);
}

.interaction.is-active .interaction-count {
  color: currentColor;
  opacity: 0.85;
}

@keyframes interactions-in {
  from {
    opacity: 0;
    transform: translate3d(0, 6px, 0);
  }

  to {
    opacity: 1;
    transform: none;
  }
}

@media (hover: hover) and (pointer: fine) {
  .interaction:hover {
    color: var(--nn-text);
    background: var(--nn-fill-hover);
  }

  .interaction.tone-like.is-active:hover,
  .interaction.tone-save.is-active:hover {
    color: var(--nn-pink);
    background: rgb(245 169 184 / 18%);
  }

  .interaction.tone-share.is-active:hover {
    color: var(--nn-sky);
    background: rgb(91 206 250 / 16%);
  }
}

.interaction:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

@media (max-width: 560px) {
  .detail-interactions {
    margin-top: 1rem;
  }

  .interaction {
    font-size: 0.76rem;
    gap: 0.22rem;
    padding: 0 0.2rem;
  }

  .interaction-count {
    font-size: 0.68rem;
  }
}

@media (max-width: 340px) {
  .interaction-label {
    font-size: 0.72rem;
  }

  .interaction-count {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .detail-interactions {
    animation: none;
  }

  .interaction {
    transition: none;
  }
}
</style>
