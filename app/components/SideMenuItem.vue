<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { ChevronDown } from 'lucide-vue-next'
import {
  guardSideMenuAccess,
  sideMenuItemRequiresAuth
} from '@/utils/side-menu'
import type { SideMenuItem } from '@/utils/side-menu'

defineOptions({
  name: 'SideMenuItem'
})

const props = withDefaults(defineProps<{
  item: SideMenuItem
  isLoggedIn: boolean
  depth?: number
}>(), {
  depth: 0
})

const emit = defineEmits<{
  navigate: []
}>()

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
/** 菜单链接统一带语言前缀：当前语言是 ja 时 /dynamics 会解析成 /ja/dynamics。 */
const localePath = useLocalePath()
const hasChildren = computed(() => Boolean(props.item.children?.length))
const expanded = ref(props.depth === 0)
const isLocked = computed(() => (
  !props.isLoggedIn && sideMenuItemRequiresAuth(props.item)
))
const loginRequiredMessage = computed(() => t('navigation.requiresLogin'))
const label = computed(() => t(props.item.labelKey))

const isRouteActive = (item: Pick<SideMenuItem, 'to' | 'exact'>) => {
  if (!item.to) return false
  const targetPath = router.resolve(localePath(item.to)).path
  if (targetPath === '/' || item.exact) return route.path === targetPath
  return route.path === targetPath || route.path.startsWith(`${targetPath}/`)
}

const containsActiveRoute = (item: SideMenuItem): boolean => {
  if (isRouteActive(item)) return true
  return item.children?.some(containsActiveRoute) ?? false
}

const isActive = computed(() => (
  isRouteActive(props.item)
))
const hasActiveChild = computed(() => containsActiveRoute(props.item))

watch(
  () => [route.fullPath, hasActiveChild.value] as const,
  () => {
    if (hasActiveChild.value) expanded.value = true
  },
  { immediate: true }
)

const toggle = (event: MouseEvent) => {
  if (!guardSideMenuAccess(props.item, props.isLoggedIn, loginRequiredMessage.value)) {
    event.preventDefault()
    return
  }
  if (hasChildren.value) expanded.value = !expanded.value
}

const handleNavigate = (event: MouseEvent) => {
  if (!guardSideMenuAccess(props.item, props.isLoggedIn, loginRequiredMessage.value)) {
    event.preventDefault()
    return
  }
  emit('navigate')
}
const handleChildNavigate = () => {
  emit('navigate')
}

const badgeLabel = computed(() => (
  (props.item.badge ?? 0) > 99 ? '99+' : String(props.item.badge ?? 0)
))
const badgeText = computed(() => (
  (props.item.badge ?? 0) > 0
    ? `，${t('navigation.unreadCount', { count: props.item.badge })}`
    : ''
))
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <div class="side-menu-item">
    <div
      class="side-menu-row"
      :class="{
        'side-menu-row--active': isActive && !isLocked,
        'side-menu-row--group': hasChildren,
        'side-menu-row--locked': isLocked
      }"
      :style="{ '--menu-depth': depth }"
      :title="isLocked ? t('navigation.loginToUse') : undefined"
    >
      <NuxtLink
        v-if="item.to"
        :to="localePath(item.to)"
        class="side-menu-link"
        :aria-current="isActive && !isLocked ? 'page' : undefined"
        :aria-disabled="isLocked || undefined"
        :aria-label="isLocked ? `${label}${t('navigation.requiresLoginSuffix')}` : undefined"
        @click.capture="handleNavigate"
      >
        <UIcon
          v-if="item.icon"
          :name="item.icon"
          class="side-menu-icon"
        />
        <span class="side-menu-label">{{ label }}</span>
        <span
          v-if="(item.badge ?? 0) > 0"
          class="side-menu-badge"
          :aria-label="t('navigation.unreadCount', { count: item.badge ?? 0 })"
        >{{ badgeLabel }}</span>
        <span
          v-else
          class="sr-only"
        >{{ badgeText }}</span>
      </NuxtLink>
      <button
        v-else
        type="button"
        class="side-menu-link side-menu-link--button"
        :aria-expanded="expanded"
        :aria-disabled="isLocked || undefined"
        @click="toggle"
      >
        <UIcon
          v-if="item.icon"
          :name="item.icon"
          class="side-menu-icon"
        />
        <span class="side-menu-label">{{ label }}</span>
      </button>

      <button
        v-if="hasChildren"
        type="button"
        class="side-menu-chevron"
        :aria-label="`${expanded ? t('common.collapse') : t('common.expand')}${label}`"
        :aria-expanded="expanded"
        :aria-disabled="isLocked || undefined"
        @click="toggle"
      >
        <ChevronDown
          :size="16"
          :class="{ 'side-menu-chevron--expanded': expanded }"
        />
      </button>
    </div>

    <div
      v-show="hasChildren && expanded"
      class="side-menu-children"
    >
      <SideMenuItem
        v-for="child in item.children"
        :key="child.to || child.labelKey"
        :item="child"
        :is-logged-in="isLoggedIn"
        :depth="depth + 1"
        @navigate="handleChildNavigate"
      />
    </div>
  </div>
</template>

<style scoped>
.side-menu-item {
  width: 100%;
}

.side-menu-row {
  display: flex;
  min-height: 42px;
  align-items: center;
  padding-left: calc(var(--menu-depth, 0) * 14px);
  border-radius: 10px;
  transition: background-color 0.18s ease;
}

.side-menu-row:hover {
  background: var(--nn-fill);
}

.side-menu-row--active {
  background: rgb(91 206 250 / 14%);
  box-shadow: inset 0 0 0 1px var(--nn-line-sky);
}

.side-menu-row--locked {
  cursor: pointer;
  opacity: 0.42;
}

.side-menu-row--locked:hover {
  background: rgb(148 163 184 / 6%);
}

.side-menu-link {
  display: flex;
  min-width: 0;
  flex: 1;
  align-items: center;
  gap: 0.65rem;
  padding: 0.6rem 0.5rem;
  overflow: hidden;
  color: var(--nn-text-soft);
  font-size: 0.88rem;
  text-decoration: none;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.side-menu-link--button {
  width: 100%;
  font: inherit;
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;
}

.side-menu-row--active .side-menu-link {
  color: var(--nn-text);
  font-weight: 600;
}

.side-menu-row--locked .side-menu-link {
  color: var(--nn-text-muted);
}

.side-menu-icon {
  width: 22px;
  height: 22px;
  flex: 0 0 auto;
  font-size: 1.25rem;
}

.side-menu-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.side-menu-badge {
  display: inline-grid;
  min-width: 19px;
  height: 19px;
  flex: 0 0 auto;
  padding: 0 0.28rem;
  margin-left: auto;
  color: var(--nn-ink);
  font-size: 0.68rem;
  font-weight: 700;
  line-height: 1;
  place-items: center;
  background: var(--nn-sky);
  border: 1px solid rgb(91 206 250 / 42%);
  border-radius: 999px;
  box-shadow: 0 3px 12px rgb(91 206 250 / 38%);
}

.side-menu-chevron {
  display: inline-flex;
  width: 32px;
  height: 32px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  margin-right: 4px;
  padding: 0;
  color: var(--nn-text-muted);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 8px;
}

.side-menu-chevron:hover {
  color: var(--nn-text);
  background: var(--nn-fill);
}

.side-menu-chevron svg {
  transition: transform 0.18s ease;
}

.side-menu-chevron--expanded {
  transform: rotate(180deg);
}

.side-menu-children {
  display: grid;
  gap: 2px;
  margin-top: 2px;
}
</style>
