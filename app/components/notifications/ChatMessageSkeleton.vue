<!-- 私聊消息内容占位 -->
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
    class="chat-message-skeleton"
    role="status"
    aria-busy="true"
    :aria-label="t('notifications.skeletons.messagesLabel')"
  >
    <span class="chat-message-skeleton-sr-only">{{ t('notifications.skeletons.messagesText') }}</span>
    <div
      v-for="index in count"
      :key="index"
      class="chat-message-skeleton-row"
      :class="{ mine: index % 3 === 0 }"
      aria-hidden="true"
    >
      <span
        v-if="index % 3 !== 0"
        class="nn-skeleton chat-message-skeleton-avatar"
      />
      <div class="chat-message-skeleton-body">
        <span class="nn-skeleton chat-message-skeleton-line" />
        <span class="nn-skeleton chat-message-skeleton-line short" />
        <span class="nn-skeleton chat-message-skeleton-time" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.chat-message-skeleton {
  display: grid;
  gap: 0.85rem;
}

.chat-message-skeleton-row {
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
}

.chat-message-skeleton-row.mine {
  justify-content: flex-end;
}

.chat-message-skeleton-avatar {
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  border-radius: 50%;
}

.chat-message-skeleton-body {
  display: grid;
  width: min(64%, 420px);
  gap: 0.42rem;
  padding: 0.72rem 0.85rem;
  background: var(--nn-fill);
  border-radius: 14px;
}

.chat-message-skeleton-row.mine .chat-message-skeleton-body {
  width: min(54%, 360px);
}

.chat-message-skeleton-line {
  width: 100%;
  height: 0.7rem;
}

.chat-message-skeleton-line.short {
  width: 68%;
}

.chat-message-skeleton-time {
  width: 2.7rem;
  height: 0.56rem;
  margin-top: 0.08rem;
}

.chat-message-skeleton-row.mine .chat-message-skeleton-time {
  justify-self: end;
}

.chat-message-skeleton-sr-only {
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
