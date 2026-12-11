<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { Activity, Heart, Images, PencilLine, Repeat2, Star } from 'lucide-vue-next'

type UserSpaceSection = 'activity' | 'photos' | 'likes' | 'favorites' | 'reposts'

const props = withDefaults(defineProps<{
  account: string
  isOwner: boolean
  activeSection: UserSpaceSection
  showLikes?: boolean
  showFavorites?: boolean
}>(), {
  showLikes: true,
  showFavorites: true
})

const emit = defineEmits<{
  select: [section: UserSpaceSection]
}>()

const { t } = useI18n()

const sections = computed(() => [
  { id: 'activity' as const, label: t('space.sections.activity'), icon: Activity },
  { id: 'photos' as const, label: t('space.sections.photos'), icon: Images },
  { id: 'likes' as const, label: t('space.sections.likes'), icon: Heart },
  { id: 'favorites' as const, label: t('space.sections.favorites'), icon: Star },
  { id: 'reposts' as const, label: t('space.sections.reposts'), icon: Repeat2 }
])
const visibleSections = computed(() => sections.value.filter(section => (
  (section.id !== 'likes' || props.showLikes)
  && (section.id !== 'favorites' || props.showFavorites)
)))
const navLabel = computed(() => t('space.nav.label', { handle: `@${props.account}` }))
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <nav
    class="space-nav"
    :aria-label="navLabel"
  >
    <div class="space-nav-inner">
      <div
        class="space-nav-links"
        role="tablist"
        :aria-label="t('space.nav.tabsLabel')"
      >
        <button
          v-for="section in visibleSections"
          :key="section.id"
          type="button"
          class="space-nav-link"
          :class="{ active: activeSection === section.id }"
          role="tab"
          :aria-selected="activeSection === section.id"
          @click="emit('select', section.id)"
        >
          <component
            :is="section.icon"
            :size="19"
          />
          {{ section.label }}
        </button>
      </div>

      <NuxtLink
        v-if="isOwner"
        to="/settings/public-profile"
        class="space-edit-link"
        :aria-label="t('space.nav.editProfile')"
        :title="t('space.nav.editProfile')"
      >
        <PencilLine :size="16" />
        {{ t('space.nav.editProfile') }}
      </NuxtLink>
    </div>
  </nav>
</template>

<style scoped>
.space-nav {
  --space-nav-height: 52px;

  position: sticky;
  top: var(--nn-sticky-top, 0px);
  z-index: 30;
  background: color-mix(in srgb, var(--nn-raised) 88%, transparent);
  border-bottom: 1px solid rgb(148 163 184 / 14%);
  backdrop-filter: blur(18px);
}

.space-nav-inner {
  display: flex;
  width: min(100%, 1180px);
  height: var(--space-nav-height);
  min-height: var(--space-nav-height);
  align-items: stretch;
  justify-content: space-between;
  gap: 1rem;
  margin: 0 auto;
  padding: 0 clamp(1.2rem, 5vw, 4rem);
}

.space-nav-links {
  display: flex;
  height: 100%;
  min-width: 0;
  align-items: stretch;
  gap: 0;
  overflow-x: auto;
  scrollbar-width: none;
}

.space-nav-links::-webkit-scrollbar {
  display: none;
}

.space-nav-link,
.space-edit-link {
  display: inline-flex;
  min-height: 38px;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.4rem;
  padding: 0 0.8rem;
  color: var(--nn-text-muted);
  font: inherit;
  font-size: 0.9rem;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 0;
  transition:
    color 0.18s ease,
    background-color 0.18s ease;
}

.space-nav-link {
  width: auto;
  min-width: 120px;
  height: var(--space-nav-height);
  min-height: var(--space-nav-height);
  justify-content: center;
  padding-inline: 1.25rem;
}

.space-nav-link:hover,
.space-nav-link.active {
  color: var(--nn-text);
  background: rgb(91 206 250 / 14%);
}

.space-nav-link.active {
  box-shadow: inset 0 -2px var(--nn-sky);
}

.space-edit-link {
  align-self: center;
  color: var(--nn-sky);
  background: rgb(91 206 250 / 12%);
  border: 1px solid rgb(91 206 250 / 24%);
  border-radius: 8px;
}

.space-edit-link:hover {
  color: var(--nn-text);
  background: rgb(91 206 250 / 22%);
}

@media (max-width: 620px) {
  .space-nav {
    --space-nav-height: 48px;
  }

  .space-nav-inner {
    height: var(--space-nav-height);
    min-height: var(--space-nav-height);
    gap: 0.35rem;
    padding: 0 max(0.28rem, env(safe-area-inset-left));
  }

  .space-nav-links {
    height: 100%;
    flex: 1 1 auto;
    gap: 0;
    overflow: visible;
  }

  .space-nav-link {
    min-width: 0;
    height: var(--space-nav-height);
    min-height: var(--space-nav-height);
    flex: 1 1 0;
    justify-content: center;
    padding-inline: 0.35rem;
    font-size: 0.84rem;
  }

  .space-edit-link {
    width: 44px;
    height: 44px;
    flex: 0 0 44px;
    justify-content: center;
    padding: 0;
    font-size: 0;
  }
}
</style>
