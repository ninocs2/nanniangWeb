<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

defineProps<{
  isLoggedIn: boolean
  joinTo: RouteLocationRaw
}>()

const { t } = useI18n()
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <header class="masthead">
    <div class="masthead__inner">
      <NuxtLink
        to="/"
        class="masthead__brand"
        :aria-label="t('navigation.brandHome')"
      >
        <img
          class="masthead__logo"
          src="/emoji_u1f365.svg"
          alt=""
          width="30"
          height="30"
        >
        <span class="masthead__name">{{ t('common.siteName') }}</span>
        <span
          class="masthead__slash"
          aria-hidden="true"
        >/</span>
        <span class="masthead__en">{{ t('landing.brand.community') }}</span>
      </NuxtLink>

      <div class="masthead__actions">
        <NuxtLink
          :to="isLoggedIn ? '/activities/new' : joinTo"
          class="masthead__cta"
        >
          {{ isLoggedIn ? t('landing.masthead.publish') : t('landing.masthead.join') }}
        </NuxtLink>
      </div>
    </div>
  </header>
</template>

<style scoped>
.masthead {
  position: relative;
  z-index: 2;
  background:
    linear-gradient(
      180deg,
      color-mix(in srgb, var(--nn-raised) 46%, transparent),
      transparent
    );
  border-bottom: 1px solid var(--nn-line);
}

.masthead__inner {
  display: flex;
  width: min(100%, var(--lp-max, 1240px));
  min-height: 68px;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin: 0 auto;
  padding: 0 var(--lp-gutter, 2rem);
  animation: masthead-in 0.5s var(--lp-ease, cubic-bezier(0.22, 1, 0.36, 1)) both;
}

.masthead__brand {
  display: inline-flex;
  min-width: 0;
  align-items: center;
  gap: 0.55rem;
  color: var(--nn-text);
  text-decoration: none;
}

.masthead__logo {
  width: 30px;
  height: 30px;
  flex: 0 0 auto;
  object-fit: contain;
  filter: drop-shadow(0 4px 12px rgb(2 8 20 / 28%));
}

.masthead__name {
  font-size: 1.02rem;
  font-weight: 750;
  letter-spacing: 0.03em;
  white-space: nowrap;
}

.masthead__slash {
  color: var(--nn-text-muted);
  font-size: 0.76rem;
}

.masthead__en {
  padding-top: 2px;
  color: var(--nn-text-muted);
  font-family: var(--lp-mono, ui-monospace, "SFMono-Regular", "Cascadia Mono", monospace);
  font-size: 0.62rem;
  font-weight: 600;
  letter-spacing: 0.24em;
  text-transform: uppercase;
  white-space: nowrap;
}

.masthead__actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.45rem;
}

.masthead__cta {
  display: inline-flex;
  min-height: 40px;
  align-items: center;
  justify-content: center;
  padding: 0 1.1rem;
  color: var(--nn-ink);
  font-size: 0.82rem;
  font-weight: 700;
  text-decoration: none;
  white-space: nowrap;
  background: var(--nn-brand);
  border-radius: 999px;
  box-shadow: 0 6px 18px rgb(2 8 20 / 18%);
  transition:
    filter 0.2s ease,
    transform 0.2s ease;
}

.masthead__cta:hover {
  filter: brightness(1.06);
  transform: translateY(-1px);
}

.masthead__cta:active {
  transform: scale(0.97);
}

@media (max-width: 900px) {
  .masthead {
    display: none;
  }
}

@keyframes masthead-in {
  from {
    opacity: 0;
    translate: 0 -10px;
  }

  to {
    opacity: 1;
    translate: 0 0;
  }
}

@media (max-width: 640px) {
  .masthead__inner {
    min-height: 56px;
    gap: 0.6rem;
  }

  .masthead__logo {
    width: 26px;
    height: 26px;
  }

  .masthead__name {
    font-size: 0.96rem;
  }

  .masthead__en {
    display: none;
  }

  .masthead__slash {
    display: none;
  }

  .masthead__cta {
    min-height: 44px;
  }
}

@media (max-width: 360px) {
  .masthead__cta {
    padding: 0 0.85rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .masthead__inner {
    animation: none;
  }
}
</style>
