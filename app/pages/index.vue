<script setup lang="ts">
import { MapPin } from 'lucide-vue-next'
import {
  dynamicVideoThumbnailUrl,
  fetchPublicDynamicsFeed,
  type DynamicItem,
  type DynamicMedia
} from '@/api/dynamics'
import { fetchUserMapHeatmap } from '@/api/users'
import { useSystemConfig } from '@/api/system'

definePageMeta({
  title: '首页'
})

interface HomeFeed {
  spotlight: DynamicItem | null
  posts: DynamicItem[]
}

interface HeatDot {
  x: number
  y: number
  size: number
}

const { $api } = useNuxtApp()
const { isLoggedIn } = useAuthSession()
const { data: systemConfig } = useSystemConfig()
const defaultAvatar = computed(() => systemConfig.value?.defaultAvatarUrl || '/emoji_u1f365.svg')
const reducedMotion = ref(false)
const stageIn = ref(false)
const stageEl = ref<HTMLElement | null>(null)
const tick = ref(0)
let motionTimer: ReturnType<typeof setInterval> | undefined
let stageObserver: IntersectionObserver | undefined

const postTime = (value: string) => {
  const normalized = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : `${value}Z`
  const time = new Date(normalized).getTime()
  return Number.isFinite(time) ? time : 0
}

const {
  data: homeFeed,
  status: feedStatus,
  error: feedError
} = useAsyncData('home-live-feed', async (): Promise<HomeFeed> => {
  const response = await fetchPublicDynamicsFeed($api, 60)
  if (!['0', '200'].includes(String(response.code))) {
    return { spotlight: null, posts: [] }
  }
  const items = Array.isArray(response.data) ? response.data : []
  const latestByUser = new Map<string, DynamicItem>()
  for (const item of items) {
    const account = item.userAccount?.trim()
    if (!account) continue
    const current = latestByUser.get(account)
    if (!current || postTime(item.createdAt) > postTime(current.createdAt)) {
      latestByUser.set(account, item)
    }
  }
  const latest = [...latestByUser.values()]
  const spotlight = latest.length
    ? latest[Math.floor(Math.random() * latest.length)] ?? null
    : null
  return {
    spotlight,
    posts: items.filter(item => item.id !== spotlight?.id).slice(0, 12)
  }
}, {
  server: false,
  lazy: true
})

const { data: heatmap } = useAsyncData('home-heatmap', async () => {
  try {
    return await fetchUserMapHeatmap($api)
  } catch {
    return null
  }
}, {
  server: false,
  lazy: true
})

const spotlight = computed(() => homeFeed.value?.spotlight ?? null)
const railPosts = computed(() => homeFeed.value?.posts ?? [])
const feedLoading = computed(() => (
  (feedStatus.value === 'idle' || feedStatus.value === 'pending') && !homeFeed.value
))
const spotlightMissing = computed(() => feedStatus.value === 'error' || Boolean(feedError.value))
const railLoop = computed(() => railPosts.value.length > 2 && !reducedMotion.value)
const linkPhase = computed(() => tick.value % 3)
const linkText = computed(() => (
  ['手机先搜到自己的郊狼', '对上之后再连', '连上就能在站里用'][linkPhase.value]
))
const cosShots = computed(() => {
  const pool = [
    ...(spotlight.value ? [spotlight.value] : []),
    ...railPosts.value
  ]
  const urls: string[] = []
  for (const item of pool) {
    const url = coverFor(item.media)
    if (!url || urls.includes(url)) continue
    urls.push(url)
    if (urls.length === 3) break
  }
  return urls
})
const cosPins = [
  { x: 28, y: 64 },
  { x: 52, y: 32 },
  { x: 76, y: 58 }
]

const heatDots = computed<HeatDot[]>(() => {
  const points = heatmap.value?.points ?? []
  if (!points.length) return []
  const sample = points.length > 64
    ? points.filter((_, index) => index % Math.ceil(points.length / 64) === 0)
    : points
  const lats = sample.map(point => point.gridLatitude)
  const lngs = sample.map(point => point.gridLongitude)
  const minLat = Math.min(...lats)
  const maxLat = Math.max(...lats)
  const minLng = Math.min(...lngs)
  const maxLng = Math.max(...lngs)
  const latSpan = Math.max(maxLat - minLat, 0.4)
  const lngSpan = Math.max(maxLng - minLng, 0.4)
  return sample.map(point => ({
    x: ((point.gridLongitude - minLng) / lngSpan) * 84 + 8,
    y: ((maxLat - point.gridLatitude) / latSpan) * 76 + 12,
    size: Math.min(16, 7 + Math.log2(point.userCount + 1) * 3)
  }))
})

