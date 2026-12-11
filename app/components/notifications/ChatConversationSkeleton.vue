<!-- 私聊会话列表占位 -->
<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
withDefaults(defineProps<{
  count?: number
}>(), {
  count: 6
})

const { t } = useI18n()
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <div
    class="conversation-skeleton-list"
    role="status"
    aria-busy="true"
    :aria-label="t('notifications.skeletons.conversationsLabel')"
  >
    <span class="conversation-skeleton-sr-only">{{ t('notifications.skeletons.conversationsText') }}</span>
    <div
      v-for="index in count"
      :key="index"
      class="conversation-skeleton-row"
      aria-hidden="true"
    >
      <span class="nn-skeleton conversation-skeleton-avatar" />
      <span class="conversation-skeleton-copy">
        <span class="conversation-skeleton-identity">
          <span class="nn-skeleton conversation-skeleton-name" />
          <span class="nn-skeleton conversation-skeleton-handle" />
        </span>
        <span class="nn-skeleton conversation-skeleton-preview" />
      </span>
      <span class="conversation-skeleton-meta">
        <span class="nn-skeleton conversation-skeleton-time" />
        <span class="nn-skeleton conversation-skeleton-badge" />
      </span>
    </div>
  </div>
</template>

<style scoped>
.conversation-skeleton-list {
  display: grid;
  gap: 0.2rem;
  padding: 0.45rem;
}

.conversation-skeleton-row {
  display: grid;
  grid-template-columns: 42px minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.65rem;
  padding: 0.7rem;
  border: 1px solid transparent;
  border-radius: 12px;
}

.conversation-skeleton-avatar {
  width: 42px;
  height: 42px;
  border-radius: 50%;
}

.conversation-skeleton-copy {
  display: grid;
  min-width: 0;
  gap: 0.45rem;
}

.conversation-skeleton-identity {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.35rem;
}

.conversation-skeleton-name {
  width: min(6rem, 58%);
  height: 0.76rem;
}

.conversation-skeleton-handle {
  width: 3.8rem;
  height: 0.6rem;
}

.conversation-skeleton-preview {
  width: 92%;
  height: 0.68rem;
}

.conversation-skeleton-meta {
  display: grid;
  justify-items: end;
  gap: 0.4rem;
}

.conversation-skeleton-time {
  width: 2.8rem;
  height: 0.58rem;
}

.conversation-skeleton-badge {
  width: 18px;
  height: 18px;
  border-radius: 50%;
}

.conversation-skeleton-sr-only {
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
</style>
