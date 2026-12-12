<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
/* eslint-disable better-tailwindcss/no-unknown-classes */
import {
  Check,
  Languages,
  LogOut,
  Monitor,
  Moon,
  Settings,
  Sun,
  SunMoon
} from 'lucide-vue-next'

const props = defineProps<{
  show: boolean
  placement: 'desktop' | 'mobile'
  isLoggedIn: boolean
}>()

const emit = defineEmits<{
  close: []
  logout: []
}>()

const { t } = useI18n()
const colorMode = useColorMode()
const localePath = useLocalePath()
const openSection = ref<'language' | 'appearance' | null>(null)

const colorModeOptions = [
  { value: 'light' as const, labelKey: 'navigation.colorMode.light', icon: Sun },
  { value: 'dark' as const, labelKey: 'navigation.colorMode.dark', icon: Moon },
  { value: 'system' as const, labelKey: 'navigation.colorMode.system', icon: Monitor }
]

const colorModePreference = computed(() => colorMode.preference ?? 'system')
const resolvedColorMode = computed(() => (
  colorMode.value === 'light' ? 'light' : 'dark'
))

watch(() => props.show, (show) => {
  if (!show) openSection.value = null
})

function toggleSection(section: 'language' | 'appearance') {
  openSection.value = openSection.value === section ? null : section
}

function selectColorMode(mode: 'light' | 'dark' | 'system') {
  colorMode.preference = mode
  emit('close')
}

function requestLogout() {
  emit('close')
  emit('logout')
}
</script>

<template>
  <Transition name="side-more-pop">
    <section
      v-if="show"
      class="side-more-menu"
      :class="{
        'side-more-menu--desktop': placement === 'desktop',
        'side-more-menu--mobile': placement === 'mobile'
      }"
      role="menu"
      :aria-label="t('navigation.accountMenu')"
    >
      <div
        class="side-more-actions"
        role="group"
      >
        <button
          type="button"
          class="side-more-action"
          :class="{ active: openSection === 'language' }"
          role="menuitem"
          :aria-expanded="openSection === 'language'"
          @click="toggleSection('language')"
        >
          <Languages :size="18" />
          <span>{{ t('locale.label') }}</span>
        </button>
        <button
          type="button"
          class="side-more-action"
          :class="{ active: openSection === 'appearance' }"
          role="menuitem"
          :aria-expanded="openSection === 'appearance'"
          @click="toggleSection('appearance')"
        >
          <SunMoon :size="18" />
          <span>{{ t('navigation.colorMode.label') }}</span>
        </button>
        <NuxtLink
          v-if="isLoggedIn"
          :to="localePath('/settings')"
          class="side-more-action"
          role="menuitem"
          @click="emit('close')"
        >
          <Settings :size="18" />
          <span>{{ t('navigation.settings') }}</span>
        </NuxtLink>
        <button
          v-if="isLoggedIn"
          type="button"
          class="side-more-action side-more-action--danger"
          role="menuitem"
          @click="requestLogout"
        >
          <LogOut :size="18" />
          <span>{{ t('navigation.logout') }}</span>
        </button>
      </div>

      <Transition
        name="side-more-panel"
        mode="out-in"
      >
        <div
          v-if="openSection"
          :key="openSection"
          class="side-more-panel"
        >
          <div class="side-more-panel-head">
            <span>
              {{ openSection === 'language'
                ? t('locale.label')
                : t('navigation.colorMode.label') }}
            </span>
            <button
              type="button"
              :aria-label="t('common.collapse')"
              @click="openSection = null"
            >
              ×
            </button>
          </div>
          <LocaleSwitcher
            v-if="openSection === 'language'"
            @click="emit('close')"
          />
          <template v-else>
            <button
              v-for="option in colorModeOptions"
              :key="option.value"
              type="button"
              class="side-more-mode"
              role="menuitemradio"
              :aria-checked="colorModePreference === option.value"
              @click="selectColorMode(option.value)"
            >
              <component
                :is="option.icon"
                :size="17"
              />
              <span>{{ t(option.labelKey) }}</span>
              <Check
                v-if="colorModePreference === option.value"
                :size="15"
                class="side-more-check"
              />
            </button>
            <small
              v-if="colorModePreference === 'system'"
              class="side-more-hint"
            >
              {{ resolvedColorMode === 'dark'
                ? t('navigation.colorMode.dark')
                : t('navigation.colorMode.light') }}
            </small>
          </template>
        </div>
      </Transition>
    </section>
  </Transition>
</template>