const publicUserCount = computed(() => {
  const total = heatmap.value?.totalUsers
  return Number.isSafeInteger(total) ? total : null
})

const joinTo = computed(() => (isLoggedIn.value ? '/activities/new' : '/taffy'))
const joinLabel = computed(() => (isLoggedIn.value ? '发动态' : '登录'))

const formatTime = (value: string) => {
  const date = new Date(postTime(value))
  if (!Number.isFinite(date.getTime()) || date.getTime() === 0) return '时间未知'
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Shanghai'
  }).format(date)
}

const coverFor = (media: DynamicMedia[] | undefined) => {
  const first = media?.[0]
  if (!first) return ''
  return first.mediaType === 'VIDEO' ? dynamicVideoThumbnailUrl(first.id) : first.url
}

const locationText = (item: DynamicItem) => (
  item.address
  || [item.province, item.city, item.district].filter(Boolean).join(' ')
)

const description = '男娘网：男娘、伪娘、跨性别的动态和聚集地。郊狼连接、地图打卡还在做。'

useSeoMeta({
  description,
  ogDescription: description
})

onMounted(() => {
  reducedMotion.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!reducedMotion.value) {
    motionTimer = setInterval(() => {
      tick.value += 1
    }, 2400)
  }
  const node = stageEl.value
  if (!node || reducedMotion.value || typeof IntersectionObserver === 'undefined') {
    stageIn.value = true
    return
  }
  stageObserver = new IntersectionObserver(([entry]) => {
    if (!entry?.isIntersecting) return
    stageIn.value = true
    stageObserver?.disconnect()
  }, { threshold: 0.25 })
  stageObserver.observe(node)
})

onBeforeUnmount(() => {
  if (motionTimer) clearInterval(motionTimer)
  stageObserver?.disconnect()
})
</script>

