<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { MessageCircle } from 'lucide-vue-next'

const { t } = useI18n()
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <div class="chat-placeholder">
    <MessageCircle :size="32" />
    <strong>{{ t('notifications.chat.emptySelection') }}</strong>
    <p>{{ t('notifications.chat.emptySelectionHint') }}</p>
  </div>
</template>

<style scoped>
.chat-placeholder {
  display: grid;
  height: 100%;
  min-height: 320px;
  align-content: center;
  justify-items: center;
  gap: 0.55rem;
  padding: 2rem;
  color: var(--nn-text-muted);
  text-align: center;
  animation: chat-placeholder-in 0.22s cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes chat-placeholder-in {
  from {
    opacity: 0;
    transform: translateY(4px);
  }

  to {
    opacity: 1;
    transform: none;
  }
}

.chat-placeholder svg {
  color: var(--nn-sky);
}

.chat-placeholder strong {
  color: var(--nn-text);
  font-size: 1rem;
}

.chat-placeholder p {
  margin: 0;
  font-size: 0.8rem;
}

@media (max-width: 900px) {
  .chat-placeholder {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .chat-placeholder {
    animation: none;
  }
}
</style>
