<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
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
  title: '请确认操作',
  message: '',
  confirmText: '确认',
  cancelText: '取消',
  alternativeText: '',
  danger: false,
  alternativeDanger: false
})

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
            aria-label="关闭确认弹窗"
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
            {{ title }}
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
              {{ cancelText }}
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
              {{ confirmText }}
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
  background: rgb(2 6 23 / 78%);
  place-items: center;
}

.confirm-dialog {
  position: relative;
  width: min(100%, 400px);
  padding: 2rem;
  color: #f8fafc;
  text-align: center;
  background: #0f172a;
  border: 1px solid rgb(148 163 184 / 20%);
  border-radius: 18px;
  box-shadow: 0 24px 70px rgb(0 0 0 / 42%);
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
  color: #94a3b8;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 9px;
}

.confirm-close:hover {
  color: #f8fafc;
  background: rgb(255 255 255 / 8%);
}

.confirm-icon {
  display: grid;
  width: 52px;
  height: 52px;
  margin: 0 auto 1rem;
  color: #60a5fa;
  background: rgb(96 165 250 / 12%);
  border: 1px solid rgb(96 165 250 / 24%);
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
  color: #f8fafc;
  font-size: 1.35rem;
  font-weight: 700;
}

.confirm-dialog p {
  margin: 0.7rem 0 0;
  color: #94a3b8;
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
  color: #e2e8f0;
  font: inherit;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  background: rgb(255 255 255 / 7%);
  border: 1px solid rgb(255 255 255 / 10%);
  border-radius: 10px;
  transition: background-color 0.2s ease, border-color 0.2s ease, transform 0.2s ease;
}

.confirm-button:hover {
  background: rgb(255 255 255 / 12%);
  transform: translateY(-1px);
}

.confirm-button--primary {
  color: #fff;
  background: #3b82f6;
  border-color: #3b82f6;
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
  outline: 2px solid #60a5fa;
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