<style scoped>
.side-more-menu {
  display: grid;
  position: absolute;
  z-index: 80;
  max-height: calc(100dvh - 1.25rem - env(safe-area-inset-top) - env(safe-area-inset-bottom));
  gap: 0.55rem;
  padding: 0.62rem;
  overflow-y: auto;
  overscroll-behavior: contain;
  color: var(--nn-text-soft);
  background:
    linear-gradient(155deg, rgb(17 27 48 / 97%), rgb(8 14 29 / 98%));
  border: 1px solid var(--nn-line-sky);
  border-radius: 14px;
  box-shadow:
    0 22px 58px rgb(2 6 18 / 52%),
    inset 0 1px rgb(255 255 255 / 5%);
  scrollbar-width: thin;
  backdrop-filter: blur(20px) saturate(1.15);
}

html.light .side-more-menu {
  background:
    linear-gradient(155deg, rgb(255 255 255 / 98%), rgb(239 246 253 / 98%));
  box-shadow:
    0 22px 58px rgb(42 61 76 / 20%),
    inset 0 1px rgb(255 255 255 / 80%);
}

.side-more-menu--desktop {
  right: 0;
  bottom: calc(100% + 0.6rem);
  width: calc(var(--side-menu-width, 240px) - 1.6rem);
  transform-origin: bottom right;
}

.side-more-menu--mobile {
  top: calc(100% + 0.55rem);
  right: 0;
  width: min(320px, calc(100vw - 1.2rem));
  max-height: calc(
    100dvh - var(--nn-chrome-top, 64px) - 76px - env(safe-area-inset-bottom)
  );
  transform-origin: top right;
}

.side-more-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.38rem;
}

.side-more-action {
  display: flex;
  min-width: 0;
  min-height: 44px;
  align-items: center;
  gap: 0.45rem;
  padding: 0 0.62rem;
  color: var(--nn-text-soft);
  font: inherit;
  font-size: 0.72rem;
  font-weight: 600;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
  border-radius: 10px;
  transition:
    color 0.18s ease,
    background-color 0.18s ease,
    border-color 0.18s ease,
    transform 0.18s ease;
}

.side-more-action:hover,
.side-more-action.active {
  color: var(--nn-text);
  background: rgb(91 206 250 / 13%);
  border-color: var(--nn-line-sky);
  transform: translateY(-1px);
}

.side-more-action--danger {
  color: #fca5a5;
}

.side-more-action--danger:hover {
  color: #fecaca;
  background: rgb(239 68 68 / 12%);
  border-color: rgb(239 68 68 / 28%);
}

.side-more-panel {
  display: grid;
  gap: 0.28rem;
  padding: 0.5rem;
  background: color-mix(in srgb, var(--nn-well) 90%, transparent);
  border: 1px solid var(--nn-line);
  border-radius: 11px;
}

.side-more-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 0.2rem 0.15rem;
  color: var(--nn-text-muted);
  font-size: 0.66rem;
  font-weight: 650;
}

.side-more-panel-head button {
  display: grid;
  width: 24px;
  height: 24px;
  place-items: center;
  color: var(--nn-text-muted);
  font: inherit;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 7px;
}

.side-more-panel-head button:hover {
  color: var(--nn-text);
  background: var(--nn-fill);
}

.side-more-mode {
  display: flex;
  width: 100%;
  min-height: 38px;
  align-items: center;
  gap: 0.55rem;
  padding: 0 0.62rem;
  color: var(--nn-text-soft);
  font: inherit;
  font-size: 0.76rem;
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 8px;
}

.side-more-mode:hover {
  color: var(--nn-text);
  background: rgb(91 206 250 / 12%);
}

.side-more-check {
  margin-left: auto;
  color: var(--nn-sky);
}

.side-more-hint {
  padding: 0.1rem 0.6rem;
  color: var(--nn-text-muted);
  font-size: 0.64rem;
}

.side-more-pop-enter-active {
  transition:
    opacity 0.2s ease,
    transform 0.26s cubic-bezier(0.22, 1, 0.36, 1);
}

.side-more-pop-leave-active {
  transition:
    opacity 0.14s ease,
    transform 0.14s ease;
}

.side-more-menu--desktop.side-more-pop-enter-from,
.side-more-menu--desktop.side-more-pop-leave-to {
  opacity: 0;
  transform: translateY(8px) scale(0.95);
}

.side-more-menu--mobile.side-more-pop-enter-from,
.side-more-menu--mobile.side-more-pop-leave-to {
  opacity: 0;
  transform: translateY(-7px) scale(0.96);
}

.side-more-panel-enter-active,
.side-more-panel-leave-active {
  transition:
    opacity 0.16s ease,
    transform 0.18s ease;
}

.side-more-panel-enter-from {
  opacity: 0;
  transform: translateY(-4px);
}

.side-more-panel-leave-to {
  opacity: 0;
  transform: translateY(3px);
}

@media (prefers-reduced-motion: reduce) {
  .side-more-pop-enter-active,
  .side-more-pop-leave-active,
  .side-more-panel-enter-active,
  .side-more-panel-leave-active,
  .side-more-action {
    transition: none;
  }
}
</style>
