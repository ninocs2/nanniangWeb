<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  ArrowLeft,
  Bookmark,
  MapPin,
  Maximize2,
  MessageCircle,
  MoreHorizontal,
  Pin,
  PinOff,
  Repeat2,
  Send,
  ThumbsUp,
  Trash2,
  UserCheck,
  UserPlus,
  X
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
import { useMobileAutoGrowTextarea } from '@/composables/ui/useMobileAutoGrowTextarea'
import { useSystemConfig } from '@/api/system'
import { publicProfilePath } from '@/api/users'
import { alertService } from '@/utils/alertService'
import ConfirmDialog from '@/components/window/ConfirmDialog.vue'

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
const moreMenuOpen = ref(false)
const pinning = ref(false)
const moreMenuWrap = ref<HTMLElement | null>(null)
const repostDialogOpen = ref(false)
const repostDraft = ref('')
const repostSubmitting = ref(false)
const repostTextarea = ref<HTMLTextAreaElement | null>(null)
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
const commentTextarea = ref<HTMLTextAreaElement | null>(null)
const mediaViewerOpen = ref(false)
const mediaViewer = ref<{ src: string, mediaType: 'IMAGE' | 'VIDEO', alt: string } | null>(null)
const deleteDialogOpen = ref(false)
const deleting = ref(false)
interface PendingDelete {
  kind: 'dynamic' | 'comment'
  comment?: DynamicComment
}
const pendingDelete = ref<PendingDelete | null>(null)
const resizeRepostTextarea = useMobileAutoGrowTextarea(repostTextarea, () => repostDraft.value)
useMobileAutoGrowTextarea(commentTextarea, () => commentDraft.value)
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
const locationText = computed(() => (
  dynamic.value.address
  || [dynamic.value.province, dynamic.value.city, dynamic.value.district]
    .filter(Boolean)
    .join(' ')
))
const hasCoordinates = computed(() => (
  dynamic.value.latitude !== null && dynamic.value.longitude !== null
))
const amapUrl = computed(() => {
  if (!hasCoordinates.value) return ''
  return `https://uri.amap.com/marker?position=${dynamic.value.longitude},${dynamic.value.latitude}`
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
  commentTextarea.value?.focus()
  commentTextarea.value?.scrollIntoView({ behavior: 'smooth', block: 'center' })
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
  moreMenuOpen.value = false
  pendingDelete.value = { kind: 'dynamic' }
  deleteDialogOpen.value = true
}

const togglePinned = async () => {
  if (!isOwnDynamic.value || !accessToken.value || pinning.value) return
  moreMenuOpen.value = false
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

const handleDocumentPointerDown = (event: PointerEvent) => {
  if (!moreMenuWrap.value?.contains(event.target as Node)) {
    moreMenuOpen.value = false
  }
}

onMounted(() => {
  document.addEventListener('pointerdown', handleDocumentPointerDown)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleDocumentPointerDown)
})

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
  await nextTick()
  resizeRepostTextarea()
  repostTextarea.value?.focus()
}

