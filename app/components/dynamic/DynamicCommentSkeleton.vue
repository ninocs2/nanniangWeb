<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
withDefaults(defineProps<{
  count?: number
}>(), {
  count: 3
})

const { t } = useI18n()
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <div
    class="comment-skeleton-list"
    role="status"
    aria-busy="true"
    :aria-label="t('dynamics.comment.loadingAria')"
  >
    <span class="skeleton-sr-only">{{ t('dynamics.comment.loadingStatus') }}</span>
    <article
      v-for="index in count"
      :key="index"
      class="comment-skeleton-item"
    >
      <span class="nn-skeleton comment-skeleton-avatar" />
      <div class="comment-skeleton-body">
        <header>
          <span class="comment-skeleton-identity">
            <span class="nn-skeleton comment-skeleton-name" />
            <span class="nn-skeleton comment-skeleton-handle" />
          </span>
          <span class="nn-skeleton comment-skeleton-time" />
        </header>
        <span class="nn-skeleton comment-skeleton-line" />
        <span class="nn-skeleton comment-skeleton-line short" />
        <span class="nn-skeleton comment-skeleton-action" />
      </div>
    </article>
  </div>
</template>

<style scoped>
.comment-skeleton-item {
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
  padding: 0.8rem 0;
  border-bottom: 1px solid var(--nn-line);
}

.comment-skeleton-avatar {
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  border-radius: 50%;
}

.comment-skeleton-body {
  min-width: 0;
  flex: 1 1 auto;
}

.comment-skeleton-body > header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
}

.comment-skeleton-identity {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.35rem;
}

.comment-skeleton-name {
  width: 5.2rem;
  height: 0.75rem;
}

.comment-skeleton-handle {
  width: 3.4rem;
  height: 0.62rem;
}

.comment-skeleton-time {
  width: 5.5rem;
  height: 0.62rem;
}

.comment-skeleton-line {
  width: 100%;
  height: 0.7rem;
  margin-top: 0.65rem;
}

.comment-skeleton-line.short {
  width: 64%;
  margin-top: 0.45rem;
}

.comment-skeleton-action {
  width: 2.8rem;
  height: 0.62rem;
  margin-top: 0.65rem;
}

.skeleton-sr-only {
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

@media (max-width: 620px) {
  .comment-skeleton-body > header {
    flex-direction: column;
    gap: 0.3rem;
  }
}
</style>
