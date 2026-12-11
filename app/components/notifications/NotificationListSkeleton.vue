<!-- 通知中心消息列表占位 -->
<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
withDefaults(defineProps<{
  count?: number
}>(), {
  count: 5
})

const { t } = useI18n()
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <ol
    class="notification-skeleton-list"
    role="status"
    aria-busy="true"
    :aria-label="t('notifications.skeletons.notificationsLabel')"
  >
    <span class="notification-skeleton-sr-only">{{ t('notifications.skeletons.notificationsText') }}</span>
    <li
      v-for="index in count"
      :key="index"
      class="notification-skeleton-item"
      aria-hidden="true"
    >
      <span class="nn-skeleton notification-skeleton-avatar" />
      <div class="notification-skeleton-body">
        <header>
          <span class="notification-skeleton-heading">
            <span class="nn-skeleton notification-skeleton-label" />
            <span class="nn-skeleton notification-skeleton-title" />
          </span>
          <span class="nn-skeleton notification-skeleton-time" />
        </header>
        <span class="nn-skeleton notification-skeleton-line" />
        <span class="nn-skeleton notification-skeleton-line short" />
        <span class="nn-skeleton notification-skeleton-action" />
      </div>
    </li>
  </ol>
</template>

<style scoped>
.notification-skeleton-list {
  display: grid;
  gap: 0.75rem;
  margin: 0.9rem 0 0;
  padding: 0;
  list-style: none;
}

.notification-skeleton-item {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr);
  gap: 0.85rem;
  padding: 1rem 1.05rem;
  background: var(--nn-card);
  border: 1px solid var(--nn-line);
  border-radius: 16px;
}

.notification-skeleton-avatar {
  width: 44px;
  height: 44px;
  border-radius: 14px;
}

.notification-skeleton-body {
  display: grid;
  min-width: 0;
  align-content: start;
  gap: 0.5rem;
}

.notification-skeleton-body > header {
  display: flex;
  min-width: 0;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.notification-skeleton-heading {
  display: grid;
  min-width: 0;
  flex: 1 1 auto;
  gap: 0.42rem;
}

.notification-skeleton-label {
  width: 3.6rem;
  height: 1rem;
  border-radius: 999px;
}

.notification-skeleton-title {
  width: min(62%, 19rem);
  height: 0.9rem;
}

.notification-skeleton-time {
  width: 5.8rem;
  height: 0.65rem;
  flex: 0 0 auto;
}

.notification-skeleton-line {
  width: 100%;
  max-width: 46rem;
  height: 0.72rem;
}

.notification-skeleton-line.short {
  width: 58%;
}

.notification-skeleton-action {
  width: 3.2rem;
  height: 0.66rem;
  margin-top: 0.2rem;
}

.notification-skeleton-sr-only {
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
  .notification-skeleton-item {
    grid-template-columns: 38px minmax(0, 1fr);
    gap: 0.7rem;
    padding: 0.85rem;
  }

  .notification-skeleton-avatar {
    width: 38px;
    height: 38px;
    border-radius: 12px;
  }

  .notification-skeleton-body > header {
    flex-direction: column;
    gap: 0.4rem;
  }

  .notification-skeleton-time {
    width: 5rem;
  }
}
</style>
