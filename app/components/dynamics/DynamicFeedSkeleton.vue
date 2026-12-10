<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
const props = withDefaults(defineProps<{
  variant?: 'grid' | 'list'
  index?: number
}>(), {
  variant: 'grid',
  index: 0
})

/* 让骨架自身也有高低差，避免加载阶段看起来像一排等高的空盒子。 */
const MEDIA_RATIOS = ['4 / 3', '1 / 1', '3 / 4', '16 / 9'] as const

const hasMedia = computed(() => props.variant === 'list' || props.index % 5 !== 0)
const mediaRatio = computed(() => MEDIA_RATIOS[props.index % MEDIA_RATIOS.length])
const lineCount = computed(() => (props.variant === 'list' ? 4 : 3))
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <div
    v-if="variant === 'grid'"
    class="dynamic-card dynamic-card--skeleton"
    aria-hidden="true"
  >
    <div class="skeleton-body">
      <div class="skeleton-head">
        <span class="nn-skeleton skeleton-avatar" />
        <span class="skeleton-identity">
          <span class="nn-skeleton skeleton-name" />
          <span class="nn-skeleton skeleton-handle" />
        </span>
      </div>
      <div class="skeleton-lines">
        <span
          v-for="line in lineCount"
          :key="line"
          class="nn-skeleton skeleton-line"
        />
      </div>
      <span
        v-if="hasMedia"
        class="nn-skeleton skeleton-media"
        :style="{ '--skeleton-ratio': mediaRatio }"
      />
    </div>
  </div>

  <div
    v-else
    class="dynamic-row dynamic-row--skeleton"
    aria-hidden="true"
  >
    <span class="row-avatar skeleton-row-avatar">
      <span class="nn-skeleton skeleton-avatar" />
    </span>
    <div class="row-main skeleton-row-main">
      <div class="skeleton-head">
        <span class="nn-skeleton skeleton-name" />
        <span class="nn-skeleton skeleton-handle" />
      </div>
      <div class="skeleton-lines">
        <span
          v-for="line in lineCount"
          :key="line"
          class="nn-skeleton skeleton-line"
        />
      </div>
      <span
        v-if="hasMedia"
        class="nn-skeleton skeleton-media skeleton-media--row"
      />
    </div>
    <div class="row-comments skeleton-row-comments">
      <span class="nn-skeleton skeleton-comment-title" />
      <span class="nn-skeleton skeleton-comment-line" />
      <span class="nn-skeleton skeleton-comment-line skeleton-comment-line--short" />
    </div>
  </div>
</template>

<style scoped>
.skeleton-body {
  display: flex;
  min-width: 0;
  flex-direction: column;
  padding: 0.95rem 1rem 1rem;
  background: var(--nn-card);
  border: 1px solid var(--nn-line);
  border-radius: 18px;
}

.skeleton-head {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.6rem;
}

.skeleton-avatar {
  width: 38px;
  height: 38px;
  flex: 0 0 auto;
  border-radius: 50%;
}

.skeleton-identity {
  display: grid;
  min-width: 0;
  flex: 1 1 auto;
  gap: 0.3rem;
}

.skeleton-name {
  width: 6.4rem;
  max-width: 70%;
  height: 0.72rem;
}

.skeleton-handle {
  width: 4.6rem;
  max-width: 55%;
  height: 0.6rem;
}

.skeleton-lines {
  display: grid;
  gap: 0.5rem;
  margin-top: 0.85rem;
}

.skeleton-line {
  width: 100%;
  height: 0.68rem;
  border-radius: 0.3rem;
}

.skeleton-line:nth-child(2) {
  width: 88%;
}

.skeleton-line:nth-child(3) {
  width: 64%;
}

.skeleton-line:nth-child(4) {
  width: 76%;
}

.skeleton-media {
  display: block;
  width: 100%;
  aspect-ratio: var(--skeleton-ratio, 4 / 3);
  margin-top: 0.85rem;
  border-radius: 12px;
}

.skeleton-media--row {
  width: min(100%, 360px);
  height: 180px;
  aspect-ratio: auto;
}

.skeleton-row-avatar {
  display: block;
  width: 48px;
  height: 48px;
}

.skeleton-row-main {
  display: grid;
  min-width: 0;
  align-content: start;
}

.skeleton-row-comments {
  display: grid;
  min-width: 0;
  align-content: start;
  gap: 0.55rem;
}

.skeleton-comment-title {
  width: 5rem;
  height: 0.66rem;
}

.skeleton-comment-line {
  width: 100%;
  height: 0.6rem;
}

.skeleton-comment-line--short {
  width: 62%;
}

@media (max-width: 560px) {
  .skeleton-body {
    padding: 0.85rem 0.9rem 0.9rem;
  }

  .skeleton-avatar {
    width: 34px;
    height: 34px;
  }

  .skeleton-row-avatar {
    width: 44px;
    height: 44px;
  }
}
</style>
