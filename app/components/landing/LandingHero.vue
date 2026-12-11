<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import { ArrowRight } from 'lucide-vue-next'
import type { DynamicItem } from '@/api/dynamics'
import type { LandingMedia } from '@/types/landing'
import { accountOf } from '@/utils/landing'
import LandingMediaFrame from '@/components/landing/LandingMediaFrame.vue'

const props = defineProps<{
  gallery: LandingMedia[]
  spotlight: DynamicItem | null
  joinTo: RouteLocationRaw
  publicUserCount: number | null
}>()

const { t } = useI18n()
const { formatNumber } = useLocaleIntl()

/** 海报位标签只存 i18n 键，渲染时翻译，四语言共用同一份组件。 */
const frameLabelKeys = [
  'landing.hero.frames.scene',
  'landing.hero.frames.interests',
  'landing.hero.frames.life'
] as const

const mainFrame = computed(() => props.gallery[0] ?? null)
const topFrame = computed(() => props.gallery[1] ?? null)
const wideFrame = computed(() => props.gallery[2] ?? null)

/** 素材只带 i18n 键，这里统一翻译成当前语言的 alt。 */
const altOf = (media: LandingMedia | null) => (
  media ? t(media.altKey, media.altParams ?? {}) : ''
)

const leadCaption = computed(() => {
  if (!props.spotlight) return ''
  const account = accountOf(props.spotlight)
  return account
    ? t('landing.hero.captionWithAccount', { account })
    : t('landing.hero.caption')
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <section
    class="hero"
    aria-labelledby="home-hero-title"
  >
    <div
      class="hero__glow hero__glow--sky"
      aria-hidden="true"
    />
    <div
      class="hero__glow hero__glow--pink"
      aria-hidden="true"
    />

    <div class="hero__inner">
      <div class="hero__copy">
        <p class="hero__brand">
          <span
            class="hero__brand-bar"
            aria-hidden="true"
          />
          <span class="hero__brand-name">{{ t('common.siteName') }}</span>
          <span
            class="hero__brand-sep"
            aria-hidden="true"
          >/</span>
          <span class="hero__brand-en">{{ t('landing.brand.community') }}</span>
        </p>

        <h1
          id="home-hero-title"
          class="hero__title"
        >
          <span class="hero__line">{{ t('landing.hero.titleLead') }}</span>
          <span class="hero__line hero__line--accent">{{ t('landing.hero.titleAccent') }}</span>
        </h1>

        <p class="hero__lede">
          {{ t('landing.hero.lede') }}
        </p>

        <div class="hero__actions">
          <NuxtLink
            to="/circles"
            class="hero__btn hero__btn--primary"
          >
            {{ t('landing.hero.explore') }}
            <ArrowRight
              :size="17"
              aria-hidden="true"
            />
          </NuxtLink>
          <NuxtLink
            :to="joinTo"
            class="hero__btn hero__btn--ghost"
          >
            {{ t('landing.hero.join') }}
          </NuxtLink>
        </div>

        <p
          v-if="publicUserCount !== null && publicUserCount > 0"
          class="hero__stat"
        >
          <span
            class="hero__stat-dot"
            aria-hidden="true"
          />
          <NuxtLink
            to="/map"
            class="hero__stat-link"
          >
            <strong>{{ formatNumber(publicUserCount) }}</strong>{{ t('landing.stats.publicLocationsSuffix') }}
            <span
              class="hero__stat-arrow"
              aria-hidden="true"
            >↗</span>
          </NuxtLink>
        </p>
      </div>

      <div class="hero__visual">
        <div
          class="collage"
          role="group"
          :aria-label="t('landing.hero.collageLabel')"
        >
          <figure
            class="collage__frame collage__frame--main"
            style="--rot: -1.6deg"
          >
            <LandingMediaFrame
              v-if="mainFrame"
              :src="mainFrame.url"
              :alt="altOf(mainFrame)"
              :video="mainFrame.isVideo"
              eager
              object-position="center 42%"
            />
            <div
              v-else
              class="collage__poster collage__poster--a"
              aria-hidden="true"
            >
              <span class="collage__poster-mark">01</span>
              <span class="collage__poster-label">{{ t(frameLabelKeys[0]) }}</span>
            </div>
            <figcaption
              v-if="leadCaption"
              class="collage__caption"
            >
              {{ leadCaption }}
            </figcaption>
          </figure>

          <figure
            class="collage__frame collage__frame--top"
            style="--rot: 1.8deg"
          >
            <LandingMediaFrame
              v-if="topFrame"
              :src="topFrame.url"
              :alt="altOf(topFrame)"
              :video="topFrame.isVideo"
            />
            <div
              v-else
              class="collage__poster collage__poster--b"
              aria-hidden="true"
            >
              <span class="collage__poster-mark">02</span>
              <span class="collage__poster-label">{{ t(frameLabelKeys[1]) }}</span>
            </div>
          </figure>

          <figure
            class="collage__frame collage__frame--wide"
            style="--rot: -1deg"
          >
            <LandingMediaFrame
              v-if="wideFrame"
              :src="wideFrame.url"
              :alt="altOf(wideFrame)"
              :video="wideFrame.isVideo"
            />
            <div
              v-else
              class="collage__poster collage__poster--c"
              aria-hidden="true"
            >
              <span class="collage__poster-mark">03</span>
              <span class="collage__poster-label">{{ t(frameLabelKeys[2]) }}</span>
            </div>
          </figure>
        </div>

        <p
          v-if="gallery.length"
          class="hero__visual-note"
        >
          <span
            class="hero__visual-dot"
            aria-hidden="true"
          />
          {{ t('landing.hero.visualNote') }}
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hero {
  --lp-title-gradient: linear-gradient(100deg, #74d9ff 0%, #eefaff 44%, #f5a9b8 100%);

  position: relative;
  overflow: clip;
  padding: clamp(2.25rem, 5vw, 4.25rem) 0 clamp(3.25rem, 6.5vw, 5.75rem);
}

.hero__inner {
  display: grid;
  position: relative;
  z-index: 1;
  width: min(100%, var(--lp-max, 1240px));
  grid-template-columns: minmax(0, 1.04fr) minmax(0, 0.96fr);
  align-items: center;
  gap: clamp(2.25rem, 4.6vw, 4.5rem);
  margin: 0 auto;
  padding: 0 var(--lp-gutter, 2rem);
}

.hero__glow {
  position: absolute;
  pointer-events: none;
  border-radius: 50%;
}

.hero__glow--sky {
  top: -30%;
  right: -10%;
  width: min(52rem, 58vw);
  aspect-ratio: 1;
  background: radial-gradient(circle, rgb(91 206 250 / 15%), transparent 64%);
}

.hero__glow--pink {
  bottom: -40%;
  left: -12%;
  width: min(34rem, 40vw);
  aspect-ratio: 1;
  background: radial-gradient(circle, rgb(245 169 184 / 12%), transparent 66%);
}

.hero__copy {
  min-width: 0;
}

.hero__brand {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0;
  color: var(--nn-text-muted);
  font-size: 0.74rem;
  font-weight: 650;
  letter-spacing: 0.12em;
}

.hero__brand-bar {
  width: 26px;
  height: 2px;
  background: var(--nn-brand-narrow);
  border-radius: 999px;
}

.hero__brand-name {
  color: var(--nn-text-soft);
}

.hero__brand-sep {
  opacity: 0.5;
}

.hero__brand-en {
  font-family: var(--lp-mono, ui-monospace, "SFMono-Regular", "Cascadia Mono", monospace);
  font-size: 0.64rem;
  letter-spacing: 0.24em;
}

.hero__title {
  display: grid;
  gap: 0.06em;
  margin: clamp(0.9rem, 1.8vw, 1.5rem) 0 0;
  color: var(--nn-text);
  font-size: clamp(2.7rem, 4.5vw, 4.35rem);
  font-weight: 760;
  line-height: 1.08;
  letter-spacing: -0.035em;
}

.hero__line {
  display: block;
  width: fit-content;
}

.hero__line--accent {
  padding-bottom: 0.06em;
  color: var(--nn-pink);
}

@supports ((-webkit-background-clip: text) or (background-clip: text)) {
  .hero__line--accent {
    background: var(--lp-title-gradient);
    background-clip: text;
    -webkit-background-clip: text;
    color: transparent;
  }
}

.hero__lede {
  max-width: 31rem;
  margin: clamp(1rem, 2vw, 1.45rem) 0 0;
  color: var(--nn-text-soft);
  font-size: clamp(0.98rem, 1.15vw, 1.08rem);
  line-height: 1.85;
}

.hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.7rem;
  margin-top: clamp(1.5rem, 2.6vw, 2.1rem);
}

.hero__btn {
  display: inline-flex;
  min-height: 48px;
  flex: 0 1 auto;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 0 1.35rem;
  font-size: 0.88rem;
  font-weight: 700;
  text-decoration: none;
  border-radius: 999px;
  transition:
    transform 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    filter 0.2s ease;
}

.hero__btn--primary {
  color: var(--nn-ink);
  background: var(--nn-brand);
  box-shadow: 0 10px 26px rgb(2 8 20 / 22%);
}

.hero__btn--primary:hover {
  filter: brightness(1.06);
  transform: translateY(-2px);
}

.hero__btn--primary:active {
  transform: scale(0.97);
}

.hero__btn--ghost {
  color: var(--nn-text);
  background: transparent;
  border: 1px solid var(--nn-line);
}

.hero__btn--ghost:hover {
  background: var(--nn-fill);
  border-color: var(--nn-line-sky);
  transform: translateY(-2px);
}

.hero__btn--ghost:active {
  transform: scale(0.97);
}

.hero__stat {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: clamp(1.15rem, 2vw, 1.6rem) 0 0;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
}

.hero__stat-dot {
  width: 6px;
  height: 6px;
  flex: 0 0 auto;
  background: var(--nn-sky);
  border-radius: 50%;
  box-shadow: 0 0 0 4px rgb(91 206 250 / 12%);
}

.hero__stat-link {
  display: inline-flex;
  align-items: baseline;
  gap: 0.28rem;
  color: var(--nn-text-soft);
  text-decoration: none;
}

.hero__stat-link strong {
  color: var(--nn-text);
  font-size: 0.92rem;
  font-variant-numeric: tabular-nums;
}

.hero__stat-link:hover {
  color: var(--nn-sky);
}

.hero__stat-arrow {
  font-size: 0.76rem;
  opacity: 0.7;
}

.hero__visual {
  min-width: 0;
}

.collage {
  position: relative;
  width: 100%;
  aspect-ratio: 1 / 1.03;
}

.collage__frame {
  position: absolute;
  margin: 0;
  overflow: hidden;
  background: var(--nn-well);
  border: 1px solid var(--nn-line);
  border-radius: clamp(14px, 1.4vw, 20px);
  transform: rotate(var(--rot, 0deg));
  transform-origin: center;
}

.collage__frame::after {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 1;
  background:
    radial-gradient(circle at 26% 18%, rgb(91 206 250 / 14%), transparent 58%),
    linear-gradient(160deg, rgb(245 169 184 / 9%), transparent 48%);
  opacity: 0;
  transition: opacity 0.5s ease;
  pointer-events: none;
}

.collage__frame--main {
  top: 6%;
  left: 0;
  z-index: 2;
  width: 56%;
  aspect-ratio: 3 / 4;
  box-shadow: 0 22px 54px rgb(2 6 18 / 26%);
}

.collage__frame--top {
  top: 0;
  right: 0;
  z-index: 1;
  width: 38%;
  aspect-ratio: 1 / 1;
}

.collage__frame--wide {
  right: 0;
  bottom: 7%;
  z-index: 3;
  width: 45%;
  aspect-ratio: 4 / 3;
  box-shadow: 0 18px 44px rgb(2 6 18 / 22%);
}

.collage__poster {
  display: flex;
  position: absolute;
  inset: 0;
  flex-direction: column;
  justify-content: space-between;
  padding: clamp(0.8rem, 1.4vw, 1.15rem);
  color: #f7fbff;
}

.collage__poster::before {
  content: "";
  position: absolute;
  inset: 0;
  background:
    repeating-linear-gradient(135deg, rgb(255 255 255 / 7%) 0 1px, transparent 1px 9px);
  opacity: 0.5;
}

.collage__poster--a {
  background:
    radial-gradient(circle at 30% 20%, rgb(255 255 255 / 22%), transparent 52%),
    linear-gradient(150deg, #2b6a92, #5bcefa 58%, #f5a9b8);
}

.collage__poster--b {
  background:
    radial-gradient(circle at 72% 24%, rgb(255 255 255 / 24%), transparent 54%),
    linear-gradient(160deg, #7f4a5c, #f5a9b8 46%, #5bcefa);
}

.collage__poster--c {
  background:
    radial-gradient(circle at 50% 84%, rgb(255 255 255 / 18%), transparent 58%),
    linear-gradient(120deg, #24405f, #5bcefa 84%, #9be6ff);
}

.collage__poster-mark {
  position: relative;
  z-index: 1;
  font-family: var(--lp-mono, ui-monospace, "SFMono-Regular", "Cascadia Mono", monospace);
  font-size: clamp(1.4rem, 2.6vw, 2.2rem);
  font-weight: 300;
  letter-spacing: 0.08em;
  opacity: 0.78;
}

.collage__poster-label {
  position: relative;
  z-index: 1;
  font-size: 0.7rem;
  font-weight: 650;
  letter-spacing: 0.22em;
  opacity: 0.9;
}

.collage__caption {
  position: absolute;
  bottom: 0.7rem;
  left: 0.7rem;
  z-index: 2;
  max-width: calc(100% - 1.4rem);
  padding: 0.3rem 0.62rem;
  overflow: hidden;
  color: #f7fbff;
  font-size: 0.66rem;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
  background: rgb(2 8 20 / 52%);
  border: 1px solid rgb(247 251 255 / 16%);
  border-radius: 999px;
}

.hero__visual-note {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.45rem;
  margin: 0.9rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.72rem;
  letter-spacing: 0.04em;
}

.hero__visual-dot {
  width: 5px;
  height: 5px;
  background: var(--nn-pink);
  border-radius: 50%;
}

@media (hover: hover) and (pointer: fine) {
  .collage__frame {
    transition:
      transform 0.5s var(--lp-ease, cubic-bezier(0.22, 1, 0.36, 1)),
      border-color 0.45s ease,
      box-shadow 0.5s ease;
  }

  .collage:hover .collage__frame:not(:hover) {
    transform: rotate(var(--rot, 0deg)) scale(0.99);
  }

  .collage__frame:hover {
    z-index: 5;
    border-color: color-mix(in srgb, var(--nn-sky) 48%, transparent);
    box-shadow: 0 26px 60px rgb(2 6 18 / 30%);
    transform: rotate(var(--rot, 0deg)) translateY(-6px) scale(1.012);
  }

  .collage__frame:hover::after {
    opacity: 1;
  }

  .collage__frame:hover :deep(.lp-media__img) {
    transform: scale(1.04);
  }
}

@media (prefers-reduced-motion: no-preference) {
  .hero__brand,
  .hero__title,
  .hero__lede,
  .hero__actions,
  .hero__stat {
    opacity: 0;
    animation: hero-rise 0.62s var(--lp-ease, cubic-bezier(0.22, 1, 0.36, 1)) both;
  }

  .hero__brand {
    animation-delay: 0.04s;
  }

  .hero__title {
    animation-delay: 0.12s;
  }

  .hero__lede {
    animation-delay: 0.22s;
  }

  .hero__actions {
    animation-delay: 0.3s;
  }

  .hero__stat {
    animation-delay: 0.38s;
  }

  .collage__frame {
    opacity: 0;
    animation: collage-in 0.72s var(--lp-ease, cubic-bezier(0.22, 1, 0.36, 1)) both;
  }

  .collage__frame--main {
    animation-delay: 0.16s;
  }

  .collage__frame--top {
    animation-delay: 0.24s;
  }

  .collage__frame--wide {
    animation-delay: 0.32s;
  }
}

@keyframes hero-rise {
  from {
    opacity: 0;
    translate: 0 16px;
  }

  to {
    opacity: 1;
    translate: 0 0;
  }
}

@keyframes collage-in {
  from {
    opacity: 0;
    translate: 0 18px;
  }

  to {
    opacity: 1;
    translate: 0 0;
  }
}

@media (max-width: 1024px) {
  .hero__inner {
    grid-template-columns: minmax(0, 1fr);
    gap: clamp(2.5rem, 6vw, 3.5rem);
  }

  .hero__visual {
    width: min(100%, 620px);
    margin: 0 auto;
  }

  .hero__lede {
    max-width: 38rem;
  }
}

@media (max-width: 640px) {
  .hero {
    padding-top: 1.9rem;
    padding-bottom: 2.75rem;
  }

  .hero__inner {
    gap: 2.1rem;
  }

  .hero__brand {
    font-size: 0.7rem;
  }

  .hero__title {
    font-size: clamp(2.32rem, 9.4vw, 3rem);
    line-height: 1.12;
  }

  .hero__lede {
    font-size: 0.95rem;
    line-height: 1.8;
  }

  .hero__actions {
    gap: 0.55rem;
    margin-top: 1.35rem;
  }

  .hero__btn {
    min-height: 46px;
    flex: 1 1 0;
    padding: 0 0.9rem;
    font-size: 0.84rem;
  }

  .hero__stat {
    margin-top: 1rem;
  }

  .collage {
    aspect-ratio: 1 / 0.98;
  }

  .collage__frame--main {
    width: 57%;
  }

  .collage__frame--top {
    width: 40%;
  }

  .collage__frame--wide {
    width: 46%;
  }

  .hero__visual-note {
    justify-content: flex-start;
    margin-top: 0.8rem;
    font-size: 0.7rem;
  }
}

@media (max-width: 380px) {
  .hero__btn {
    flex: 1 1 100%;
  }

  .hero__stat {
    font-size: 0.74rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .collage__frame {
    transition:
      border-color 0.2s ease,
      box-shadow 0.2s ease;
  }

  .collage__frame::after {
    transition: none;
  }

  .collage:hover .collage__frame:not(:hover),
  .collage__frame:hover {
    transform: rotate(var(--rot, 0deg));
  }

  .collage__frame:hover :deep(.lp-media__img) {
    transform: none;
  }

  .hero__btn {
    transition: none;
  }
}

:global(html.light .hero) {
  --lp-title-gradient: linear-gradient(100deg, #1b7fae 0%, #245c77 42%, #ad5f72 100%);
}

:global(html.light .hero__glow--sky) {
  background: radial-gradient(circle, rgb(31 143 191 / 10%), transparent 64%);
}

:global(html.light .hero__glow--pink) {
  background: radial-gradient(circle, rgb(201 120 138 / 9%), transparent 66%);
}
</style>