<template>
  <main class="home">
    <div class="home-wrap">
      <section class="hero">
        <div class="hero-copy">
          <p class="kicker">
            男娘网
          </p>
          <h1>
            <span>男娘</span>
            <span>伪娘</span>
            <span>跨性别</span>
          </h1>
          <i
            class="flag-bar"
            aria-hidden="true"
          />
          <p class="lede">
            发动态，看聚集地。郊狼连接和地图打卡还在做。
          </p>
          <div class="hero-actions">
            <NuxtLink
              to="/dynamics"
              class="home-btn home-btn--primary"
            >
              看动态
            </NuxtLink>
            <NuxtLink
              :to="joinTo"
              class="home-btn"
            >
              {{ joinLabel }}
            </NuxtLink>
          </div>
        </div>

        <div
          v-if="feedLoading"
          class="spotlight spotlight--pending"
          role="status"
          aria-label="正在加载一条动态"
        >
          <span class="nn-skeleton spotlight-avatar" />
          <span class="spotlight-pending-copy">
            <span class="nn-skeleton" />
            <span class="nn-skeleton" />
            <span class="nn-skeleton" />
          </span>
        </div>
        <NuxtLink
          v-else-if="spotlight"
          class="spotlight"
          :to="`/dynamics/${spotlight.id}`"
        >
          <p class="spotlight-kicker">
            随机一条最新动态
          </p>
          <header>
            <img
              class="nn-ring"
              :src="spotlight.userAvatarUrl || defaultAvatar"
              :alt="`${spotlight.userName || spotlight.userAccount}的头像`"
            >
            <span>
              <strong>{{ spotlight.userName || spotlight.userAccount }}</strong>
              <small>@{{ spotlight.userAccount }}</small>
              <time :datetime="spotlight.createdAt">{{ formatTime(spotlight.createdAt) }}</time>
            </span>
          </header>
          <p
            v-if="spotlight.content"
            class="spotlight-content"
          >
            {{ spotlight.content }}
          </p>
          <img
            v-if="coverFor(spotlight.media)"
            class="spotlight-cover"
            :src="coverFor(spotlight.media)"
            :alt="spotlight.media[0]?.mediaType === 'VIDEO' ? '动态视频缩略图' : '动态图片'"
          >
          <small
            v-if="locationText(spotlight)"
            class="spotlight-place"
          >
            <MapPin
              :size="13"
              aria-hidden="true"
            />
            {{ locationText(spotlight) }}
          </small>
        </NuxtLink>
        <div
          v-else
          class="spotlight spotlight--empty"
        >
          <p>{{ spotlightMissing ? '动态暂时加载不了' : '暂时还没有公开动态' }}</p>
          <NuxtLink to="/activities/new">
            去发一条
          </NuxtLink>
        </div>
      </section>

      <section
        v-if="railPosts.length"
        class="rail"
        aria-label="最近的公开动态"
      >
        <header class="rail-head">
          <h2>公开动态</h2>
          <NuxtLink to="/dynamics">
            全部
          </NuxtLink>
        </header>
        <div class="rail-window">
          <div :class="railLoop ? 'rail-track rail-track--run' : 'rail-track'">
            <NuxtLink
              v-for="item in railPosts"
              :key="item.id"
              :to="`/dynamics/${item.id}`"
              class="rail-card"
            >
              <img
                :src="item.userAvatarUrl || defaultAvatar"
                alt=""
              >
              <span>
                <strong>{{ item.userName || item.userAccount }}</strong>
                <em>{{ item.content || (item.media?.length ? '带了图片或视频' : '发了一条动态') }}</em>
              </span>
            </NuxtLink>
            <template v-if="railLoop">
              <NuxtLink
                v-for="item in railPosts"
                :key="`loop-${item.id}`"
                :to="`/dynamics/${item.id}`"
                class="rail-card"
                tabindex="-1"
                aria-hidden="true"
              >
                <img
                  :src="item.userAvatarUrl || defaultAvatar"
                  alt=""
                >
                <span>
                  <strong>{{ item.userName || item.userAccount }}</strong>
                  <em>{{ item.content || (item.media?.length ? '带了图片或视频' : '发了一条动态') }}</em>
                </span>
              </NuxtLink>
            </template>
          </div>
        </div>
      </section>

      <section
        ref="stageEl"
        class="stage"
        :class="{ 'stage--play': stageIn }"
        aria-label="现在和后面要做的"
      >
        <article class="stage-card">
          <header>
            <h2>
              <img
                class="dglab-mark"
                src="/dglab.webp"
                alt="DG-LAB"
                width="28"
                height="28"
              >
              郊狼连接
            </h2>
            <em>还在做</em>
          </header>
          <div
            class="pair"
            aria-hidden="true"
          >
            <span :class="{ on: linkPhase < 2 }">手机</span>
            <i class="pair-line">
              <i :style="{ width: ['16%', '58%', '100%'][linkPhase] }" />
            </i>
            <span :class="{ on: linkPhase === 2 }">
              <img
                class="dglab-mark dglab-mark--small"
                src="/dglab.webp"
                alt=""
                width="22"
                height="22"
              >
              郊狼
            </span>
          </div>
          <p :key="linkText">
            {{ linkText }}
          </p>
        </article>

        <NuxtLink
          to="/map"
          class="stage-card"
        >
          <header>
            <h2>聚集地</h2>
            <MapPin
              :size="18"
              aria-hidden="true"
            />
          </header>
          <div
            class="heat"
            aria-hidden="true"
          >
            <span
              v-for="(dot, index) in heatDots"
              :key="index"
              :style="{
                left: `${dot.x}%`,
                top: `${dot.y}%`,
                width: `${dot.size}px`,
                height: `${dot.size}px`,
                animationDelay: `${Math.min(index, 18) * 40}ms`
              }"
            />
          </div>
          <p>
            {{ publicUserCount === null ? '公开了位置的人，会在热力图上聚成一处。' : `${publicUserCount} 人公开了位置` }}
          </p>
        </NuxtLink>

        <article class="stage-card">
          <header>
            <h2>打卡</h2>
            <em>还在做</em>
          </header>
          <div
            class="cos-map"
            aria-hidden="true"
          >
            <span
              v-for="(dot, index) in heatDots"
              :key="`pin-${index}`"
              class="cos-dot"
              :style="{ left: `${dot.x}%`, top: `${dot.y}%` }"
            />
            <span
              v-for="(pin, index) in cosPins"
              :key="`${pin.x}-${pin.y}`"
              class="cos-frame"
              :class="{ open: linkPhase === index }"
              :style="{ left: `${pin.x}%`, top: `${pin.y}%` }"
            >
              <img
                v-if="cosShots[index]"
                :src="cosShots[index]"
                alt=""
              >
            </span>
          </div>
          <p>去过的地方，留在地图上。</p>
        </article>
      </section>
    </div>
  </main>
