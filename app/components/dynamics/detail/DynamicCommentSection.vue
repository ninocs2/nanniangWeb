<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import { MessageCircle } from 'lucide-vue-next'
import type { DynamicComment } from '@/api/dynamics'
import DynamicCommentComposer from '@/components/dynamics/detail/DynamicCommentComposer.vue'

withDefaults(defineProps<{
  comments: DynamicComment[]
  commentCount: number
  pending?: boolean
  error?: boolean
  defaultAvatar: string
  currentUserAccount?: string
  canManageDynamic?: boolean
  loggedIn?: boolean
  loginTo: RouteLocationRaw
  replyTarget?: DynamicComment | null
  submitting?: boolean
}>(), {
  pending: false,
  error: false,
  currentUserAccount: '',
  canManageDynamic: false,
  loggedIn: false,
  replyTarget: null,
  submitting: false
})

const draft = defineModel<string>('draft', { default: '' })

const emit = defineEmits<{
  'submit': []
  'cancel-reply': []
  'retry': []
  'reply': [comment: DynamicComment]
  'delete': [comment: DynamicComment]
}>()

const composer = ref<InstanceType<typeof DynamicCommentComposer> | null>(null)

const { t } = useI18n()
const { formatNumber } = useLocaleIntl()

defineExpose({
  focusComposer: () => composer.value?.focus()
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <section
    class="comments-section"
    aria-labelledby="dynamic-comments-title"
  >
    <header class="comments-header">
      <h2 id="dynamic-comments-title">
        <span class="comments-title-icon">
          <MessageCircle
            :size="17"
            aria-hidden="true"
          />
        </span>
        {{ t('dynamics.comment.title') }}
        <span class="comments-count">{{ formatNumber(commentCount) }}</span>
      </h2>
    </header>

    <DynamicCommentComposer
      ref="composer"
      v-model:draft="draft"
      :logged-in="loggedIn"
      :login-to="loginTo"
      :reply-target="replyTarget"
      :submitting="submitting"
      @submit="emit('submit')"
      @cancel-reply="emit('cancel-reply')"
    />

    <DynamicCommentSkeleton
      v-if="pending"
      class="comment-skeleton"
    />

    <div
      v-else-if="error"
      class="comments-error"
      role="alert"
    >
      <span>{{ t('dynamics.comment.loadFailed') }}</span>
      <button
        type="button"
        @click="emit('retry')"
      >
        {{ t('common.reload') }}
      </button>
    </div>

    <div
      v-else-if="comments.length"
      class="comment-list"
    >
      <DynamicCommentThread
        v-for="comment in comments"
        :key="comment.id"
        :comment="comment"
        :default-avatar-url="defaultAvatar"
        :current-user-account="currentUserAccount"
        :can-manage-dynamic="canManageDynamic"
        @reply="emit('reply', $event)"
        @delete="emit('delete', $event)"
      />
    </div>

    <p
      v-else
      class="comments-empty"
    >
      {{ t('dynamics.comment.empty') }}
    </p>
  </section>
</template>

<style scoped>
.comments-section {
  margin-top: 2.25rem;
  padding-top: 1.5rem;
  border-top: 1px solid var(--nn-line);
  animation: comments-in 0.45s cubic-bezier(0.22, 1, 0.36, 1) backwards;
  animation-delay: 150ms;
}

.comments-header h2 {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  margin: 0;
  color: var(--nn-text);
  font-size: 1.06rem;
  font-weight: 680;
  line-height: 1.4;
}

.comments-title-icon {
  display: grid;
  width: 30px;
  height: 30px;
  color: var(--nn-sky);
  background: rgb(91 206 250 / 10%);
  border-radius: 9px;
  place-items: center;
}

.comments-count {
  display: inline-flex;
  min-width: 26px;
  height: 22px;
  align-items: center;
  justify-content: center;
  padding: 0 0.4rem;
  color: var(--nn-text-muted);
  font-size: 0.72rem;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  background: var(--nn-fill);
  border-radius: 999px;
}

.comment-list {
  margin-top: 0.85rem;
}

.comment-skeleton {
  margin-top: 0.85rem;
}

.comments-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  padding: 0.7rem 0.85rem;
  margin-top: 0.85rem;
  color: var(--nn-danger);
  font-size: 0.78rem;
  background: rgb(248 113 113 / 10%);
  border: 1px solid rgb(248 113 113 / 24%);
  border-radius: 10px;
}

.comments-error button {
  min-height: 32px;
  padding: 0 0.7rem;
  color: var(--nn-text);
  font: inherit;
  font-size: 0.76rem;
  font-weight: 600;
  cursor: pointer;
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
  border-radius: 8px;
}

.comments-empty {
  margin: 0.85rem 0 0;
  padding: 1.4rem 1rem;
  color: var(--nn-text-muted);
  font-size: 0.82rem;
  text-align: center;
  background: var(--nn-fill);
  border: 1px dashed var(--nn-line);
  border-radius: 14px;
}

@keyframes comments-in {
  from {
    opacity: 0;
    transform: translate3d(0, 8px, 0);
  }

  to {
    opacity: 1;
    transform: none;
  }
}

@media (hover: hover) and (pointer: fine) {
  .comments-error button:hover {
    border-color: var(--nn-line-sky);
  }
}

.comments-error button:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

@media (max-width: 560px) {
  .comments-section {
    margin-top: 1.75rem;
    padding-top: 1.25rem;
  }

  .comments-header h2 {
    font-size: 1rem;
  }

  .comments-error {
    align-items: flex-start;
    flex-direction: column;
    gap: 0.5rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .comments-section {
    animation: none;
  }
}
</style>
