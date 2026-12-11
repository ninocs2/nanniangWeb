<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import { ArrowRight } from 'lucide-vue-next'

defineProps<{
  joinTo: RouteLocationRaw
}>()

const { t } = useI18n()
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <section
    class="cta"
    aria-labelledby="home-cta-title"
  >
    <div class="cta__inner">
      <div
        class="cta__panel"
        data-reveal
      >
        <span
          class="cta__glow"
          aria-hidden="true"
        />
        <p class="cta__eyebrow">
          <span class="cta__index">07</span>
          <span class="cta__eyebrow-line" />
          <span>{{ t('landing.cta.eyebrow') }}</span>
        </p>

        <h2 id="home-cta-title">
          <span>{{ t('landing.cta.titleLead') }}</span>
          <span>{{ t('landing.cta.titleAccent') }}</span>
        </h2>

        <p class="cta__desc">
          {{ t('landing.cta.description') }}
        </p>

        <div class="cta__actions">
          <NuxtLink
            :to="joinTo"
            class="cta__btn cta__btn--solid"
          >
            {{ t('landing.cta.join', { site: t('common.siteName') }) }}
            <ArrowRight
              :size="16"
              aria-hidden="true"
            />
          </NuxtLink>
          <NuxtLink
            to="/circles"
            class="cta__btn cta__btn--ghost"
          >
            {{ t('landing.cta.explore') }}
          </NuxtLink>
        </div>

        <span
          class="cta__word"
          aria-hidden="true"
        >{{ t('common.siteName') }}</span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.cta {
  padding: clamp(3rem, 6vw, 5rem) 0 clamp(2rem, 4vw, 3rem);
}

.cta__inner {
  width: min(100%, var(--lp-max, 1240px));
  margin: 0 auto;
  padding: 0 var(--lp-gutter, 2rem);
}

.cta__panel {
  position: relative;
  overflow: hidden;
  padding: clamp(2rem, 5vw, 4.25rem);
  background:
    radial-gradient(circle at 82% 14%, rgb(245 169 184 / 16%), transparent 48%),
    radial-gradient(circle at 6% 90%, rgb(91 206 250 / 16%), transparent 54%),
    linear-gradient(150deg, #0f1a30, #070b18 74%);
  border: 1px solid var(--nn-line-sky);
  border-radius: clamp(20px, 2.4vw, 30px);
}

.cta__glow {
  position: absolute;
  top: -35%;
  right: -8%;
  width: min(36rem, 60%);
  aspect-ratio: 1;
  background: radial-gradient(circle, rgb(245 169 184 / 14%), transparent 64%);
  border-radius: 50%;
  pointer-events: none;
}

.cta__eyebrow {
  display: flex;
  position: relative;
  z-index: 1;
  align-items: center;
  gap: 0.7rem;
  margin: 0;
  color: rgb(247 251 255 / 56%);
  font-family: var(--lp-mono, ui-monospace, "SFMono-Regular", "Cascadia Mono", monospace);
  font-size: 0.66rem;
  font-weight: 600;
  letter-spacing: 0.16em;
}

.cta__index {
  color: #8fe0f8;
}

.cta__eyebrow-line {
  width: 28px;
  height: 1px;
  background: rgb(91 206 250 / 42%);
}

.cta__panel h2 {
  display: grid;
  position: relative;
  z-index: 1;
  gap: 0.06em;
  margin: clamp(0.9rem, 2vw, 1.5rem) 0 0;
  color: #f7fbff;
  font-size: clamp(2.1rem, 4.2vw, 3.8rem);
  font-weight: 760;
  line-height: 1.16;
  letter-spacing: -0.035em;
}

.cta__desc {
  position: relative;
  z-index: 1;
  max-width: 28rem;
  margin: clamp(0.9rem, 1.8vw, 1.35rem) 0 0;
  color: rgb(247 251 255 / 72%);
  font-size: clamp(0.92rem, 1.1vw, 1rem);
  line-height: 1.85;
}

.cta__actions {
  display: flex;
  position: relative;
  z-index: 1;
  flex-wrap: wrap;
  gap: 0.65rem;
  margin-top: clamp(1.5rem, 2.8vw, 2.1rem);
}

.cta__btn {
  display: inline-flex;
  min-height: 46px;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0 1.3rem;
  font-size: 0.86rem;
  font-weight: 700;
  text-decoration: none;
  border-radius: 999px;
  transition:
    transform 0.2s ease,
    filter 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease;
}

.cta__btn--solid {
  color: var(--nn-ink);
  background: var(--nn-brand);
}

.cta__btn--solid:hover {
  filter: brightness(1.06);
  transform: translateY(-2px);
}

.cta__btn--solid:active {
  transform: scale(0.97);
}

.cta__btn--ghost {
  color: #f7fbff;
  background: rgb(247 251 255 / 6%);
  border: 1px solid rgb(247 251 255 / 22%);
}

.cta__btn--ghost:hover {
  background: rgb(247 251 255 / 12%);
  border-color: rgb(247 251 255 / 34%);
  transform: translateY(-2px);
}

.cta__btn--ghost:active {
  transform: scale(0.97);
}

.cta__word {
  position: absolute;
  right: -0.06em;
  bottom: -0.2em;
  color: transparent;
  font-size: clamp(5rem, 14vw, 12rem);
  font-weight: 800;
  letter-spacing: -0.06em;
  line-height: 1;
  opacity: 0.55;
  pointer-events: none;
  user-select: none;
  -webkit-text-stroke: 1px rgb(247 251 255 / 11%);
}

@media (max-width: 640px) {
  .cta {
    padding: 2.5rem 0 1.5rem;
  }

  .cta__panel {
    padding: 1.5rem 1.2rem 1.7rem;
    border-radius: 20px;
  }

  .cta__panel h2 {
    font-size: clamp(1.85rem, 8.6vw, 2.5rem);
    line-height: 1.22;
  }

  .cta__desc {
    font-size: 0.92rem;
    line-height: 1.8;
  }

  .cta__actions {
    margin-top: 1.3rem;
  }

  .cta__btn {
    min-height: 46px;
    flex: 1 1 0;
    padding: 0 0.85rem;
    font-size: 0.82rem;
  }

  .cta__word {
    font-size: clamp(4rem, 22vw, 7rem);
    opacity: 0.4;
  }
}

@media (max-width: 360px) {
  .cta__btn {
    flex: 1 1 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .cta__btn {
    transition: none;
  }
}

:global(html.light .cta__panel) {
  background:
    radial-gradient(circle at 82% 14%, rgb(245 169 184 / 22%), transparent 48%),
    radial-gradient(circle at 6% 90%, rgb(91 206 250 / 24%), transparent 54%),
    linear-gradient(150deg, #ffffff, #eaf2fa 74%);
  border-color: var(--nn-line-sky);
}

:global(html.light .cta__eyebrow) {
  color: var(--nn-text-muted);
}

:global(html.light .cta__index) {
  color: var(--nn-sky-deep);
}

:global(html.light .cta__panel h2) {
  color: var(--nn-text);
}

:global(html.light .cta__desc) {
  color: var(--nn-text-soft);
}

:global(html.light .cta__btn--ghost) {
  color: var(--nn-text);
  background: rgb(255 255 255 / 54%);
  border-color: var(--nn-line);
}

:global(html.light .cta__btn--ghost:hover) {
  background: #ffffff;
  border-color: var(--nn-line-sky);
}

:global(html.light .cta__word) {
  -webkit-text-stroke-color: rgb(20 24 36 / 10%);
}
</style>
