<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  Repeat2,
  X
} from 'lucide-vue-next'
import type { DynamicItem } from '@/api/dynamics'
import { useMobileAutoGrowTextarea } from '@/composables/ui/useMobileAutoGrowTextarea'

const props = withDefaults(defineProps<{
  open?: boolean
  submitting?: boolean
  reposted?: boolean
  dynamic: DynamicItem
  defaultAvatar: string
  limit?: number
}>(), {
  open: false,
  submitting: false,
  reposted: false,
  limit: 1000
})

const draft = defineModel<string>('draft', { default: '' })

const emit = defineEmits<{
  close: []
  submit: []
  remove: []
}>()

const panel = ref<HTMLElement | null>(null)
const textarea = ref<HTMLTextAreaElement | null>(null)
const resizeTextarea = useMobileAutoGrowTextarea(textarea, () => draft.value)

let previousActive: HTMLElement | null = null

// 滚动锁交给共享 composable：与媒体灯箱等弹窗叠加时不会互相清空锁。
useBodyScrollLock(() => Boolean(props.open))

const authorName = computed(() => (
  props.dynamic.userName?.trim() || props.dynamic.userAccount
))

const { t } = useI18n()

const submitLabel = computed(() => {
  if (props.submitting) return t('dynamics.repost.processing')
  return props.reposted
    ? t('dynamics.repost.updateSubmit')
    : t('dynamics.repost.submit')
})

const requestClose = () => {
  if (props.submitting) return
  emit('close')
}

const handleDocumentKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') {
    event.preventDefault()
    requestClose()
    return
  }
  if (event.key !== 'Tab' || !panel.value) return
  const focusable = Array.from(
    panel.value.querySelectorAll<HTMLElement>(
      'button:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])'
    )
  ).filter(element => element.offsetParent !== null)
  if (!focusable.length) return
  const first = focusable[0]
  const last = focusable[focusable.length - 1]
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last?.focus()
    return
  }
  if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first?.focus()
  }
}

const lockPage = async () => {
  previousActive = document.activeElement as HTMLElement | null
  document.addEventListener('keydown', handleDocumentKeydown)
  await nextTick()
  resizeTextarea()
  textarea.value?.focus({ preventScroll: true })
}

const unlockPage = () => {
  document.removeEventListener('keydown', handleDocumentKeydown)
  previousActive?.focus({ preventScroll: true })
  previousActive = null
}

watch(() => props.open, (open) => {
  if (!import.meta.client) return
  if (open) void lockPage()
  else unlockPage()
})

