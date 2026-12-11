<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { AlertTriangle, X } from 'lucide-vue-next'

const props = withDefaults(defineProps<{
  show?: boolean
  title?: string
  message?: string
  confirmText?: string
  cancelText?: string
  alternativeText?: string
  danger?: boolean
  alternativeDanger?: boolean
}>(), {
  show: false,
  title: '',
  message: '',
  confirmText: '',
  cancelText: '',
  alternativeText: '',
  danger: false,
  alternativeDanger: false
})

const { t } = useI18n()

// 调用方没传标题与按钮文案时，按当前语言取默认值；传了就以传入内容为准。
const displayTitle = computed(() => props.title || t('misc.confirmDialog.title'))
const confirmLabel = computed(() => props.confirmText || t('common.confirm'))
const cancelLabel = computed(() => props.cancelText || t('common.cancel'))

const emit = defineEmits<{
  'update:show': [value: boolean]
  'confirm': []
  'cancel': []
  'alternative': []
}>()

const cancelButton = ref<HTMLButtonElement | null>(null)
let previouslyFocusedElement: HTMLElement | null = null

const close = () => {
  emit('update:show', false)
}

const handleCancel = () => {
  emit('cancel')
  close()
}

const handleConfirm = () => {
  emit('confirm')
  close()
}

const handleAlternative = () => {
  emit('alternative')
  close()
}

const handleKeyDown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') handleCancel()
}

const lockPage = () => {
  previouslyFocusedElement = document.activeElement as HTMLElement | null
  window.addEventListener('keydown', handleKeyDown)
  void nextTick(() => cancelButton.value?.focus({ preventScroll: true }))
}

const unlockPage = () => {
  window.removeEventListener('keydown', handleKeyDown)
  previouslyFocusedElement?.focus({ preventScroll: true })
}

watch(() => props.show, (show) => {
  if (show) {
    lockPage()
  } else {
    unlockPage()
  }
})

onBeforeUnmount(unlockPage)
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <Teleport to="body">
    <Transition name="confirm-fade">
      <div
        v-if="show"
        class="confirm-overlay"
        @click.self="handleCancel"
      >
        <section
          class="confirm-dialog"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          aria-describedby="confirm-dialog-message"
        >
          <button
            type="button"
            class="confirm-close"
            :aria-label="t('misc.confirmDialog.closeAria')"
            @click="handleCancel"
          >
            <X :size="18" />
          </button>

          <div
            class="confirm-icon"
            :class="{ 'confirm-icon--danger': danger }"
            aria-hidden="true"
          >
            <AlertTriangle :size="24" />
          </div>

          <h2 id="confirm-dialog-title">
            {{ displayTitle }}
          </h2>
          <p id="confirm-dialog-message">
            {{ message }}
          </p>

          <div
            class="confirm-actions"
            :class="{ 'confirm-actions--with-alternative': alternativeText }"
          >
            <button
              ref="cancelButton"
              type="button"
              class="confirm-button confirm-button--cancel"
              @click="handleCancel"
            >
              {{ cancelLabel }}
            </button>
            <button
              v-if="alternativeText"
              type="button"
              class="confirm-button confirm-button--alternative"
              :class="{ 'confirm-button--danger': alternativeDanger }"
              @click="handleAlternative"
            >
              {{ alternativeText }}
            </button>
            <button
              type="button"
              class="confirm-button confirm-button--primary"
              :class="{ 'confirm-button--danger': danger }"
              @click="handleConfirm"
            >
              {{ confirmLabel }}
            </button>
          </div>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.confirm-overlay {
  display: grid;
  position: fixed;
  inset: 0;
  z-index: 2000;
  padding: 1.5rem;
  overflow-y: auto;
  overscroll-behavior: contain;
  background: var(--nn-media);
  place-items: center;
}

.confirm-dialog {
  position: relative;
  width: min(100%, 400px);
  padding: 2rem;
  color: var(--nn-text);
  text-align: center;
  background: var(--nn-surface);
  border: 1px solid rgb(148 163 184 / 20%);
  border-radius: 18px;
  box-shadow: var(--nn-shadow);
}

.confirm-close {
  display: inline-flex;
  position: absolute;
  top: 12px;
  right: 12px;
  width: 34px;
  height: 34px;
  align-items: center;
  justify-content: center;
  padding: 0;
  color: var(--nn-text-muted);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 9px;
}

.confirm-close:hover {
  color: var(--nn-text);
  background: var(--nn-fill);
}

.confirm-icon {
  display: grid;
  width: 52px;
  height: 52px;
  margin: 0 auto 1rem;
  color: var(--nn-sky);
  background: rgb(91 206 250 / 12%);
  border: 1px solid rgb(91 206 250 / 24%);
  border-radius: 15px;
  place-items: center;
}

.confirm-icon--danger {
  color: #fb7185;
  background: rgb(251 113 133 / 12%);
  border-color: rgb(251 113 133 / 24%);
}

.confirm-dialog h2 {
  margin: 0;
  color: var(--nn-text);
  font-size: 1.35rem;
  font-weight: 700;
}

.confirm-dialog p {
  margin: 0.7rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.92rem;
  line-height: 1.65;
}

.confirm-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
  margin-top: 1.5rem;
}

.confirm-actions--with-alternative .confirm-button--primary {
  grid-row: 1;
  grid-column: 1 / -1;
}

.confirm-actions--with-alternative .confirm-button--cancel {
  grid-row: 2;
  grid-column: 1;
}

.confirm-actions--with-alternative .confirm-button--alternative {
  grid-row: 2;
  grid-column: 2;
}

.confirm-button {
  min-height: 42px;
  padding: 0.65rem 1rem;
  color: var(--nn-text-soft);
  font: inherit;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
  border-radius: 10px;
  transition: background-color 0.2s ease, border-color 0.2s ease, transform 0.2s ease;
}

.confirm-button:hover {
  background: var(--nn-fill-hover);
  transform: translateY(-1px);
}

.confirm-button--primary {
  color: var(--nn-ink);
  background: var(--nn-brand);
  border-color: transparent;
}

.confirm-button--danger {
  background: #e11d48;
  border-color: #e11d48;
}

.confirm-button--alternative {
  color: #fca5a5;
  background: rgb(239 68 68 / 10%);
  border-color: rgb(248 113 113 / 18%);
}

.confirm-button:focus-visible,
.confirm-close:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

.confirm-fade-enter-active,
.confirm-fade-leave-active {
  transition: opacity 0.18s ease;
}

.confirm-fade-enter-from,
.confirm-fade-leave-to {
  opacity: 0;
}

.confirm-fade-enter-active .confirm-dialog {
  transition: transform 0.18s ease;
}

.confirm-fade-enter-from .confirm-dialog {
  transform: translateY(-8px) scale(0.98);
}

@media (max-width: 480px) {
  .confirm-overlay {
    padding: 1rem;
  }

  .confirm-dialog {
    padding: 1.75rem 1.25rem;
    border-radius: 15px;
  }
}
</style>
