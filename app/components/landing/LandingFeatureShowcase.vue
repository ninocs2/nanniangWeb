<script setup lang="ts">
import { ArrowRight } from 'lucide-vue-next'
import type { InterestCircle } from '@/api/interestCircles'
import type { HeatDot, LandingMedia } from '@/types/landing'
import LandingMediaFrame from '@/components/landing/LandingMediaFrame.vue'

const props = defineProps<{
  gallery: LandingMedia[]
  circles: InterestCircle[]
  heatDots: HeatDot[]
  publicUserCount: number | null
}>()

const { t } = useI18n()
const { formatNumber } = useLocaleIntl()

/** 没有真实圈子时的兜底兴趣类型，同样只存 i18n 键。 */
const FALLBACK_INTEREST_KEYS = [
  'landing.showcase.fallbackInterests.kigurumi',
  'landing.showcase.fallbackInterests.vrchat',
  'landing.showcase.fallbackInterests.cosplay',
  'landing.showcase.fallbackInterests.photography',
  'landing.showcase.fallbackInterests.gaming',
  'landing.showcase.fallbackInterests.music'
]

const momentPrimary = computed(() => props.gallery[3] ?? props.gallery[0] ?? null)
const momentSecondary = computed(() => {
  const candidate = props.gallery[4] ?? props.gallery[1] ?? null
  if (!candidate) return null
  return candidate.url === momentPrimary.value?.url ? null : candidate
})

const stripDots = computed(() => props.heatDots.slice(0, 26))

/** 素材只带 i18n 键，这里统一翻译成当前语言的 alt。 */
const altOf = (media: LandingMedia | null | undefined, fallbackKey: string) => (
  media ? t(media.altKey, media.altParams ?? {}) : t(fallbackKey)
)

/** 圈子图片优先用运营配置的真实背景图，不足时回落到公开动态素材。 */
const circleVisuals = computed<LandingMedia[]>(() => {
  const images: LandingMedia[] = []
  const seen = new Set<string>()

  for (const circle of props.circles) {
    const backgrounds = Array.isArray(circle.backgroundImages) ? circle.backgroundImages : []
    for (const raw of backgrounds) {
      const url = typeof raw === 'string' ? raw.trim() : ''
      if (!url || seen.has(url)) continue
      seen.add(url)
      images.push({
        url,
        altKey: 'landing.media.circleImageAlt',
        altParams: { name: circle.name },
        isVideo: false,
        ratio: null
      })
      if (images.length >= 2) return images
    }
  }

  for (const fallback of [props.gallery[5], props.gallery[2], props.gallery[4]]) {
    if (!fallback || seen.has(fallback.url)) continue
    images.push(fallback)
    if (images.length >= 2) break
  }

  return images
})

