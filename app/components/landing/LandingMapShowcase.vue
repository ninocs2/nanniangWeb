<script setup lang="ts">
import { ArrowUpRight } from 'lucide-vue-next'
import type { HeatDot } from '@/types/landing'

const props = defineProps<{
  dots: HeatDot[]
  publicUserCount: number | null
}>()

const { t } = useI18n()
const { formatNumber } = useLocaleIntl()

const hasCount = computed(() => (
  typeof props.publicUserCount === 'number' && props.publicUserCount > 0
))
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <section
    class="atlas"
    aria-labelledby="home-atlas-title"
  >
    <div class="atlas__inner">
      <div class="atlas__panel">
        <div
          class="atlas__copy"
          data-reveal
        >
          <p class="atlas__eyebrow">
            <span class="atlas__index">05</span>
            <span class="atlas__eyebrow-line" />
            <span>{{ t('landing.atlas.eyebrow') }}</span>
          </p>

          <h2 id="home-atlas-title">
            {{ t('landing.atlas.title') }}
          </h2>

          <p class="atlas__desc">
            {{ t('landing.atlas.description') }}
          </p>

          <p class="atlas__stat">
            <template v-if="hasCount">
              <strong>{{ formatNumber(publicUserCount ?? 0) }}</strong>
              <span>{{ t('landing.stats.peopleSharedLabel') }}</span>
            </template>
            <template v-else-if="publicUserCount === 0">
              <span>{{ t('landing.stats.none') }}</span>
            </template>
            <template v-else>
              <span>{{ t('landing.stats.aggregatedOnly') }}</span>
            </template>
          </p>

          <NuxtLink
            to="/map"
            class="atlas__cta"
          >
            {{ t('landing.atlas.cta') }}
            <ArrowUpRight
              :size="16"
              aria-hidden="true"
            />
          </NuxtLink>
        </div>

        <div class="atlas__stage">
          <div
            class="atlas__canvas"
            data-reveal
            style="--reveal-delay: 120ms"
          >
            <span
              class="atlas__grid"
              aria-hidden="true"
            />
            <span
              class="atlas__glow"
              aria-hidden="true"
            />
            <span
              class="atlas__corner atlas__corner--tl"
              aria-hidden="true"
            />
            <span
              class="atlas__corner atlas__corner--tr"
              aria-hidden="true"
            />
            <span
              class="atlas__corner atlas__corner--bl"
              aria-hidden="true"
            />
            <span
              class="atlas__corner atlas__corner--br"
              aria-hidden="true"
            />

            <span
              v-for="(dot, index) in dots"
              :key="dot.key"
              class="atlas__dot"
              :style="{
                left: `${dot.x}%`,
                top: `${dot.y}%`,
                width: `${dot.size}px`,
                height: `${dot.size}px`,
                animationDelay: `${Math.min(index, 20) * 34}ms`
              }"
            />

            <p
              v-if="!dots.length"
              class="atlas__empty"
            >
              {{ t('landing.atlas.empty') }}
            </p>

            <span class="atlas__label">{{ t('landing.atlas.viewLabel') }}</span>
          </div>

          <div class="atlas__legend">
            <span class="atlas__legend-item">
              <span
                class="atlas__legend-dot"
                aria-hidden="true"
              />
              {{ t('landing.atlas.legend') }}
            </span>
            <span class="atlas__legend-item atlas__legend-item--muted">
              {{ t('landing.atlas.legendMuted') }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.atlas {
  padding: clamp(3.5rem, 7vw, 6.5rem) 0;
}

.atlas__inner {
  width: min(100%, var(--lp-max, 1240px));
  margin: 0 auto;
  padding: 0 var(--lp-gutter, 2rem);
}

.atlas__panel {
  display: grid;
  grid-template-columns: minmax(0, 0.82fr) minmax(0, 1.18fr);
  align-items: center;
  gap: clamp(1.75rem, 4vw, 3.5rem);
  padding: clamp(1.4rem, 3vw, 2.75rem);
  background: var(--nn-card);
  border: 1px solid var(--nn-line);
  border-radius: 24px;
}

.atlas__copy {
  min-width: 0;
}

.atlas__eyebrow {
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

.atlas__index {
  color: var(--nn-sky);
}

.atlas__eyebrow-line {
  width: 28px;
  height: 1px;
  background: var(--nn-line-sky);
}

.atlas__copy h2 {
  margin: clamp(0.8rem, 1.5vw, 1.15rem) 0 0;
  color: var(--nn-text);
  font-size: clamp(1.75rem, 2.7vw, 2.5rem);
  font-weight: 740;
  line-height: 1.32;
  letter-spacing: -0.028em;
}

.atlas__desc {
  max-width: 26rem;
  margin: clamp(0.8rem, 1.5vw, 1.1rem) 0 0;
  color: var(--nn-text-soft);
  font-size: 0.92rem;
  line-height: 1.85;
}

.atlas__stat {
  display: flex;
  align-items: baseline;
  gap: 0.45rem;
  margin: clamp(1rem, 2vw, 1.5rem) 0 0;
  color: var(--nn-text-muted);
  font-size: 0.8rem;
}

.atlas__stat strong {
  color: var(--nn-text);
  font-size: clamp(1.8rem, 2.6vw, 2.4rem);
  font-weight: 720;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
}

.atlas__cta {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  gap: 0.4rem;
  margin-top: clamp(1.15rem, 2vw, 1.6rem);
  padding: 0 1.15rem;
  color: var(--nn-ink);
  font-size: 0.84rem;
  font-weight: 700;
  text-decoration: none;
  background: var(--nn-brand);
  border-radius: 999px;
  transition:
    filter 0.2s ease,
    transform 0.2s ease;
}

.atlas__cta:hover {
  filter: brightness(1.06);
  transform: translateY(-1px);
}

.atlas__cta:active {
  transform: scale(0.97);
}

.atlas__stage {
  min-width: 0;
}

.atlas__canvas {
  position: relative;
  overflow: hidden;
  aspect-ratio: 1.34 / 1;
  background:
    radial-gradient(circle at 62% 44%, rgb(91 206 250 / 20%), transparent 58%),
    radial-gradient(circle at 22% 78%, rgb(245 169 184 / 13%), transparent 56%),
    #060b16;
  border: 1px solid rgb(247 251 255 / 10%);
  border-radius: 18px;
}

.atlas__grid {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(rgb(247 251 255 / 6%) 1px, transparent 1px),
    linear-gradient(90deg, rgb(247 251 255 / 6%) 1px, transparent 1px);
  background-size: 34px 34px, 34px 34px;
  opacity: 0.9;
  pointer-events: none;
}

.atlas__glow {
  position: absolute;
  inset: 12%;
  background: radial-gradient(circle, rgb(91 206 250 / 12%), transparent 68%);
  border-radius: 50%;
  pointer-events: none;
}

.atlas__corner {
  position: absolute;
  width: 16px;
  height: 16px;
  border: 1px solid rgb(247 251 255 / 24%);
  pointer-events: none;
}

.atlas__corner--tl {
  top: 12px;
  left: 12px;
  border-right: 0;
  border-bottom: 0;
}

.atlas__corner--tr {
  top: 12px;
  right: 12px;
  border-left: 0;
  border-bottom: 0;
}

.atlas__corner--bl {
  bottom: 12px;
  left: 12px;
  border-top: 0;
  border-right: 0;
}

.atlas__corner--br {
  right: 12px;
  bottom: 12px;
  border-top: 0;
  border-left: 0;
}

.atlas__dot {
  position: absolute;
  background: var(--nn-brand-narrow);
  border-radius: 50%;
  box-shadow: 0 0 0 5px rgb(91 206 250 / 12%);
  transform: translate(-50%, -50%);
}

:global(html.nn-reveal-ready .atlas__canvas:not(.is-revealed) .atlas__dot) {
  opacity: 0;
}

@media (prefers-reduced-motion: no-preference) {
  .atlas__canvas.is-revealed .atlas__dot {
    animation: atlas-dot-in 0.6s var(--lp-ease, cubic-bezier(0.22, 1, 0.36, 1)) both;
  }
}

@keyframes atlas-dot-in {
  from {
    opacity: 0;
    scale: 0.4;
  }

  to {
    opacity: 1;
    scale: 1;
  }
}

.atlas__empty {
  display: grid;
  position: absolute;
  inset: 0;
  margin: 0;
  align-content: center;
  justify-items: center;
  color: rgb(247 251 255 / 52%);
  font-size: 0.78rem;
  letter-spacing: 0.06em;
}

.atlas__label {
  position: absolute;
  top: 14px;
  left: 18px;
  color: rgb(247 251 255 / 42%);
  font-family: var(--lp-mono, ui-monospace, "SFMono-Regular", "Cascadia Mono", monospace);
  font-size: 0.56rem;
  letter-spacing: 0.18em;
}

.atlas__legend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-top: 0.7rem;
  color: var(--nn-text-muted);
  font-size: 0.7rem;
}

.atlas__legend-item {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}

.atlas__legend-dot {
  width: 7px;
  height: 7px;
  background: var(--nn-brand-narrow);
  border-radius: 50%;
}

.atlas__legend-item--muted {
  margin-left: auto;
}

@media (max-width: 1024px) {
  .atlas__panel {
    grid-template-columns: minmax(0, 1fr);
    gap: 1.6rem;
  }

  .atlas__desc {
    max-width: 40rem;
  }
}

@media (max-width: 640px) {
  .atlas {
    padding: 3rem 0;
  }

  .atlas__panel {
    padding: 1.15rem;
    border-radius: 18px;
  }

  .atlas__copy h2 {
    font-size: clamp(1.6rem, 7.6vw, 2.1rem);
    line-height: 1.38;
  }

  .atlas__desc {
    font-size: 0.9rem;
    line-height: 1.8;
  }

  .atlas__canvas {
    aspect-ratio: 1.1 / 1;
  }

  .atlas__stat {
    flex-wrap: wrap;
    gap: 0.3rem;
  }

  .atlas__legend {
    font-size: 0.66rem;
  }

  .atlas__legend-item--muted {
    margin-left: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .atlas__dot {
    animation: none;
  }

  .atlas__cta {
    transition: none;
  }
}
</style>