</template>

<style scoped>
.home {
  padding: 2.25rem 1.5rem 3.5rem;
  color: var(--nn-text-soft);
}

.home-wrap {
  width: min(100%, 1080px);
  margin: 0 auto;
}

.hero {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(280px, 420px);
  gap: 2rem 2.5rem;
  align-items: center;
  padding-bottom: 2rem;
}

.kicker {
  margin: 0 0 0.7rem;
  color: var(--nn-sky);
  font-size: 0.78rem;
  font-weight: 750;
}

.hero-copy h1 {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem 0.85rem;
  margin: 0;
  color: var(--nn-text);
  font-size: clamp(2.4rem, 5vw, 4rem);
  font-weight: 650;
  line-height: 1.05;
}

.hero-copy h1 span {
  display: inline-block;
  animation: rise 0.7s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.hero-copy h1 span:nth-child(1) {
  color: var(--nn-sky);
}

.hero-copy h1 span:nth-child(2) {
  animation-delay: 0.08s;
  color: var(--nn-pink);
}

.hero-copy h1 span:nth-child(3) {
  animation-delay: 0.16s;
}

:global(html.light) .hero-copy h1 span:nth-child(1) {
  color: var(--nn-sky-deep);
}

:global(html.light) .hero-copy h1 span:nth-child(2) {
  color: var(--nn-pink-deep);
}

.flag-bar {
  display: block;
  width: 7.5rem;
  height: 4px;
  margin-top: 0.9rem;
  background: var(--nn-brand);
  border-radius: 999px;
  transform-origin: left center;
  animation: grow 0.7s 0.28s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.lede {
  max-width: 34rem;
  margin: 1rem 0 0;
  font-size: 1.05rem;
  line-height: 1.7;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.7rem;
  margin-top: 1.35rem;
}

.home-btn {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  justify-content: center;
  padding: 0 1.05rem;
  color: var(--nn-text);
  font-size: 0.86rem;
  font-weight: 650;
  text-decoration: none;
  background: transparent;
  border: 1px solid var(--nn-line);
  border-radius: 12px;
  transition: background-color 0.16s ease, transform 0.16s ease;
}

.home-btn:hover {
  background: var(--nn-fill-hover);
  transform: translateY(-1px);
}

.home-btn--primary {
  color: var(--nn-ink);
  background: var(--nn-brand);
  border-color: transparent;
}

.home-btn--primary:hover {
  filter: brightness(1.05);
}

.spotlight {
  display: flex;
  min-width: 0;
  flex-direction: column;
  padding: 1.05rem 1.05rem 1rem;
  color: inherit;
  text-decoration: none;
  background: var(--nn-card);
  border: 1px solid var(--nn-line);
  border-radius: 16px;
  animation: rise 0.75s 0.18s cubic-bezier(0.22, 1, 0.36, 1) both;
}

a.spotlight:hover {
  background: var(--nn-card-hover);
  border-color: var(--nn-line-sky);
}

.spotlight-kicker {
  margin: 0 0 0.75rem;
  color: var(--nn-pink);
  font-size: 0.75rem;
  font-weight: 700;
}

.spotlight header {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.65rem;
}

.spotlight header img,
.spotlight-avatar {
  width: 42px;
  height: 42px;
  flex: 0 0 auto;
  object-fit: cover;
  border-radius: 50%;
}

.spotlight header span {
  display: flex;
  min-width: 0;
  flex-wrap: wrap;
  gap: 0.1rem 0.4rem;
  align-items: baseline;
}

.spotlight header strong {
  color: var(--nn-text);
  font-size: 0.92rem;
}

.spotlight header small,
.spotlight header time,
.spotlight-place {
  color: var(--nn-text-muted);
  font-size: 0.74rem;
}

.spotlight-content {
  display: -webkit-box;
  margin: 0.8rem 0 0;
  overflow: hidden;
  font-size: 0.95rem;
  line-height: 1.65;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
}

.spotlight-cover {
  display: block;
  width: auto;
  max-width: 100%;
  height: auto;
  max-height: 200px;
  margin-top: 0.8rem;
  object-fit: contain;
  background: var(--nn-well);
  border-radius: 12px;
}

.spotlight-place {
  display: inline-flex;
  align-items: center;
  gap: 0.28rem;
  margin-top: 0.75rem;
}

.spotlight--pending {
  display: grid;
  grid-template-columns: 42px minmax(0, 1fr);
  gap: 0.7rem;
  min-height: 148px;
  animation: none;
}

.spotlight-pending-copy {
  display: grid;
  align-content: center;
  gap: 0.5rem;
}

.spotlight-pending-copy > span {
  height: 0.72rem;
}

.spotlight-pending-copy > span:nth-child(1) {
  width: 42%;
}

.spotlight-pending-copy > span:nth-child(2) {
  width: 100%;
}

.spotlight-pending-copy > span:nth-child(3) {
  width: 68%;
}

.spotlight--empty {
  gap: 0.75rem;
  justify-content: center;
  min-height: 160px;
  color: var(--nn-text-muted);
}

.spotlight--empty p {
  margin: 0;
}

.spotlight--empty a {
  color: var(--nn-sky);
  font-size: 0.84rem;
  font-weight: 650;
  text-decoration: none;
}

.rail {
  margin-top: 0.5rem;
}

.rail-head,
.stage-card header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
}

.rail-head h2,
.stage-card h2 {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  margin: 0;
  color: var(--nn-text);
  font-size: 1.05rem;
  font-weight: 650;
}

.dglab-mark {
  display: block;
  width: 28px;
  height: 28px;
  object-fit: cover;
  border-radius: 8px;
}

.dglab-mark--small {
  width: 22px;
  height: 22px;
  border-radius: 6px;
}

.rail-head a {
  color: var(--nn-sky);
  font-size: 0.82rem;
  font-weight: 650;
  text-decoration: none;
}

.rail-window {
  margin-top: 0.8rem;
  overflow: hidden;
  mask-image: linear-gradient(90deg, transparent, #000 6%, #000 94%, transparent);
}

.rail-track {
  display: flex;
  gap: 0.7rem;
  width: max-content;
}

.rail-track--run {
  animation: rail 42s linear infinite;
}

.rail-window:hover .rail-track--run,
.rail-window:focus-within .rail-track--run {
  animation-play-state: paused;
}

.rail-card {
  display: flex;
  width: min(280px, 72vw);
  align-items: center;
  gap: 0.65rem;
  padding: 0.75rem 0.8rem;
  color: inherit;
  text-decoration: none;
  background: var(--nn-card);
  border: 1px solid var(--nn-line);
  border-radius: 14px;
  transition: border-color 0.16s ease, transform 0.16s ease;
}

.rail-card:hover {
  border-color: var(--nn-line-sky);
  transform: translateY(-2px);
}

.rail-card img {
  width: 36px;
  height: 36px;
  flex: 0 0 auto;
  object-fit: cover;
  border-radius: 50%;
}

.rail-card span {
  display: grid;
  min-width: 0;
  gap: 0.15rem;
}

.rail-card strong,
.rail-card em {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rail-card strong {
  color: var(--nn-text);
  font-size: 0.82rem;
  font-style: normal;
  font-weight: 650;
}

.rail-card em {
  color: var(--nn-text-muted);
  font-size: 0.78rem;
  font-style: normal;
}

.stage {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.75rem;
  margin-top: 1.5rem;
}

.stage-card {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 0.85rem;
  padding: 1rem;
  color: inherit;
  text-decoration: none;
  background: var(--nn-card);
  border: 1px solid var(--nn-line);
  border-radius: 16px;
}

.stage--play .stage-card {
  animation: rise 0.7s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.stage--play .stage-card:nth-child(2) {
  animation-delay: 0.08s;
}

.stage--play .stage-card:nth-child(3) {
  animation-delay: 0.16s;
}

.stage-card:hover {
  background: var(--nn-card-hover);
  border-color: var(--nn-line-sky);
}

.stage-card header em {
  color: var(--nn-pink);
  font-size: 0.72rem;
  font-style: normal;
  font-weight: 700;
}

.stage-card header :deep(svg) {
  color: var(--nn-sky);
}

.stage-card > p {
  margin: 0;
  margin-top: auto;
  font-size: 0.86rem;
  line-height: 1.65;
}

.pair,
.heat,
.cos-map {
  min-height: 148px;
  background: var(--nn-well);
  border-radius: 12px;
}

.pair {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.65rem;
  padding: 0.85rem;
}

.pair > span {
  display: grid;
  width: 68px;
  min-height: 68px;
  place-items: center;
  gap: 0.2rem;
  color: var(--nn-text-muted);
  font-size: 0.75rem;
  font-weight: 650;
  background: var(--nn-card);
  border: 1px solid var(--nn-line);
  border-radius: 16px;
  transition: color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}

.pair > span.on {
  color: var(--nn-text);
  border-color: var(--nn-line-sky);
  box-shadow: 0 0 0 4px rgb(91 206 250 / 16%);
}

.pair-line {
  position: relative;
  height: 3px;
  background: var(--nn-line);
  border-radius: 999px;
}

.pair-line i {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  background: var(--nn-brand);
  border-radius: inherit;
  transition: width 0.45s ease;
}

.cos-map,
.heat {
  position: relative;
  overflow: hidden;
}

.cos-map {
  background:
    linear-gradient(rgb(247 251 255 / 6%) 1px, transparent 1px),
    linear-gradient(90deg, rgb(247 251 255 / 6%) 1px, transparent 1px),
    var(--nn-well);
  background-size: 26px 26px, 26px 26px, auto;
}

.cos-dot {
  position: absolute;
  width: 7px;
  height: 7px;
  background: var(--nn-sky);
  border-radius: 50%;
  transform: translate(-50%, -50%);
}

.cos-frame {
  position: absolute;
  width: 52px;
  height: 66px;
  overflow: hidden;
  background:
    linear-gradient(160deg, rgb(91 206 250 / 35%), rgb(245 169 184 / 35%));
  border: 1px solid var(--nn-line-pink);
  border-radius: 8px;
  transform: translate(-50%, -50%) rotate(-7deg);
  transition: transform 0.35s ease;
}

.cos-frame.open {
  z-index: 1;
  transform: translate(-50%, -62%) rotate(0deg) scale(1.14);
}

.cos-frame img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.heat {
  position: relative;
  overflow: hidden;
  background:
    radial-gradient(circle at 50% 55%, rgb(91 206 250 / 18%), transparent 58%),
    linear-gradient(rgb(247 251 255 / 6%) 1px, transparent 1px),
    linear-gradient(90deg, rgb(247 251 255 / 6%) 1px, transparent 1px),
    var(--nn-well);
  background-size: auto, 26px 26px, 26px 26px, auto;
}

.heat span {
  position: absolute;
  background: var(--nn-brand-narrow);
  border-radius: 50%;
  box-shadow: 0 0 0 5px rgb(91 206 250 / 16%);
  transform: translate(-50%, -50%);
  animation: dot-in 0.55s cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(12px);
  }

  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes grow {
  from {
    transform: scaleX(0);
  }

  to {
    transform: scaleX(1);
  }
}

@keyframes rail {
  from {
    transform: translateX(0);
  }

  to {
    transform: translateX(-50%);
  }
}

@keyframes dot-in {
  from {
    opacity: 0;
    transform: translate(-50%, -50%) scale(0.4);
  }

  to {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1);
  }
}

@media (max-width: 900px) {
  .hero,
  .stage {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 720px) {
  .home {
    padding: 1.15rem 1rem 2.5rem;
  }

  .hero-copy h1 {
    font-size: 2.15rem;
  }

  .lede {
    font-size: 0.98rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .hero-copy h1 span,
  .flag-bar,
  .spotlight,
  .rail-track--run,
  .stage--play .stage-card,
  .heat span,
  .home-btn {
    transform: none;
    animation: none;
  }
}
</style>