/** 只展示真实圈子名称，没有数据时使用产品介绍里的兴趣类型。 */
const circleNames = computed(() => {
  const names = props.circles
    .map(circle => (typeof circle.name === 'string' ? circle.name.trim() : ''))
    .filter(Boolean)
  const unique = [...new Set(names)].slice(0, 6)
  return unique.length ? unique : FALLBACK_INTEREST_KEYS.map(key => t(key))
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <section
    class="showcase"
    aria-labelledby="home-showcase-title"
  >
    <div class="showcase__inner">
      <header class="showcase__head">
        <p
          class="showcase__eyebrow"
          data-reveal
        >
          <span class="showcase__index">02</span>
          <span class="showcase__eyebrow-line" />
          <span>{{ t('landing.showcase.eyebrow') }}</span>
        </p>
        <div class="showcase__title-row">
          <h2
            id="home-showcase-title"
            data-reveal
            style="--reveal-delay: 60ms"
          >
            {{ t('landing.showcase.title') }}
          </h2>
          <p
            class="showcase__hint"
            data-reveal
            style="--reveal-delay: 120ms"
          >
            {{ t('landing.showcase.hint') }}
          </p>
        </div>
      </header>

      <article class="feature feature--moments">
        <div
          class="feature__copy"
          data-reveal
        >
          <p class="feature__index">
            <span>01</span>
            {{ t('landing.showcase.features.moments.label') }}
          </p>
          <h3>{{ t('landing.showcase.features.moments.title') }}</h3>
          <p class="feature__desc">
            {{ t('landing.showcase.features.moments.description') }}
          </p>
          <NuxtLink
            to="/dynamics"
            class="feature__link"
          >
            {{ t('landing.showcase.features.moments.link') }}
            <ArrowRight
              :size="15"
              aria-hidden="true"
            />
          </NuxtLink>
        </div>

        <div
          class="feature__stage feature__stage--moments"
          data-reveal
          style="--reveal-delay: 110ms"
        >
          <figure class="shot shot--primary">
            <LandingMediaFrame
              :src="momentPrimary?.url"
              :alt="altOf(momentPrimary, 'landing.media.imageAlt')"
              :video="momentPrimary?.isVideo ?? false"
            />
          </figure>
          <figure class="shot shot--secondary">
            <LandingMediaFrame
              :src="momentSecondary?.url"
              :alt="altOf(momentSecondary, 'landing.media.imageAlt')"
              :video="momentSecondary?.isVideo ?? false"
            />
          </figure>
        </div>
      </article>

      <article class="feature feature--circles">
        <div
          class="feature__stage feature__stage--circles"
          data-reveal
          style="--reveal-delay: 110ms"
        >
          <div class="circle-photos">
            <figure class="circle-shot circle-shot--a">
              <LandingMediaFrame
                :src="circleVisuals[0]?.url"
                :alt="altOf(circleVisuals[0], 'landing.media.circleImageFallbackAlt')"
              />
            </figure>
            <figure class="circle-shot circle-shot--b">
              <LandingMediaFrame
                :src="circleVisuals[1]?.url"
                :alt="altOf(circleVisuals[1], 'landing.media.circleImageFallbackAlt')"
              />
            </figure>
          </div>
          <ul class="circle-tags">
            <li
              v-for="name in circleNames"
              :key="name"
            >
              {{ name }}
            </li>
          </ul>
        </div>

        <div
          class="feature__copy"
          data-reveal
        >
          <p class="feature__index">
            <span>02</span>
            {{ t('landing.showcase.features.circles.label') }}
          </p>
          <h3>{{ t('landing.showcase.features.circles.title') }}</h3>
          <p class="feature__desc">
            {{ t('landing.showcase.features.circles.description') }}
          </p>
          <NuxtLink
            to="/circles"
            class="feature__link"
          >
            {{ t('landing.showcase.features.circles.link') }}
            <ArrowRight
              :size="15"
              aria-hidden="true"
            />
          </NuxtLink>
        </div>
      </article>

      <article class="feature feature--atlas">
        <div
          class="feature__copy"
          data-reveal
        >
          <p class="feature__index">
            <span>03</span>
            {{ t('landing.showcase.features.atlas.label') }}
          </p>
          <h3>{{ t('landing.showcase.features.atlas.title') }}</h3>
          <p class="feature__desc">
            {{ t('landing.showcase.features.atlas.description') }}
          </p>
          <NuxtLink
            to="/map"
            class="feature__link"
          >
            {{ t('landing.showcase.features.atlas.link') }}
            <ArrowRight
              :size="15"
              aria-hidden="true"
            />
          </NuxtLink>
        </div>

        <div
          class="atlas-preview"
          data-reveal
          style="--reveal-delay: 110ms"
        >
          <div
            class="atlas-strip"
            :class="{ 'is-active': stripDots.length }"
            aria-hidden="true"
          >
            <span
              v-for="(dot, index) in stripDots"
              :key="dot.key"
              class="atlas-strip__dot"
              :style="{
                left: `${dot.x}%`,
                top: `${dot.y}%`,
                width: `${dot.size}px`,
                height: `${dot.size}px`,
                animationDelay: `${Math.min(index, 16) * 35}ms`
              }"
            />
            <span class="atlas-strip__label">{{ t('landing.showcase.features.atlas.gridLabel') }}</span>
            <span class="atlas-strip__frame" />
          </div>

          <p class="atlas-preview__meta">
            <template v-if="publicUserCount !== null && publicUserCount > 0">
              <strong>{{ formatNumber(publicUserCount) }}</strong>{{ t('landing.stats.publicLocationsSuffix') }}
            </template>
            <template v-else-if="publicUserCount === 0">
              {{ t('landing.stats.none') }}
            </template>
            <template v-else>
              {{ t('landing.stats.aggregatedOnly') }}
            </template>
            <span class="atlas-preview__privacy">{{ t('landing.stats.privacyNote') }}</span>
          </p>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped>
.showcase {
  padding: clamp(3.5rem, 7.5vw, 6.75rem) 0;
}

.showcase__inner {
  width: min(100%, var(--lp-max, 1240px));
  margin: 0 auto;
  padding: 0 var(--lp-gutter, 2rem);
}

.showcase__head {
  margin-bottom: clamp(1rem, 2.5vw, 2rem);
}

.showcase__eyebrow {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  margin: 0;
  color: var(--nn-text-muted);
  font-family: var(--lp-mono, ui-monospace, "SFMono-Regular", "Cascadia Mono", monospace);
  font-size: 0.68rem;
  font-weight: 600;
  letter-spacing: 0.16em;
}

.showcase__index {
  color: var(--nn-sky);
}

.showcase__eyebrow-line {
  width: 28px;
  height: 1px;
  background: var(--nn-line-sky);
}

.showcase__title-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1.25rem;
  margin-top: clamp(0.85rem, 1.6vw, 1.25rem);
}

