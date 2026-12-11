<script setup lang="ts">
import { X } from 'lucide-vue-next'
import { COOKIE_SETTINGS_MAX_AGE } from '@/composables/ui/useCookieSettings'
import { useLocaleIntl } from '@/composables/i18n/useContentLocale'

const { t } = useI18n()
const { formatNumber } = useLocaleIntl()
const open = defineModel<boolean>('open', { default: false })
const { settings, save } = useCookieSettings()
const preferences = ref(true)

// Cookie 有效期（天）：与 useCookieSettings 写入的 maxAge 保持同一来源。
const consentDays = computed(() => formatNumber(COOKIE_SETTINGS_MAX_AGE / (60 * 60 * 24)))

watch(open, (shown) => {
  if (!import.meta.client) return
  if (shown) {
    preferences.value = settings.value?.preferences !== false
    document.addEventListener('keydown', onKeydown)
    return
  }
  document.removeEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  if (!import.meta.client) return
  document.removeEventListener('keydown', onKeydown)
})

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') open.value = false
}

const keep = () => {
  save(preferences.value)
  open.value = false
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <Teleport to="body">
    <Transition name="cookie-fade">
      <div
        v-if="open"
        class="cookie-overlay"
        @click.self="open = false"
      >
        <section
          class="cookie-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cookie-settings-title"
        >
          <header>
            <h2 id="cookie-settings-title">
              Cookie
            </h2>
            <button
              type="button"
              :aria-label="t('common.close')"
              @click="open = false"
            >
              <X :size="18" />
            </button>
          </header>

          <p class="cookie-note">
            {{ t('misc.cookieSettings.intro', { days: consentDays }) }}
          </p>

          <ul>
            <li>
              <div>
                <strong>{{ t('misc.cookieSettings.necessaryName') }}</strong>
                <span>{{ t('misc.cookieSettings.necessaryDescription') }}</span>
              </div>
              <button
                type="button"
                class="cookie-switch on"
                role="switch"
                aria-checked="true"
                :aria-label="t('misc.cookieSettings.necessaryAria')"
                disabled
              >
                <span />
              </button>
            </li>
            <li>
              <div>
                <strong>{{ t('misc.cookieSettings.preferenceName') }}</strong>
                <span>{{ t('misc.cookieSettings.preferenceDescription') }}</span>
              </div>
              <button
                type="button"
                class="cookie-switch"
                :class="{ on: preferences }"
                role="switch"
                :aria-checked="preferences"
                :aria-label="t('misc.cookieSettings.preferenceAria')"
                @click="preferences = !preferences"
              >
                <span />
              </button>
            </li>
          </ul>

          <footer>
            <button
              type="button"
              class="cookie-save"
              @click="keep"
            >
              {{ t('common.save') }}
            </button>
          </footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.cookie-overlay {
  display: grid;
  position: fixed;
  inset: 0;
  z-index: 2000;
  padding: 1.25rem;
  background: var(--nn-overlay);
  place-items: center;
}

.cookie-dialog {
  width: min(100%, 420px);
  padding: 1.1rem 1.1rem 1rem;
  color: var(--nn-text-soft);
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: 16px;
  box-shadow: var(--nn-shadow);
}

.cookie-dialog header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.cookie-dialog h2 {
  margin: 0;
  color: var(--nn-text);
  font-size: 1.05rem;
  font-weight: 650;
}

.cookie-dialog header button {
  display: inline-flex;
  width: 32px;
  height: 32px;
  align-items: center;
  justify-content: center;
  padding: 0;
  color: var(--nn-text-muted);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 8px;
}

.cookie-dialog header button:hover {
  color: var(--nn-text);
  background: var(--nn-fill);
}

.cookie-note {
  margin: 0.7rem 0 0;
  font-size: 0.84rem;
  line-height: 1.6;
}

.cookie-dialog ul {
  display: grid;
  gap: 0.65rem;
  margin: 0.9rem 0 0;
  padding: 0;
  list-style: none;
}

.cookie-dialog li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  padding: 0.75rem 0.8rem;
  background: var(--nn-well);
  border-radius: 12px;
}

.cookie-dialog li strong {
  display: block;
  color: var(--nn-text);
  font-size: 0.86rem;
}

.cookie-dialog li div span {
  display: block;
  margin-top: 0.2rem;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
  line-height: 1.5;
}

.cookie-switch {
  position: relative;
  width: 42px;
  height: 24px;
  flex: 0 0 auto;
  padding: 0;
  cursor: pointer;
  background: var(--nn-fill-hover);
  border: 1px solid var(--nn-line);
  border-radius: 999px;
}

.cookie-switch span {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 18px;
  height: 18px;
  background: var(--nn-text-muted);
  border-radius: 50%;
  transition: transform 0.16s ease, background-color 0.16s ease;
}

.cookie-switch.on {
  background: rgb(91 206 250 / 28%);
  border-color: var(--nn-line-sky);
}

.cookie-switch.on span {
  background: var(--nn-sky);
  transform: translateX(18px);
}

.cookie-switch:disabled {
  cursor: default;
  opacity: 0.85;
}

.cookie-dialog footer {
  display: flex;
  justify-content: flex-end;
  margin-top: 0.9rem;
}

.cookie-save {
  min-height: 36px;
  padding: 0 0.9rem;
  color: var(--nn-ink);
  font: inherit;
  font-size: 0.82rem;
  font-weight: 650;
  cursor: pointer;
  background: var(--nn-brand);
  border: 0;
  border-radius: 10px;
}

.cookie-fade-enter-active,
.cookie-fade-leave-active {
  transition: opacity 0.16s ease;
}

.cookie-fade-enter-from,
.cookie-fade-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .cookie-switch span,
  .cookie-fade-enter-active,
  .cookie-fade-leave-active {
    transition: none;
  }
}
</style>
