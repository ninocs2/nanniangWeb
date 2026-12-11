<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  CalendarHeart,
  Compass,
  ImagePlus,
  ShoppingBag
} from 'lucide-vue-next'
import type { InterestCircleContentType } from '@/api/interestCircles'

const emit = defineEmits<{
  select: [type: InterestCircleContentType]
}>()

const { t } = useI18n()

const entries = [
  {
    key: 'share',
    type: 'TALK',
    labelKey: 'circles.dock.entries.share.label',
    descriptionKey: 'circles.dock.entries.share.description',
    icon: ImagePlus,
    actionKey: 'circles.dock.entries.share.action'
  },
  {
    key: 'discovery',
    type: 'DISCOVERY',
    labelKey: 'circles.dock.entries.discovery.label',
    descriptionKey: 'circles.dock.entries.discovery.description',
    icon: Compass,
    actionKey: 'circles.dock.entries.discovery.action'
  },
  {
    key: 'recommendation',
    type: 'RECOMMENDATION',
    labelKey: 'circles.dock.entries.recommendation.label',
    descriptionKey: 'circles.dock.entries.recommendation.description',
    icon: ShoppingBag,
    actionKey: 'circles.dock.entries.recommendation.action'
  },
  {
    key: 'meetup',
    type: 'MEETUP',
    labelKey: 'circles.dock.entries.meetup.label',
    descriptionKey: 'circles.dock.entries.meetup.description',
    icon: CalendarHeart,
    actionKey: 'circles.dock.entries.meetup.action'
  }
] as const
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <section
    class="publish-dock"
    aria-labelledby="publish-dock-title"
  >
    <header class="section-heading">
      <div>
        <p>{{ t('circles.dock.kicker') }}</p>
        <h2 id="publish-dock-title">
          {{ t('circles.dock.title') }}
        </h2>
      </div>
    </header>

    <div class="publish-grid">
      <button
        v-for="entry in entries"
        :key="entry.key"
        type="button"
        class="publish-entry is-available"
        :aria-label="t(entry.labelKey)"
        @click="emit('select', entry.type)"
      >
        <span
          class="publish-icon"
          aria-hidden="true"
        >
          <component
            :is="entry.icon"
            :size="21"
          />
        </span>
        <span class="publish-copy">
          <strong>{{ t(entry.labelKey) }}</strong>
          <small>{{ t(entry.descriptionKey) }}</small>
        </span>
        <span class="publish-action">{{ t(entry.actionKey) }}</span>
      </button>
    </div>
  </section>
</template>

<style scoped>
.publish-dock {
  position: relative;
  padding: 1.15rem;
  background: var(--nn-room-panel);
  border: 1px solid var(--nn-room-line);
  border-radius: 16px;
  animation: nn-room-reveal 430ms var(--nn-room-ease) 100ms both;
}

.section-heading p {
  margin: 0 0 0.2rem;
  color: var(--nn-room-text-dim);
  font-size: 0.68rem;
  letter-spacing: 0.1em;
}

.section-heading h2 {
  margin: 0;
  color: var(--nn-room-text);
  font-size: 1.04rem;
  font-weight: 620;
}

.publish-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.65rem;
  margin-top: 1rem;
}

.publish-entry {
  display: grid;
  position: relative;
  min-width: 0;
  min-height: 94px;
  grid-template-columns: 34px minmax(0, 1fr);
  grid-template-rows: auto 1fr;
  gap: 0.45rem 0.65rem;
  padding: 0.85rem;
  color: var(--nn-room-text-dim);
  font: inherit;
  text-align: left;
  background: var(--nn-room-card);
  border: 1px solid var(--nn-room-line);
  border-radius: 12px;
  transition:
    background-color 0.24s ease,
    border-color 0.24s ease,
    opacity 0.2s ease,
    transform 0.24s var(--nn-room-ease);
}

.publish-entry.is-available {
  cursor: pointer;
}

@media (hover: hover) and (pointer: fine) {
  .publish-entry.is-available:hover {
    background: color-mix(in srgb, var(--nn-room-card) 88%, var(--circle-accent));
    border-color: color-mix(in srgb, var(--circle-accent, #5bcefa) 32%, var(--nn-room-line));
    transform: translateY(-2px);
  }
}

.publish-entry.is-available:active {
  transform: scale(0.985);
}

.publish-icon {
  display: grid;
  width: 34px;
  height: 34px;
  color: var(--nn-room-text-soft);
  background: color-mix(in srgb, var(--nn-room-text) 6%, transparent);
  border-radius: 10px;
  place-items: center;
  transition:
    color 0.22s ease,
    background-color 0.22s ease;
}

.is-available .publish-icon {
  color: var(--circle-accent, #5bcefa);
  background: color-mix(in srgb, var(--circle-accent, #5bcefa) 12%, transparent);
}

.publish-copy {
  display: grid;
  min-width: 0;
  align-content: start;
  gap: 0.2rem;
}

.publish-copy strong {
  color: var(--nn-room-text);
  font-size: 0.84rem;
  font-weight: 620;
}

.publish-copy small {
  color: var(--nn-room-text-dim);
  font-size: 0.7rem;
  line-height: 1.45;
}

.publish-action {
  grid-column: 1 / -1;
  justify-self: start;
  padding: 0.18rem 0.45rem;
  color: var(--nn-room-text-dim);
  font-size: 0.62rem;
  background: color-mix(in srgb, var(--nn-room-text) 5%, transparent);
  border-radius: 999px;
  transition:
    color 0.2s ease,
    background-color 0.2s ease;
  color: var(--nn-room-text-soft);
}

@media (max-width: 760px) {
  .publish-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (prefers-reduced-motion: reduce) {
  .publish-dock,
  .publish-entry,
  .publish-icon {
    animation: none;
    transition: none;
  }

  .publish-entry.is-available:hover,
  .publish-entry.is-available:active {
    transform: none;
  }
}
</style>