.showcase__title-row h2 {
  margin: 0;
  color: var(--nn-text);
  font-size: clamp(1.8rem, 3.1vw, 2.85rem);
  font-weight: 740;
  line-height: 1.3;
  letter-spacing: -0.028em;
}

.showcase__hint {
  flex: 0 0 auto;
  margin: 0 0 0.35rem;
  color: var(--nn-text-muted);
  font-size: 0.76rem;
  letter-spacing: 0.18em;
}

.feature {
  display: grid;
  grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr);
  align-items: center;
  gap: clamp(2rem, 4.6vw, 4.5rem);
  padding: clamp(2rem, 4vw, 3.4rem) 0;
  border-top: 1px solid var(--nn-line);
}

.feature:first-of-type {
  border-top: 0;
  padding-top: clamp(1.4rem, 2.6vw, 2.2rem);
}

.feature--circles {
  grid-template-columns: minmax(0, 1.08fr) minmax(0, 0.92fr);
}

.feature--atlas {
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
  gap: clamp(1.75rem, 3.5vw, 3.5rem);
  margin-top: clamp(1.25rem, 3vw, 2.25rem);
  padding: clamp(1.5rem, 3vw, 2.5rem);
  background: color-mix(in srgb, var(--nn-well) 76%, transparent);
  border: 1px solid var(--nn-line);
  border-radius: 22px;
}

.feature__copy {
  min-width: 0;
}

.feature__index {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin: 0;
  color: var(--nn-text-muted);
  font-family: var(--lp-mono, ui-monospace, "SFMono-Regular", "Cascadia Mono", monospace);
  font-size: 0.66rem;
  font-weight: 600;
  letter-spacing: 0.14em;
}

.feature__index span {
  color: var(--nn-pink);
}

.feature__copy h3 {
  margin: clamp(0.75rem, 1.4vw, 1.05rem) 0 0;
  color: var(--nn-text);
  font-size: clamp(1.32rem, 2.05vw, 1.86rem);
  font-weight: 720;
  line-height: 1.42;
  letter-spacing: -0.02em;
}

.feature__desc {
  max-width: 30rem;
  margin: clamp(0.65rem, 1.2vw, 0.95rem) 0 0;
  color: var(--nn-text-soft);
  font-size: 0.93rem;
  line-height: 1.85;
}

.feature__link {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  margin-top: clamp(1.1rem, 2vw, 1.5rem);
  padding-bottom: 0.28rem;
  color: var(--nn-text);
  font-size: 0.84rem;
  font-weight: 650;
  text-decoration: none;
  border-bottom: 1px solid var(--nn-line);
  transition:
    color 0.2s ease,
    border-color 0.2s ease;
}

.feature__link :deep(svg) {
  transition: transform 0.2s ease;
}

.feature__link:hover {
  color: var(--nn-sky);
  border-color: var(--nn-line-sky);
}

.feature__link:hover :deep(svg) {
  transform: translateX(3px);
}

.feature__link:active {
  transform: scale(0.98);
}

.feature__stage {
  position: relative;
  min-width: 0;
}

.feature__stage--moments {
  aspect-ratio: 1.16 / 1;
}

.shot,
.circle-shot {
  position: absolute;
  margin: 0;
  overflow: hidden;
  background: var(--nn-well);
  border: 1px solid var(--nn-line);
  border-radius: clamp(14px, 1.4vw, 18px);
}

.shot--primary {
  top: 0;
  left: 0;
  width: 62%;
  aspect-ratio: 4 / 5;
}

.shot--secondary {
  right: 0;
  bottom: 4%;
  width: 42%;
  aspect-ratio: 1 / 1;
  box-shadow: 0 18px 44px rgb(2 6 18 / 24%);
}

.feature__stage--circles {
  display: grid;
  gap: 1.1rem;
}

.circle-photos {
  position: relative;
  aspect-ratio: 1.4 / 1;
}

.circle-shot--a {
  top: 0;
  left: 0;
  width: 58%;
  aspect-ratio: 5 / 6;
  transform: rotate(-1.4deg);
}

.circle-shot--b {
  right: 0;
  bottom: 0;
  width: 44%;
  aspect-ratio: 1 / 1;
  transform: rotate(1.6deg);
  box-shadow: 0 18px 44px rgb(2 6 18 / 24%);
}

.circle-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.circle-tags li {
  padding: 0.3rem 0.66rem;
  color: var(--nn-text-soft);
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
  border-radius: 999px;
}

.atlas-preview {
  min-width: 0;
}