const closeRepostDialog = () => {
  if (repostSubmitting.value) return
  repostDialogOpen.value = false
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
      ...(hasCoordinates.value
        ? {
            geo: {
              '@type': 'GeoCoordinates',
              'latitude': dynamic.value.latitude,
              'longitude': dynamic.value.longitude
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

      <nav class="detail-nav">
        <NuxtLink
          to="/dynamics"
          class="detail-back"
        >
          <ArrowLeft :size="17" />
          返回动态
        </NuxtLink>
      </nav>

      <header class="detail-author">
        <NuxtLink
          :to="publicProfilePath(dynamic.userAccount)"
          class="detail-author-link"
        >
          <img
            class="nn-ring"
            :src="dynamic.userAvatarUrl || defaultAvatar"
            :alt="`${dynamic.userName || dynamic.userAccount}的头像`"
          >
          <span>
            <strong>{{ dynamic.userName || dynamic.userAccount }}</strong>
            <em
              v-if="dynamic.pinned"
              class="pin-mark"
            >
              <Pin :size="11" />
              置顶
            </em>
            <small>@{{ dynamic.userAccount }}</small>
            <time :datetime="dynamic.createdAt">{{ formatTime }}</time>
          </span>
        </NuxtLink>
        <div class="detail-author-actions">
          <div
            v-if="isOwnDynamic"
            ref="moreMenuWrap"
            class="detail-more-wrap"
          >
            <button
              type="button"
              class="detail-more-trigger"
              :class="{ active: moreMenuOpen }"
              aria-label="动态更多操作"
              :aria-expanded="moreMenuOpen"
              @click.stop="moreMenuOpen = !moreMenuOpen"
            >
              <MoreHorizontal :size="19" />
            </button>
            <div
              v-if="moreMenuOpen"
              class="detail-more-menu"
            >
              <button
                type="button"
                :disabled="pinning"
                @click="togglePinned"
              >
                <PinOff
                  v-if="dynamic.pinned"
                  :size="15"
                />
                <Pin
                  v-else
                  :size="15"
                />
                {{ pinning ? '处理中…' : (dynamic.pinned ? '取消置顶' : '置顶') }}
              </button>
              <button
                type="button"
                class="danger"
                :disabled="deleting"
                @click="requestDeleteDynamic"
              >
                <Trash2 :size="15" />
                删除动态
              </button>
            </div>
          </div>
          <button
            v-if="!isOwnDynamic"
            type="button"
            class="detail-follow"
            :class="{ active: interactionState.followingAuthor }"
            :disabled="interactionBusy === 'follow'"
            :aria-pressed="interactionState.followingAuthor"
            @click="handleFollowClick"
          >
            <UserCheck
              v-if="interactionState.followingAuthor"
              :size="15"
            />
            <UserPlus
              v-else
              :size="15"
            />
            {{ interactionState.followingAuthor ? '已关注' : '关注' }}
            <span>{{ formatInteractionCount(interactionState.followerCount) }}</span>
          </button>
        </div>
      </header>

      <div class="detail-content">
        {{ dynamic.content }}
      </div>

      <div
        v-if="dynamic.media?.length"
        class="detail-media"
        :class="{
          single: dynamic.media.length === 1,
          pair: dynamic.media.length === 2
        }"
      >
        <template
          v-for="(media, mediaIndex) in dynamic.media"
          :key="media.id || media.url"
        >
          <button
            type="button"
            class="detail-media-trigger"
            :aria-label="media.mediaType === 'VIDEO' ? '放大播放动态视频' : '放大查看动态图片'"
            @click="openMediaViewer(media)"
          >
            <video
              v-if="media.mediaType === 'VIDEO'"
              :src="media.url"
              muted
              playsinline
              preload="metadata"
            />
            <img
              v-else
              :src="media.url"
              :alt="`${authorName}发布的动态图片 ${mediaIndex + 1}`"
              loading="lazy"
            >
            <span class="media-open-hint">
              <Maximize2 :size="16" />
              {{ media.mediaType === 'VIDEO' ? '播放' : '放大' }}
            </span>
          </button>
        </template>
      </div>

      <a
        v-if="locationText && hasCoordinates"
        :href="amapUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="detail-location"
      >
        <MapPin :size="17" />
        <span>
          <small>动态位置</small>
          <strong>{{ locationText }}</strong>
        </span>
      </a>
      <div
        v-else-if="locationText"
        class="detail-location detail-location--static"
      >
        <MapPin :size="17" />
        <span>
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
          class="tone-like"
          :class="{ active: interactionState.liked }"
          :disabled="interactionBusy === 'like'"
          :aria-pressed="interactionState.liked"
          @click="toggleInteraction('like')"
        >
          <ThumbsUp :size="17" />
          <span>点赞</span>
          <strong>{{ formatInteractionCount(interactionState.likeCount) }}</strong>
        </button>
        <button
          type="button"
          class="tone-save"
          :class="{ active: interactionState.favorited }"
          :disabled="interactionBusy === 'favorite'"
          :aria-pressed="interactionState.favorited"
          @click="toggleInteraction('favorite')"
        >
          <Bookmark :size="17" />
          <span>{{ interactionState.favorited ? '已收藏' : '收藏' }}</span>
          <strong>{{ formatInteractionCount(interactionState.favoriteCount) }}</strong>
        </button>
        <button
          type="button"
          class="tone-share"
          :class="{ active: interactionState.reposted }"
          :disabled="repostSubmitting"
          :aria-pressed="interactionState.reposted"
          @click="openRepostDialog"
        >
          <Repeat2 :size="18" />
          <span>{{ interactionState.reposted ? '已转发' : '转发' }}</span>
          <strong>{{ formatInteractionCount(interactionState.repostCount) }}</strong>
        </button>
      </div>

      <section
        class="comments-section"
        aria-labelledby="dynamic-comments-title"
      >
        <header class="comments-header">
          <h2 id="dynamic-comments-title">
            <MessageCircle :size="18" />
            评论
            <span>{{ commentCount }}</span>
          </h2>
        </header>

        <form
          v-if="isLoggedIn"
          class="comment-composer"
          @submit.prevent="submitComment"
        >
          <div
            v-if="replyTarget"
            class="reply-target"
          >
            <span>
              回复 @{{ replyTarget.userName || replyTarget.userAccount }}
            </span>
            <button
              type="button"
              aria-label="取消回复"
              @click="cancelReply"
            >
              <X :size="14" />
            </button>
          </div>
          <textarea
            ref="commentTextarea"
            v-model="commentDraft"
            rows="3"
            maxlength="1000"
            :placeholder="replyTarget ? '写下你的回复…' : '写下评论…'"
            aria-label="评论内容"
            :disabled="submittingComment"
          />
          <div class="comment-composer-actions">
            <span>{{ commentDraft.length }}/1000</span>
            <button
              type="submit"
              :disabled="submittingComment || !commentDraft.trim()"
            >
              <Send :size="14" />
              {{ submittingComment ? '发送中…' : (replyTarget ? '回复' : '评论') }}
            </button>
          </div>
        </form>
        <p
          v-else
          class="comment-login-tip"
        >
          <NuxtLink :to="loginRoute">登录</NuxtLink>
          后参与评论和回复
        </p>

        <DynamicCommentSkeleton
          v-if="commentsPending"
          class="comment-skeleton"
        />

        <div
          v-else-if="commentsError"
          class="comments-error"
          role="alert"
        >
          <span>评论加载失败</span>
          <button
            type="button"
            @click="refreshComments()"
          >
            重试
          </button>
        </div>

        <div
          v-else-if="comments.length"
          class="comment-list"
        >
          <DynamicCommentThread
            v-for="comment in comments"
            :key="comment.id"
            :comment="comment"
            :default-avatar-url="defaultAvatar"
            :current-user-account="session?.user.account || ''"
            :can-manage-dynamic="isOwnDynamic"
            @reply="startReply"
            @delete="requestDeleteComment"
          />
        </div>
        <p
          v-else
          class="comments-empty"
        >
          还没有评论，来发表第一条吧。
        </p>
      </section>
    </article>

    <Teleport to="body">
      <Transition name="repost-dialog">
        <div
          v-if="repostDialogOpen"
          class="repost-dialog-overlay"
          @click.self="closeRepostDialog"
        >
          <section
            class="repost-dialog-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="repost-dialog-title"
          >
            <header class="repost-dialog-header">
              <div>
                <h2 id="repost-dialog-title">
                  转发动态
                </h2>
                <p>可以添加自己的想法，转发后会显示在你的用户空间。</p>
              </div>
              <button
                type="button"
                aria-label="关闭转发窗口"
                :disabled="repostSubmitting"
                @click="closeRepostDialog"
              >
                <X :size="18" />
              </button>
            </header>

            <div class="repost-quote-preview">
              <img
                :src="dynamic.userAvatarUrl || defaultAvatar"
                :alt="`${dynamic.userName || dynamic.userAccount}的头像`"
              >
              <div>
                <span>
                  <strong>{{ dynamic.userName || dynamic.userAccount }}</strong>
                  <small>@{{ dynamic.userAccount }}</small>
                </span>
                <p>{{ dynamic.content }}</p>
              </div>
            </div>

            <textarea
              ref="repostTextarea"
              v-model="repostDraft"
              rows="5"
              maxlength="1000"
              placeholder="说说你的想法…"
              aria-label="转发想法"
              :disabled="repostSubmitting"
            />

            <footer class="repost-dialog-footer">
              <button
                v-if="interactionState.reposted"
                type="button"
                class="repost-remove"
                :disabled="repostSubmitting"
                @click="removeRepost"
              >
                撤销转发
              </button>
              <span>{{ repostDraft.length }}/1000</span>
              <button
                type="button"
                :disabled="repostSubmitting"
                @click="closeRepostDialog"
              >
                取消
              </button>
              <button
                type="button"
                class="repost-submit"
                :disabled="repostSubmitting"
                @click="submitRepost"
              >
                <Repeat2 :size="15" />
                {{ repostSubmitting
                  ? '处理中…'
                  : interactionState.reposted ? '更新转发' : '转发' }}
              </button>
            </footer>
          </section>
        </div>
      </Transition>
    </Teleport>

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
  touch-action: pan-y pinch-zoom;
  padding: 1.5rem 1.25rem 2.5rem;
  color: var(--nn-text-soft);
}

.dynamic-detail {
  width: min(100%, 800px);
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

.pin-mark {
  display: inline-flex;
  align-items: center;
  gap: 0.15rem;
  padding: 0.05rem 0.4rem;
  color: var(--nn-sky);
  font-size: 0.75rem;
  font-style: normal;
  font-weight: 650;
  line-height: 1.4;
  background: rgb(91 206 250 / 12%);
  border-radius: 999px;
}

.detail-nav {
  margin-bottom: 1rem;
}

.detail-back {
  display: inline-flex;
  min-height: 38px;
  align-items: center;
  gap: 0.4rem;
  padding: 0 0.7rem;
  color: var(--nn-text-muted);
  font-size: 0.8rem;
  text-decoration: none;
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
  border-radius: 10px;
}

.detail-back:hover {
  color: var(--nn-text);
  background: rgb(91 206 250 / 12%);
}

.detail-author {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem 1rem;
  padding: 0.35rem 0 1rem;
  border-bottom: 1px solid var(--nn-line);
}

.detail-author-link {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.7rem;
  color: inherit;
  text-decoration: none;
}

.detail-author-link img {
  width: 48px;
  height: 48px;
  flex: 0 0 auto;
  object-fit: cover;
  border-radius: 50%;
}

.detail-author-link span {
  display: flex;
  min-width: 0;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.15rem 0.45rem;
}

.detail-author-link strong {
  color: var(--nn-text);
  font-size: 1.05rem;
  font-weight: 650;
}

.detail-author-link small,
.detail-author-link time {
  color: var(--nn-text-muted);
  font-size: 0.8rem;
}

.detail-author-link:hover strong {
  color: var(--nn-sky);
}

.detail-author-actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  margin-left: auto;
  gap: 0.65rem;
}

.detail-more-wrap {
  position: relative;
}

.detail-more-trigger {
  display: inline-flex;
  width: 36px;
  height: 36px;
  align-items: center;
  justify-content: center;
  padding: 0;
  color: var(--nn-text-muted);
  cursor: pointer;
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
  border-radius: 50%;
}

.detail-more-trigger:hover,
.detail-more-trigger.active {
  color: var(--nn-text);
  background: var(--nn-fill-hover);
  border-color: var(--nn-line-sky);
}

.detail-more-menu {
  display: grid;
  position: absolute;
  top: calc(100% + 0.45rem);
  right: 0;
  z-index: 20;
  width: 150px;
  gap: 0.2rem;
  padding: 0.35rem;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: 12px;
  box-shadow: var(--nn-shadow);
}

.detail-more-menu button {
  display: inline-flex;
  min-height: 38px;
  align-items: center;
  gap: 0.45rem;
  padding: 0 0.7rem;
  color: var(--nn-text-soft);
  font: inherit;
  font-size: 0.8rem;
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 8px;
}

.detail-more-menu button:hover {
  color: var(--nn-text);
  background: var(--nn-fill);
}

.detail-more-menu button.danger {
  color: #fca5a5;
}

.detail-more-menu button.danger:hover {
  color: #fecaca;
  background: rgb(239 68 68 / 10%);
}

.detail-more-menu button:disabled {
  cursor: wait;
  opacity: 0.55;
}

.detail-follow {
  display: inline-flex;
  min-height: 36px;
  align-items: center;
  gap: 0.35rem;
  padding: 0 0.8rem;
  color: var(--nn-sky);
  font: inherit;
  font-size: 0.8rem;
  font-weight: 650;
  cursor: pointer;
  background: transparent;
  border: 1px solid var(--nn-line-sky);
  border-radius: 999px;
}

.detail-follow:hover {
  background: rgb(91 206 250 / 12%);
}

.detail-follow span {
  color: var(--nn-text-muted);
  font-size: 0.75rem;
  font-weight: 550;
}

.detail-follow.active {
  color: var(--nn-text-soft);
  background: var(--nn-fill);
  border-color: var(--nn-line);
}

.detail-follow:disabled,
.detail-interactions button:disabled {
  cursor: wait;
  opacity: 0.58;
}

.detail-content {
  padding: 1.15rem 0 0.35rem;
  color: var(--nn-text-soft);
  font-size: 0.98rem;
  line-height: 1.7;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.detail-media {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.4rem;
  margin-top: 1rem;
}

.detail-media.single {
  grid-template-columns: 1fr;
}

.detail-media.pair {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.detail-media-trigger {
  display: block;
  position: relative;
  width: 100%;
  min-width: 0;
  padding: 0;
  overflow: hidden;
  cursor: zoom-in;
  background: var(--nn-well);
  border: 0;
  border-radius: 12px;
}

.detail-media.single .detail-media-trigger {
  border-radius: 16px;
}

.detail-media-trigger:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

.media-open-hint {
  display: inline-flex;
  position: absolute;
  right: 0.55rem;
  bottom: 0.55rem;
  align-items: center;
  gap: 0.3rem;
  padding: 0.35rem 0.55rem;
  color: var(--nn-on-media);
  font-size: 0.75rem;
  font-weight: 650;
  background: var(--nn-media);
  border-radius: 999px;
  pointer-events: none;
}

.detail-media img,
.detail-media video {
  width: 100%;
  aspect-ratio: 1;
  object-fit: cover;
  background: var(--nn-well);
  border-radius: 12px;
}

.detail-media.single img,
.detail-media.single video {
  max-height: min(72vh, 680px);
  aspect-ratio: auto;
  object-fit: contain;
  border-radius: 16px;
}

.detail-location {
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  margin-top: 1rem;
  padding: 0.85rem 1rem;
  color: var(--nn-sky);
  text-decoration: none;
  background: rgb(91 206 250 / 10%);
  border: 1px solid var(--nn-line-sky);
  border-radius: 12px;
}

.detail-location:hover {
  background: rgb(91 206 250 / 16%);
}

.detail-location span {
  display: grid;
  gap: 0.15rem;
}

.detail-location small {
  color: var(--nn-text-muted);
  font-size: 0.68rem;
}

.detail-location strong {
  color: var(--nn-sky);
  font-size: 0.875rem;
  font-weight: 550;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.detail-location--static {
  color: var(--nn-text-muted);
}

.detail-interactions {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.35rem;
  padding: 0.35rem;
  margin-top: 1rem;
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
  border-radius: 12px;
}

.detail-interactions button {
  display: inline-flex;
  min-height: 40px;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 0 0.55rem;
  color: var(--nn-text-muted);
  font: inherit;
  font-size: 0.8rem;
  cursor: pointer;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 9px;
  transition:
    color 0.16s ease,
    background-color 0.16s ease,
    border-color 0.16s ease;
}

.detail-interactions button:hover {
  color: var(--nn-text-soft);
  background: var(--nn-fill-hover);
}

.detail-interactions button.tone-like.active,
.detail-interactions button.tone-save.active {
  color: var(--nn-pink);
  background: rgb(245 169 184 / 14%);
  border-color: var(--nn-line-pink);
}

.detail-interactions button.tone-share.active {
  color: var(--nn-sky);
  background: rgb(91 206 250 / 12%);
  border-color: var(--nn-line-sky);
}

.detail-interactions strong {
  color: var(--nn-text-soft);
  font-size: 0.7rem;
  font-weight: 650;
}

.repost-dialog-overlay {
  display: grid;
  position: fixed;
  inset: 0;
  z-index: 2100;
  padding: 1rem;
  overflow-y: auto;
  touch-action: pan-y pinch-zoom;
  background: var(--nn-overlay);
  backdrop-filter: blur(6px);
  place-items: center;
}

.repost-dialog-panel {
  width: min(100%, 600px);
  padding: 1rem;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: 18px;
  box-shadow: var(--nn-shadow);
}

.repost-dialog-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding-bottom: 0.8rem;
  border-bottom: 1px solid var(--nn-line);
}

.repost-dialog-header h2 {
  margin: 0;
  color: var(--nn-text);
  font-size: 1.05rem;
}

.repost-dialog-header p {
  margin: 0.3rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.76rem;
}

.repost-dialog-header > button {
  display: inline-flex;
  width: 32px;
  height: 32px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  padding: 0;
  color: var(--nn-text-muted);
  cursor: pointer;
  background: var(--nn-fill);
  border: 0;
  border-radius: 8px;
}

.repost-quote-preview {
  display: grid;
  grid-template-columns: 36px minmax(0, 1fr);
  gap: 0.65rem;
  padding: 0.8rem;
  margin-top: 0.8rem;
  background: var(--nn-field);
  border: 1px solid var(--nn-line);
  border-radius: 12px;
}

.repost-quote-preview img {
  width: 36px;
  height: 36px;
  object-fit: cover;
  border-radius: 50%;
}

.repost-quote-preview > div {
  min-width: 0;
}

.repost-quote-preview span {
  display: flex;
  align-items: baseline;
  gap: 0.35rem;
}

.repost-quote-preview strong {
  color: var(--nn-text);
  font-size: 0.82rem;
}

.repost-quote-preview small {
  color: var(--nn-text-muted);
  font-size: 0.7rem;
}

.repost-quote-preview p {
  display: -webkit-box;
  margin: 0.35rem 0 0;
  overflow: hidden;
  color: var(--nn-text-muted);
  font-size: 0.8rem;
  line-height: 1.55;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}

.repost-dialog-panel textarea {
  width: 100%;
  min-height: 120px;
  padding: 0.8rem;
  margin-top: 0.8rem;
  color: var(--nn-text);
  font: inherit;
  font-size: 0.9rem;
  line-height: 1.65;
  resize: vertical;
  background: var(--nn-field);
  border: 1px solid var(--nn-line);
  border-radius: 10px;
  outline: none;
}

.repost-dialog-panel textarea:focus {
  border-color: var(--nn-sky);
  box-shadow: 0 0 0 3px rgb(91 206 250 / 24%);
}

.repost-dialog-footer {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  margin-top: 0.75rem;
}

.repost-dialog-footer > span {
  flex: 1 1 auto;
  color: var(--nn-text-muted);
  font-size: 0.7rem;
  text-align: right;
}

.repost-dialog-footer button {
  display: inline-flex;
  min-height: 36px;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 0 0.8rem;
  color: var(--nn-text-soft);
  font: inherit;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  background: var(--nn-fill);
  border: 0;
  border-radius: 9px;
}

.repost-dialog-footer .repost-remove {
  color: #fca5a5;
  background: rgb(239 68 68 / 10%);
}

.repost-dialog-footer .repost-submit {
  color: var(--nn-ink);
  background: var(--nn-brand);
}

.repost-dialog-footer button:disabled,
.repost-dialog-header > button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.repost-dialog-enter-active,
.repost-dialog-leave-active {
  transition: opacity 0.18s ease;
}

.repost-dialog-enter-active .repost-dialog-panel,
.repost-dialog-leave-active .repost-dialog-panel {
  transition: transform 0.18s ease;
}

.repost-dialog-enter-from,
.repost-dialog-leave-to {
  opacity: 0;
}

.repost-dialog-enter-from .repost-dialog-panel,
.repost-dialog-leave-to .repost-dialog-panel {
  transform: translateY(8px) scale(0.98);
}

.comments-section {
  margin-top: 1.75rem;
  padding-top: 1.15rem;
  border-top: 1px solid var(--nn-line);
}

.comments-header h2 {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0;
  color: var(--nn-text);
  font-size: 1rem;
}

.comments-header h2 span {
  color: var(--nn-text-muted);
  font-size: 0.74rem;
}

.comment-composer {
  margin-top: 0.9rem;
  padding: 0.75rem;
  background: var(--nn-panel);
  border: 1px solid var(--nn-line);
  border-radius: 16px;
}

.reply-target {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.2rem 0.25rem 0.5rem;
  color: var(--nn-sky);
  font-size: 0.72rem;
}

.reply-target button {
  display: inline-flex;
  width: 24px;
  height: 24px;
  align-items: center;
  justify-content: center;
  padding: 0;
  color: var(--nn-text-muted);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 6px;
}

.comment-composer textarea {
  width: 100%;
  min-height: 78px;
  padding: 0.65rem 0.75rem;
  color: var(--nn-text);
  font: inherit;
  font-size: 0.84rem;
  line-height: 1.6;
  resize: vertical;
  background: var(--nn-field);
  border: 1px solid var(--nn-line);
  border-radius: 10px;
  outline: none;
}

.comment-composer textarea:focus {
  border-color: var(--nn-sky);
  box-shadow: 0 0 0 3px rgb(91 206 250 / 24%);
}

.comment-composer-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.7rem;
  margin-top: 0.55rem;
  color: var(--nn-text-muted);
  font-size: 0.68rem;
}

.comment-composer-actions button {
  display: inline-flex;
  min-height: 32px;
  align-items: center;
  gap: 0.3rem;
  padding: 0 0.7rem;
  color: var(--nn-ink);
  font: inherit;
  font-size: 0.74rem;
  font-weight: 650;
  cursor: pointer;
  background: var(--nn-brand);
  border: 0;
  border-radius: 8px;
}

.comment-composer-actions button:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.comment-login-tip {
  margin: 0.9rem 0 0;
  padding: 0.75rem;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
  background: var(--nn-panel);
  border-radius: 10px;
}

.comment-login-tip a {
  color: var(--nn-sky);
  text-decoration: none;
}

.comment-list {
  margin-top: 0.7rem;
}

.comment-skeleton {
  margin-top: 0.7rem;
}

.comments-empty {
  margin: 0.9rem 0 0;
  padding: 1.15rem 1rem;
  color: var(--nn-text-muted);
  font-size: 0.8rem;
  text-align: center;
  background: var(--nn-fill);
  border: 1px dashed var(--nn-line);
  border-radius: 12px;
}

.comments-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  padding: 0.65rem 0.8rem;
  margin-top: 0.75rem;
  color: #fca5a5;
  font-size: 0.76rem;
  background: rgb(127 29 29 / 14%);
  border-radius: 9px;
}

.comments-error button {
  color: #fecaca;
  font: inherit;
  font-size: 0.72rem;
  cursor: pointer;
  background: transparent;
  border: 0;
}

.detail-footer a:hover {
  color: var(--nn-text);
}

@media (max-width: 720px) {
  .dynamic-detail-page {
    padding: 1rem 1rem 1.5rem;
  }

  .detail-author {
    align-items: flex-start;
    gap: 0.75rem;
  }

  .detail-author-actions {
    flex: 0 0 auto;
  }

  .detail-content {
    padding: 1rem 0 0.2rem;
    font-size: 0.94rem;
  }

  .detail-media {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .detail-media.single {
    grid-template-columns: 1fr;
  }

  .detail-media.pair {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .repost-dialog-panel textarea,
  .comment-composer textarea {
    overflow: hidden;
    resize: none;
  }

  .repost-dialog-footer {
    align-items: stretch;
    flex-wrap: wrap;
  }

  .repost-dialog-footer > span {
    width: 100%;
    text-align: left;
  }

  .repost-dialog-footer button {
    flex: 1 1 auto;
  }

  .detail-footer {
    align-items: flex-start;
    flex-direction: column;
  }
}
</style>