onBeforeUnmount(() => {
  if (!import.meta.client) return
  document.removeEventListener('keydown', handleDocumentKeydown)
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <Teleport to="body">
    <Transition name="repost-dialog">
      <div
        v-if="open"
        class="repost-dialog-overlay"
        @click.self="requestClose"
      >
        <section
          ref="panel"
          class="repost-dialog-panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="repost-dialog-title"
          aria-describedby="repost-dialog-desc"
        >
          <header class="repost-dialog-header">
            <div class="repost-dialog-heading">
              <h2 id="repost-dialog-title">
                {{ reposted ? t('dynamics.repost.editTitle') : t('dynamics.repost.title') }}
              </h2>
              <p id="repost-dialog-desc">
                {{ t('dynamics.repost.description') }}
              </p>
            </div>
            <button
              type="button"
              class="repost-dialog-close"
              :aria-label="t('dynamics.repost.closeAria')"
              :disabled="submitting"
              @click="requestClose"
            >
              <X
                :size="18"
                aria-hidden="true"
              />
            </button>
          </header>

          <div class="repost-quote-preview">
            <img
              :src="dynamic.userAvatarUrl || defaultAvatar"
              :alt="t('dynamics.user.avatarAlt', { name: authorName })"
              width="36"
              height="36"
              decoding="async"
            >
            <div class="repost-quote-body">
              <span class="repost-quote-author">
                <strong>{{ authorName }}</strong>
                <small>@{{ dynamic.userAccount }}</small>
              </span>
              <p>{{ dynamic.content || t('dynamics.repost.quoteEmpty') }}</p>
            </div>
          </div>

          <textarea
            ref="textarea"
            v-model="draft"
            rows="5"
            :maxlength="limit"
            :placeholder="t('dynamics.repost.placeholder')"
            :aria-label="t('dynamics.repost.ariaLabel')"
            :disabled="submitting"
          />

          <footer class="repost-dialog-footer">
            <button
              v-if="reposted"
              type="button"
              class="repost-remove"
              :disabled="submitting"
              @click="emit('remove')"
            >
              {{ t('dynamics.repost.remove') }}
            </button>
            <span class="repost-count">{{ draft.length }}/{{ limit }}</span>
            <button
              type="button"
              class="repost-cancel"
              :disabled="submitting"
              @click="requestClose"
            >
              {{ t('common.cancel') }}
            </button>
            <button
              type="button"
              class="repost-submit"
              :disabled="submitting"
              @click="emit('submit')"
            >
              <Repeat2
                :size="15"
                aria-hidden="true"
              />
              {{ submitLabel }}
            </button>
          </footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.repost-dialog-overlay {
  display: grid;
  position: fixed;
  inset: 0;
  z-index: 2100;
  padding: 1rem;
  padding-bottom: calc(1rem + env(safe-area-inset-bottom));
  overflow-y: auto;
  overscroll-behavior: contain;
  touch-action: pan-y pinch-zoom;
  background: var(--nn-overlay);
  backdrop-filter: blur(6px);
  place-items: center;
}

.repost-dialog-panel {
  display: flex;
  width: min(100%, 560px);
  max-height: calc(100dvh - 2rem);
  flex-direction: column;
  padding: 1rem;
  overflow-y: auto;
  color: var(--nn-text-soft);
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: 18px;
  box-shadow: var(--nn-shadow);
}

.repost-dialog-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding-bottom: 0.8rem;
  border-bottom: 1px solid var(--nn-line);
}

.repost-dialog-heading {
  min-width: 0;
}

.repost-dialog-heading h2 {
  margin: 0;
  color: var(--nn-text);
  font-size: 1.06rem;
  font-weight: 680;
}

.repost-dialog-heading p {
  margin: 0.3rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.76rem;
  line-height: 1.55;
}

.repost-dialog-close {
  display: inline-flex;
  width: 36px;
  height: 36px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  padding: 0;
  color: var(--nn-text-muted);
  cursor: pointer;
  background: var(--nn-fill);
  border: 0;
  border-radius: 9px;
}

.repost-dialog-close:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.repost-quote-preview {
  display: grid;
  grid-template-columns: 36px minmax(0, 1fr);
  gap: 0.65rem;
  padding: 0.8rem;
  margin-top: 0.8rem;
  background: var(--nn-field);
  border: 1px solid var(--nn-line);
  border-radius: 12px;
}

.repost-quote-preview img {
  width: 36px;
  height: 36px;
  object-fit: cover;
  border-radius: 50%;
}

.repost-quote-body {
  min-width: 0;
}

.repost-quote-author {
  display: flex;
  min-width: 0;
  align-items: baseline;
  gap: 0.35rem;
}

.repost-quote-author strong {
  overflow: hidden;
  color: var(--nn-text);
  font-size: 0.82rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.repost-quote-author small {
  overflow: hidden;
  color: var(--nn-text-muted);
  font-size: 0.7rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.repost-quote-body p {
  display: -webkit-box;
  margin: 0.35rem 0 0;
  overflow: hidden;
  color: var(--nn-text-muted);
  font-size: 0.8rem;
  line-height: 1.6;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}

.repost-dialog-panel textarea {
  width: 100%;
  min-height: 124px;
  padding: 0.8rem;
  margin-top: 0.8rem;
  color: var(--nn-text);
  font: inherit;
  font-size: 0.9rem;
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

.repost-dialog-panel textarea::placeholder {
  color: var(--nn-text-muted);
}

.repost-dialog-panel textarea:focus {
  border-color: var(--nn-sky);
  box-shadow: 0 0 0 3px rgb(91 206 250 / 20%);
}

.repost-dialog-panel textarea:disabled {
  cursor: wait;
  opacity: 0.7;
}

.repost-dialog-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
  margin-top: 0.8rem;
}

.repost-count {
  flex: 1 1 auto;
  color: var(--nn-text-muted);
  font-size: 0.7rem;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.repost-dialog-footer button {
  display: inline-flex;
  min-height: 40px;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 0 0.85rem;
  color: var(--nn-text-soft);
  font: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
  border-radius: 10px;
  transition:
    opacity 0.2s ease,
    background-color 0.2s ease,
    transform 0.16s ease;
}

.repost-dialog-footer button:active:not(:disabled) {
  transform: scale(0.985);
}

.repost-dialog-footer .repost-remove {
  color: var(--nn-danger);
  background: rgb(248 113 113 / 10%);
  border-color: rgb(248 113 113 / 22%);
}

.repost-dialog-footer .repost-submit {
  color: var(--nn-ink);
  background: var(--nn-brand);
  border-color: transparent;
}

.repost-dialog-footer button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.repost-dialog-close:focus-visible,
.repost-dialog-footer button:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

@media (hover: hover) and (pointer: fine) {
  .repost-dialog-close:hover {
    color: var(--nn-text);
    background: var(--nn-fill-hover);
  }

  .repost-dialog-footer .repost-cancel:hover {
    background: var(--nn-fill-hover);
  }

  .repost-dialog-footer .repost-submit:hover:not(:disabled) {
    opacity: 0.92;
  }
}

.repost-dialog-enter-active,
.repost-dialog-leave-active {
  transition: opacity 0.18s ease;
}

.repost-dialog-enter-active .repost-dialog-panel,
.repost-dialog-leave-active .repost-dialog-panel {
  transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}

.repost-dialog-enter-from,
.repost-dialog-leave-to {
  opacity: 0;
}

.repost-dialog-enter-from .repost-dialog-panel,
.repost-dialog-leave-to .repost-dialog-panel {
  transform: translateY(10px) scale(0.985);
}

@media (max-width: 560px) {
  .repost-dialog-overlay {
    padding: 0.75rem;
    padding-bottom: calc(0.75rem + env(safe-area-inset-bottom));
    place-items: end center;
  }

  .repost-dialog-panel {
    width: 100%;
    max-height: min(86dvh, calc(100dvh - 1.5rem));
    padding: 0.9rem;
    border-radius: 16px;
    overscroll-behavior: contain;
  }

  .repost-dialog-heading h2 {
    font-size: 1rem;
  }

  .repost-dialog-footer {
    align-items: stretch;
  }

  .repost-count {
    width: 100%;
    flex-basis: 100%;
    text-align: left;
  }

  .repost-dialog-footer button {
    min-height: 44px;
    flex: 1 1 auto;
  }
}

@media (max-width: 720px) {
  .repost-dialog-panel textarea {
    overflow: hidden;
    resize: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .repost-dialog-enter-active,
  .repost-dialog-leave-active,
  .repost-dialog-enter-active .repost-dialog-panel,
  .repost-dialog-leave-active .repost-dialog-panel,
  .repost-dialog-footer button,
  .repost-dialog-panel textarea {
    transition: none;
  }
}
</style>