.atlas-strip {
  position: relative;
  overflow: hidden;
  aspect-ratio: 16 / 9;
  background:
    radial-gradient(circle at 58% 46%, rgb(91 206 250 / 16%), transparent 62%),
    linear-gradient(rgb(247 251 255 / 7%) 1px, transparent 1px),
    linear-gradient(90deg, rgb(247 251 255 / 7%) 1px, transparent 1px),
    #060b16;
  background-size: auto, 28px 28px, 28px 28px, auto;
  border: 1px solid rgb(247 251 255 / 9%);
  border-radius: 16px;
}

.atlas-strip__frame {
  position: absolute;
  inset: 0.7rem;
  border: 1px solid rgb(247 251 255 / 7%);
  border-radius: 10px;
  pointer-events: none;
}

.atlas-strip__dot {
  position: absolute;
  background: var(--nn-brand-narrow);
  border-radius: 50%;
  box-shadow: 0 0 0 4px rgb(91 206 250 / 12%);
  transform: translate(-50%, -50%);
}

.atlas-strip__label {
  position: absolute;
  right: 0.9rem;
  bottom: 0.7rem;
  color: rgb(247 251 255 / 46%);
  font-family: var(--lp-mono, ui-monospace, "SFMono-Regular", "Cascadia Mono", monospace);
  font-size: 0.58rem;
  letter-spacing: 0.2em;
}

.atlas-preview__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.4rem;
  margin: 0.8rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
}

.atlas-preview__meta strong {
  color: var(--nn-text);
  font-size: 1.1rem;
  font-variant-numeric: tabular-nums;
}

.atlas-preview__privacy {
  margin-left: auto;
  color: var(--nn-text-muted);
  font-size: 0.68rem;
}

@media (hover: hover) and (pointer: fine) {
  .shot--secondary,
  .circle-shot--b {
    transition: transform 0.3s var(--lp-ease, cubic-bezier(0.22, 1, 0.36, 1));
  }

  .shot--secondary:hover {
    transform: translateY(-3px);
  }

  .circle-shot--b:hover {
    transform: rotate(1.6deg) translateY(-3px);
  }
}

@media (prefers-reduced-motion: no-preference) {
  .atlas-strip.is-active .atlas-strip__dot {
    animation: atlas-dot-in 0.55s var(--lp-ease, cubic-bezier(0.22, 1, 0.36, 1)) var(--dot-delay, 0ms) both;
  }
}

@keyframes atlas-dot-in {
  from {
    opacity: 0;
    scale: 0.5;
  }

  to {
    opacity: 1;
    scale: 1;
  }
}

@media (max-width: 1024px) {
  .feature,
  .feature--circles,
  .feature--atlas {
    grid-template-columns: minmax(0, 1fr);
    gap: 1.9rem;
  }

  .feature__stage--moments {
    width: min(100%, 620px);
    margin: 0 auto;
  }

  .feature--circles .feature__copy {
    order: -1;
  }

  .feature__desc {
    max-width: 42rem;
  }
}

@media (max-width: 640px) {
  .showcase {
    padding: 3rem 0;
  }

  .showcase__title-row {
    align-items: flex-start;
    flex-direction: column;
    gap: 0.55rem;
  }

  .showcase__title-row h2 {
    font-size: clamp(1.6rem, 7.4vw, 2.1rem);
    line-height: 1.36;
  }

  .showcase__hint {
    margin: 0;
    font-size: 0.7rem;
  }

  .feature {
    padding: 1.75rem 0;
  }

  .feature:first-of-type {
    padding-top: 1.1rem;
  }

  .feature--atlas {
    margin-top: 0.75rem;
    padding: 1.15rem;
    border-radius: 18px;
  }

  .feature__copy h3 {
    font-size: 1.3rem;
    line-height: 1.45;
  }

  .feature__desc {
    font-size: 0.9rem;
    line-height: 1.8;
  }

  .feature__stage--moments {
    aspect-ratio: 1.08 / 1;
  }

  .shot--primary {
    width: 64%;
  }

  .shot--secondary {
    width: 43%;
    bottom: 2%;
  }

  .circle-photos {
    aspect-ratio: 1.3 / 1;
  }

  .circle-shot--a {
    width: 60%;
  }

  .circle-shot--b {
    width: 46%;
  }

  .circle-tags li {
    font-size: 0.68rem;
  }

  .atlas-strip {
    aspect-ratio: 4 / 3;
  }

  .atlas-preview__meta {
    font-size: 0.74rem;
  }

  .atlas-preview__privacy {
    margin-left: 0;
    width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .atlas-strip__dot {
    animation: none;
  }

  .shot,
  .circle-shot,
  .feature__link {
    transition: none;
  }
}

:global(html.light .feature--atlas) {
  background: color-mix(in srgb, var(--nn-well) 70%, #ffffff);
}

:global(html.light .shot--secondary),
:global(html.light .circle-shot--b) {
  box-shadow: 0 18px 44px rgb(20 24 36 / 12%);
}
</style>
