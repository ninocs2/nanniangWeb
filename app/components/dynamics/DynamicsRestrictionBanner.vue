<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { ShieldAlert } from 'lucide-vue-next'
import type { UserRestrictionStatus } from '@/api/users'

const props = defineProps<{
  restriction: UserRestrictionStatus
  deadline: string
}>()

const { t } = useI18n()

type BannerTone = 'freeze' | 'mute' | 'login' | 'neutral'

const tone = computed<BannerTone>(() => {
  if (props.restriction.type === 'FREEZE') return 'freeze'
  if (props.restriction.type === 'MUTE') return 'mute'
  if (props.restriction.type === 'LOGIN_DENY') return 'login'
  return 'neutral'
})

const contentActionLabel = computed(() => (
  props.restriction.contentActionLabel
  || (props.restriction.contentAction === 'HIDE_ALL'
    ? t('dynamics.restriction.contentHidden')
    : t('dynamics.restriction.contentKept'))
))

const spaceLabel = computed(() => (
  props.restriction.spaceVisible
    ? t('dynamics.restriction.spacePublic')
    : t('dynamics.restriction.spaceHidden')
))

const spaceSentence = computed(() => (
  props.restriction.spaceVisible
    ? t('dynamics.restriction.spacePublicNote')
    : t('dynamics.restriction.spaceHiddenNote')
))

const contentSentence = computed(() => (
  props.restriction.contentAction === 'HIDE_ALL'
    ? t('dynamics.restriction.contentHiddenNote')
    : t('dynamics.restriction.contentKeptNote')
))
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <aside
    class="restriction-banner"
    :class="{
      'restriction-banner--freeze': tone === 'freeze',
      'restriction-banner--mute': tone === 'mute',
      'restriction-banner--login': tone === 'login',
      'restriction-banner--neutral': tone === 'neutral'
    }"
    role="alert"
  >
    <span class="restriction-icon">
      <ShieldAlert
        :size="20"
        aria-hidden="true"
      />
    </span>

    <div class="restriction-body">
      <strong class="restriction-title">
        {{ t('dynamics.restriction.title', { type: restriction.typeLabel }) }}
      </strong>
      <p class="restriction-reason">
        {{ restriction.reason }}
      </p>

      <div class="restriction-chips">
        <span class="restriction-chip">{{ contentActionLabel }}</span>
        <span class="restriction-chip">{{ spaceLabel }}</span>
        <span class="restriction-chip">{{ deadline }}</span>
      </div>

      <small class="restriction-note">
        {{ spaceSentence }}{{ contentSentence }}
      </small>
    </div>
  </aside>
</template>

<style scoped>
.restriction-banner {
  --restriction-accent: var(--nn-text-muted);
  --restriction-surface: rgb(148 163 184 / 10%);
  --restriction-border: rgb(148 163 184 / 26%);

  display: grid;
  grid-template-columns: 22px minmax(0, 1fr);
  align-items: start;
  gap: 0.8rem;
  padding: 0.95rem 1.05rem;
  margin-top: 1rem;
  color: var(--nn-text-soft);
  background: var(--restriction-surface);
  border: 1px solid var(--restriction-border);
  border-radius: 16px;
}

.restriction-banner--freeze {
  --restriction-accent: #fecaca;
  --restriction-surface: rgb(185 28 28 / 12%);
  --restriction-border: rgb(248 113 113 / 32%);
}

.restriction-banner--mute {
  --restriction-accent: #fde68a;
  --restriction-surface: rgb(180 83 9 / 12%);
  --restriction-border: rgb(245 158 11 / 30%);
}

.restriction-banner--login {
  --restriction-accent: #c7d2fe;
  --restriction-surface: rgb(79 70 229 / 12%);
  --restriction-border: rgb(129 140 248 / 32%);
}

.restriction-icon {
  display: grid;
  width: 22px;
  height: 22px;
  color: var(--restriction-accent);
  place-items: center;
}

.restriction-body {
  display: grid;
  min-width: 0;
  gap: 0.3rem;
}

.restriction-title {
  color: var(--restriction-accent);
  font-size: 0.88rem;
  font-weight: 650;
  line-height: 1.45;
}

.restriction-reason {
  margin: 0;
  color: var(--nn-text-soft);
  font-size: 0.82rem;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.restriction-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin-top: 0.15rem;
}

.restriction-chip {
  display: inline-flex;
  align-items: center;
  padding: 0.12rem 0.5rem;
  color: var(--restriction-accent);
  font-size: 0.7rem;
  font-weight: 600;
  line-height: 1.6;
  background: rgb(255 255 255 / 6%);
  border: 1px solid var(--restriction-border);
  border-radius: 999px;
}

.restriction-note {
  display: block;
  margin-top: 0.15rem;
  color: var(--nn-text-muted);
  font-size: 0.72rem;
  line-height: 1.55;
}

@media (max-width: 560px) {
  .restriction-banner {
    grid-template-columns: minmax(0, 1fr);
    gap: 0.45rem;
    padding: 0.85rem 0.9rem;
  }

  .restriction-icon {
    display: none;
  }
}
</style>
