<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  LayoutGrid,
  LoaderCircle,
  LockKeyhole,
  Rows3,
  SquarePen
} from 'lucide-vue-next'

type ViewMode = 'grid' | 'list'
type PublishState = 'ready' | 'checking' | 'blocked'

const { t } = useI18n()

const props = withDefaults(defineProps<{
  viewMode: ViewMode
  publishState?: PublishState
  blockedReason?: string
}>(), {
  publishState: 'ready',
  blockedReason: ''
})

const emit = defineEmits<{
  (event: 'update:viewMode', value: ViewMode): void
}>()

const select = (mode: ViewMode) => {
  if (mode === props.viewMode) return
  emit('update:viewMode', mode)
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <header class="feed-header">
    <div class="feed-heading">
      <p class="feed-eyebrow">
        COMMUNITY FEED
      </p>
      <h1 class="feed-title">
        {{ t('dynamics.header.title') }}
      </h1>
      <p class="feed-subtitle">
        {{ t('dynamics.header.subtitle') }}
      </p>
    </div>

    <div class="feed-actions">
      <div
        class="view-switch"
        role="group"
        :aria-label="t('dynamics.header.viewGroupAria')"
      >
        <button
          type="button"
          :class="{ 'is-active': viewMode === 'grid' }"
          :aria-pressed="viewMode === 'grid'"
          :aria-label="t('dynamics.header.gridAria')"
          :title="t('dynamics.header.gridAria')"
          @click="select('grid')"
        >
          <LayoutGrid
            :size="16"
            aria-hidden="true"
          />
          <span>{{ t('dynamics.header.gridLabel') }}</span>
        </button>
        <button
          type="button"
          :class="{ 'is-active': viewMode === 'list' }"
          :aria-pressed="viewMode === 'list'"
          :aria-label="t('dynamics.header.listAria')"
          :title="t('dynamics.header.listAria')"
          @click="select('list')"
        >
          <Rows3
            :size="16"
            aria-hidden="true"
          />
          <span>{{ t('dynamics.header.listLabel') }}</span>
        </button>
      </div>

      <NuxtLink
        v-if="publishState === 'ready'"
        to="/activities/new"
        class="publish-button"
      >
        <SquarePen
          :size="16"
          aria-hidden="true"
        />
        {{ t('dynamics.header.publish') }}
      </NuxtLink>

      <button
        v-else-if="publishState === 'checking'"
        type="button"
        class="publish-button publish-button--checking"
        disabled
        aria-busy="true"
      >
        <LoaderCircle
          :size="16"
          class="publish-spinner"
          aria-hidden="true"
        />
        {{ t('dynamics.header.checking') }}
      </button>

      <button
        v-else
        type="button"
        class="publish-button publish-button--blocked"
        disabled
        :title="blockedReason || t('dynamics.header.blockedTitle')"
      >
        <LockKeyhole
          :size="16"
          aria-hidden="true"
        />
        {{ t('dynamics.header.blocked') }}
      </button>
    </div>
  </header>
</template>

<style scoped>
.feed-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1.5rem;
  padding-bottom: 1.15rem;
  border-bottom: 1px solid var(--nn-line);
}

.feed-heading {
  display: grid;
  min-width: 0;
  gap: 0.3rem;
}

.feed-eyebrow {
  margin: 0;
  color: var(--nn-sky);
  font-size: 0.72rem;
  font-weight: 750;
  letter-spacing: 0.16em;
  line-height: 1.4;
}

.feed-title {
  margin: 0;
  color: var(--nn-text);
  font-size: clamp(1.85rem, 3.1vw, 2.35rem);
  font-weight: 680;
  letter-spacing: -0.02em;
  line-height: 1.15;
}

.feed-subtitle {
  margin: 0;
  color: var(--nn-text-muted);
  font-size: 0.86rem;
  line-height: 1.55;
}

.feed-actions {
  display: flex;
  min-width: 0;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.7rem;
}

.view-switch {
  display: inline-flex;
  flex: 0 0 auto;
  padding: 0.22rem;
  background: var(--nn-panel);
  border: 1px solid var(--nn-line);
  border-radius: 12px;
}

.view-switch button {
  display: inline-flex;
  min-height: 38px;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 0 0.72rem;
  color: var(--nn-text-muted);
  font: inherit;
  font-size: 0.76rem;
  font-weight: 600;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 9px;
  transition:
    color 0.2s ease,
    background-color 0.2s ease,
    box-shadow 0.2s ease;
}

@media (hover: hover) and (pointer: fine) {
  .view-switch button:hover {
    color: var(--nn-text);
  }

  .publish-button:hover {
    background: rgb(91 206 250 / 16%);
    border-color: rgb(91 206 250 / 56%);
  }

  .publish-button--checking:hover,
  .publish-button--blocked:hover {
    transform: none;
  }

  .publish-button--checking:hover {
    background: var(--nn-fill);
    border-color: var(--nn-line);
  }

  .publish-button--blocked:hover {
    background: rgb(248 113 113 / 8%);
    border-color: rgb(248 113 113 / 32%);
  }
}

.view-switch button:active {
  transform: scale(0.97);
}

.view-switch button.is-active {
  color: var(--nn-text);
  background: rgb(91 206 250 / 14%);
  box-shadow: inset 0 0 0 1px var(--nn-line-sky);
}

.publish-button {
  display: inline-flex;
  min-height: 44px;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.4rem;
  padding: 0 1rem;
  color: var(--nn-sky);
  font: inherit;
  font-size: 0.82rem;
  font-weight: 650;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  background: rgb(91 206 250 / 8%);
  border: 1px solid var(--nn-line-sky);
  border-radius: 12px;
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease,
    transform 0.16s ease;
}

.publish-button:active {
  transform: scale(0.98);
}

.publish-button:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

.publish-button--checking,
.publish-button--blocked {
  cursor: not-allowed;
}

.publish-button--checking {
  color: var(--nn-text-muted);
  background: var(--nn-fill);
  border-color: var(--nn-line);
}

.publish-button--blocked {
  color: var(--nn-danger);
  background: rgb(248 113 113 / 8%);
  border-color: rgb(248 113 113 / 32%);
}

.publish-spinner {
  animation: publish-spin 1s linear infinite;
}

@keyframes publish-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 900px) {
  .feed-header {
    align-items: stretch;
    flex-direction: column;
    gap: 1rem;
  }

  .feed-actions {
    justify-content: space-between;
    gap: 0.6rem;
  }
}

@media (max-width: 560px) {
  .feed-title {
    font-size: 1.8rem;
  }

  .view-switch {
    padding: 0.18rem;
  }

  .view-switch button {
    min-height: 44px;
    padding: 0 0.55rem;
    font-size: 0.74rem;
  }

  .publish-button {
    padding: 0 0.7rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .view-switch button,
  .publish-button {
    transition: none;
  }

  .publish-spinner {
    animation: none;
  }
}
</style>
