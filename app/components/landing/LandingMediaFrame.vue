<script setup lang="ts">
const props = withDefaults(defineProps<{
  src?: string | null
  alt: string
  video?: boolean
  eager?: boolean
  objectPosition?: string
}>(), {
  src: '',
  video: false,
  eager: false,
  objectPosition: 'center'
})

const { t } = useI18n()

const failed = ref(false)
const loaded = ref(false)
const imageEl = ref<HTMLImageElement | null>(null)

watch(() => props.src, () => {
  failed.value = false
  loaded.value = false
})

const markLoaded = () => {
  loaded.value = true
}

onMounted(() => {
  const image = imageEl.value
  if (image?.complete && image.naturalWidth > 0) loaded.value = true
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <span class="lp-media">
    <img
      v-if="src && !failed"
      ref="imageEl"
      class="lp-media__img"
      :class="{ 'is-loaded': loaded }"
      :src="src"
      :alt="alt"
      :loading="eager ? 'eager' : 'lazy'"
      :fetchpriority="eager ? 'high' : 'auto'"
      :style="{ objectPosition }"
      decoding="async"
      @load="markLoaded"
      @error="failed = true"
    >
    <span
      v-else
      class="lp-media__fallback"
      aria-hidden="true"
    >
      <img
        class="lp-media__mark"
        src="/emoji_u1f365.svg"
        alt=""
        width="34"
        height="34"
        loading="lazy"
      >
      <span class="lp-media__fallback-text">{{ video ? t('landing.media.video') : t('landing.media.image') }}</span>
    </span>
    <span
      v-if="video && src && !failed"
      class="lp-media__badge"
      aria-hidden="true"
    >
      {{ t('landing.media.video') }}
    </span>
  </span>
</template>

<style scoped>
.lp-media {
  display: block;
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: var(--nn-well);
}

.lp-media__img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  transform-origin: center;
  transition:
    opacity 0.45s ease,
    transform 0.7s cubic-bezier(0.22, 1, 0.36, 1);
}

.lp-media__img.is-loaded {
  opacity: 1;
}

.lp-media__fallback {
  display: grid;
  position: absolute;
  inset: 0;
  align-content: center;
  justify-items: center;
  gap: 0.55rem;
  color: var(--nn-text-muted);
  background:
    radial-gradient(circle at 24% 18%, rgb(91 206 250 / 22%), transparent 58%),
    radial-gradient(circle at 82% 84%, rgb(245 169 184 / 20%), transparent 62%),
    var(--nn-well);
}

.lp-media__fallback::after {
  content: "";
  position: absolute;
  inset: 0.65rem;
  border: 1px solid rgb(247 251 255 / 10%);
  border-radius: inherit;
  pointer-events: none;
}

.lp-media__mark {
  width: 34px;
  height: 34px;
  opacity: 0.42;
}

.lp-media__fallback-text {
  font-size: 0.66rem;
  font-weight: 650;
  letter-spacing: 0.18em;
}

.lp-media__badge {
  display: inline-flex;
  position: absolute;
  right: 0.7rem;
  bottom: 0.7rem;
  z-index: 2;
  height: 24px;
  align-items: center;
  gap: 0.34rem;
  padding: 0 0.6rem;
  color: var(--nn-on-media);
  font-size: 0.68rem;
  font-weight: 650;
  letter-spacing: 0.04em;
  background: rgb(2 8 20 / 58%);
  border: 1px solid rgb(247 251 255 / 22%);
  border-radius: 999px;
}

.lp-media__badge::before {
  content: "";
  width: 0;
  height: 0;
  border-top: 4px solid transparent;
  border-bottom: 4px solid transparent;
  border-left: 6px solid currentcolor;
}

@media (prefers-reduced-motion: reduce) {
  .lp-media__img {
    transition: none;
  }
}
</style>
