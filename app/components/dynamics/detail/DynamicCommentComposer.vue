<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import {
  Send,
  X
} from 'lucide-vue-next'
import type { DynamicComment } from '@/api/dynamics'
import { useMobileAutoGrowTextarea } from '@/composables/ui/useMobileAutoGrowTextarea'

const props = withDefaults(defineProps<{
  loggedIn?: boolean
  loginTo: RouteLocationRaw
  replyTarget?: DynamicComment | null
  submitting?: boolean
  limit?: number
}>(), {
  loggedIn: false,
  replyTarget: null,
  submitting: false,
  limit: 1000
})

const draft = defineModel<string>('draft', { default: '' })

const emit = defineEmits<{
  'submit': []
  'cancel-reply': []
}>()

const textarea = ref<HTMLTextAreaElement | null>(null)
useMobileAutoGrowTextarea(textarea, () => draft.value)

const { t } = useI18n()

const replyName = computed(() => (
  props.replyTarget?.userName?.trim() || props.replyTarget?.userAccount || ''
))

const submitLabel = computed(() => {
  if (props.submitting) return t('dynamics.comment.composer.sending')
  return props.replyTarget
    ? t('dynamics.comment.composer.replySubmit')
    : t('dynamics.comment.composer.submit')
})

const focus = () => {
  const element = textarea.value
  if (!element) return
  element.focus({ preventScroll: true })
  const reduceMotion = import.meta.client
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  element.scrollIntoView({
    behavior: reduceMotion ? 'auto' : 'smooth',
    block: 'center'
  })
}

defineExpose({ focus })
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <form
    v-if="loggedIn"
    class="comment-composer"
    @submit.prevent="emit('submit')"
  >
    <div
      v-if="replyTarget"
      class="reply-target"
    >
      <span>{{ t('dynamics.comment.composer.replyTarget', { name: `@${replyName}` }) }}</span>
      <button
        type="button"
        :aria-label="t('dynamics.comment.composer.cancelReplyAria')"
        @click="emit('cancel-reply')"
      >
        <X
          :size="14"
          aria-hidden="true"
        />
      </button>
    </div>

    <textarea
      ref="textarea"
      v-model="draft"
      rows="3"
      :maxlength="limit"
      :placeholder="replyTarget
        ? t('dynamics.comment.composer.replyPlaceholder')
        : t('dynamics.comment.composer.placeholder')"
      :aria-label="t('dynamics.comment.composer.ariaLabel')"
      :disabled="submitting"
    />

    <div class="comment-composer-actions">
      <span class="comment-composer-count">{{ draft.length }}/{{ limit }}</span>
      <button
        type="submit"
        class="comment-submit"
        :disabled="submitting || !draft.trim()"
      >
        <Send
          :size="14"
          aria-hidden="true"
        />
        {{ submitLabel }}
      </button>
    </div>
  </form>

  <p
    v-else
    class="comment-login-tip"
  >
    <NuxtLink :to="loginTo">{{ t('dynamics.comment.composer.loginAction') }}</NuxtLink>
    <span>{{ t('dynamics.comment.composer.loginSuffix') }}</span>
  </p>
</template>

<style scoped>
.comment-composer {
  padding: 0.85rem;
  margin-top: 0.9rem;
  background: var(--nn-panel);
  border: 1px solid var(--nn-line);
  border-radius: 16px;
  animation: composer-in 0.35s cubic-bezier(0.22, 1, 0.36, 1) backwards;
  animation-delay: 80ms;
}

.reply-target {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0 0.15rem 0.55rem;
  color: var(--nn-sky);
  font-size: 0.74rem;
}

.reply-target button {
  display: inline-flex;
  width: 28px;
  height: 28px;
  align-items: center;
  justify-content: center;
  padding: 0;
  color: var(--nn-text-muted);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 7px;
}

.comment-composer textarea {
  width: 100%;
  min-height: 92px;
  padding: 0.7rem 0.78rem;
  color: var(--nn-text);
  font: inherit;
  font-size: 0.86rem;
  line-height: 1.65;
  resize: vertical;
  background: var(--nn-field);
  border: 1px solid var(--nn-line);
  border-radius: 12px;
  outline: none;
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.comment-composer textarea::placeholder {
  color: var(--nn-text-muted);
}

.comment-composer textarea:focus {
  border-color: var(--nn-sky);
  box-shadow: 0 0 0 3px rgb(91 206 250 / 20%);
}

.comment-composer textarea:disabled {
  cursor: wait;
  opacity: 0.7;
}

.comment-composer-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  margin-top: 0.6rem;
}

.comment-composer-count {
  color: var(--nn-text-muted);
  font-size: 0.68rem;
  font-variant-numeric: tabular-nums;
}

.comment-submit {
  display: inline-flex;
  min-height: 38px;
  align-items: center;
  gap: 0.3rem;
  padding: 0 0.9rem;
  color: var(--nn-ink);
  font: inherit;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  background: var(--nn-brand);
  border: 0;
  border-radius: 9px;
  transition:
    opacity 0.2s ease,
    transform 0.16s ease;
}

.comment-submit:active:not(:disabled) {
  transform: scale(0.98);
}

.comment-submit:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.comment-submit:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

.comment-login-tip {
  margin: 0.9rem 0 0;
  padding: 0.85rem;
  color: var(--nn-text-muted);
  font-size: 0.8rem;
  text-align: center;
  background: var(--nn-panel);
  border: 1px solid var(--nn-line);
  border-radius: 12px;
}

.comment-login-tip a {
  color: var(--nn-sky);
  font-weight: 600;
  text-decoration: none;
}

@keyframes composer-in {
  from {
    opacity: 0;
    transform: translate3d(0, 5px, 0);
  }

  to {
    opacity: 1;
    transform: none;
  }
}

@media (hover: hover) and (pointer: fine) {
  .reply-target button:hover {
    color: var(--nn-text);
    background: var(--nn-fill);
  }

  .comment-login-tip a:hover {
    text-decoration: underline;
  }

  .comment-submit:hover:not(:disabled) {
    opacity: 0.92;
  }
}

@media (max-width: 720px) {
  .comment-composer textarea {
    overflow: hidden;
    resize: none;
  }
}

@media (max-width: 560px) {
  .comment-composer {
    padding: 0.75rem;
    margin-top: 0.8rem;
  }

  .comment-submit {
    min-height: 44px;
  }

  .reply-target button {
    width: 32px;
    height: 32px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .comment-composer {
    animation: none;
  }

  .comment-composer textarea,
  .comment-submit {
    transition: none;
  }
}
</style>
