<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  LoaderCircle,
  MoreHorizontal,
  Pin,
  PinOff,
  Trash2,
  UserCheck,
  UserPlus
} from 'lucide-vue-next'
import type { DynamicItem } from '@/api/dynamics'
import { publicProfilePath } from '@/api/users'

const props = withDefaults(defineProps<{
  dynamic: DynamicItem
  defaultAvatar: string
  timeLabel: string
  isOwnDynamic?: boolean
  following?: boolean
  followerCount?: number
  followBusy?: boolean
  pinning?: boolean
  deleting?: boolean
}>(), {
  isOwnDynamic: false,
  following: false,
  followerCount: 0,
  followBusy: false,
  pinning: false,
  deleting: false
})

const emit = defineEmits<{
  'follow': []
  'toggle-pin': []
  'delete': []
}>()

const { t } = useI18n()
const { formatNumber } = useLocaleIntl()

const authorName = computed(() => (
  props.dynamic.userName?.trim() || props.dynamic.userAccount
))

const avatarFailed = ref(false)
const avatarSrc = computed(() => (
  !avatarFailed.value && props.dynamic.userAvatarUrl
    ? props.dynamic.userAvatarUrl
    : props.defaultAvatar
))
watch(() => props.dynamic.userAvatarUrl, () => {
  avatarFailed.value = false
})

/* 粉丝数过万时压缩成「1.2万 / 12K」这类紧凑写法，分隔符与量级都由当前语言决定。 */
const compactCount = (value: number) => {
  const count = Number.isFinite(value) && value > 0 ? value : 0
  return count >= 10000
    ? formatNumber(count, { notation: 'compact', maximumFractionDigits: 1 })
    : formatNumber(count)
}

/* ---------------- 更多操作菜单 ---------------- */

const menuOpen = ref(false)
const menuWrap = ref<HTMLElement | null>(null)
const menuTrigger = ref<HTMLButtonElement | null>(null)
const menuPanel = ref<HTMLElement | null>(null)

const closeMenu = (restoreFocus = false) => {
  if (!menuOpen.value) return
  menuOpen.value = false
  if (restoreFocus) menuTrigger.value?.focus({ preventScroll: true })
}

const openMenu = async () => {
  menuOpen.value = true
  await nextTick()
  menuPanel.value?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true })
}

const toggleMenu = () => {
  if (menuOpen.value) closeMenu(true)
  else void openMenu()
}

const handleDocumentPointerDown = (event: PointerEvent) => {
  if (!menuOpen.value) return
  if (!menuWrap.value?.contains(event.target as Node)) closeMenu()
}

const handleDocumentKeydown = (event: KeyboardEvent) => {
  if (!menuOpen.value) return
  if (event.key === 'Escape') {
    event.preventDefault()
    closeMenu(true)
    return
  }
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  const items = Array.from(
    menuPanel.value?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []
  )
  if (!items.length) return
  event.preventDefault()
  const index = items.indexOf(document.activeElement as HTMLButtonElement)
  const next = event.key === 'ArrowDown'
    ? (index + 1) % items.length
    : (index - 1 + items.length) % items.length
  items[next]?.focus({ preventScroll: true })
}

watch(menuOpen, (open) => {
  if (!import.meta.client) return
  if (open) {
    document.addEventListener('pointerdown', handleDocumentPointerDown)
    document.addEventListener('keydown', handleDocumentKeydown)
    return
  }
  document.removeEventListener('pointerdown', handleDocumentPointerDown)
  document.removeEventListener('keydown', handleDocumentKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleDocumentPointerDown)
  document.removeEventListener('keydown', handleDocumentKeydown)
})

const requestPin = () => {
  closeMenu()
  emit('toggle-pin')
}

const requestDelete = () => {
  closeMenu()
  emit('delete')
}

/* 让触发按钮在确认弹窗打开前拿到焦点，关闭后焦点能回到这里。 */
const requestFollow = (event: MouseEvent) => {
  const target = event.currentTarget
  if (target instanceof HTMLElement) target.focus({ preventScroll: true })
  emit('follow')
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <header class="detail-author">
    <NuxtLink
      :to="publicProfilePath(dynamic.userAccount)"
      class="detail-author-link"
      :aria-label="t('dynamics.user.profileAria', { name: authorName })"
    >
      <img
        class="nn-ring detail-avatar"
        :src="avatarSrc"
        :alt="t('dynamics.user.avatarAlt', { name: authorName })"
        width="52"
        height="52"
        decoding="async"
        @error="avatarFailed = true"
      >
      <span class="detail-author-meta">
        <span class="detail-author-name-row">
          <strong class="detail-author-name">{{ authorName }}</strong>
          <em
            v-if="dynamic.pinned"
            class="detail-pin"
            :title="t('dynamics.card.pinnedTitle')"
          >
            <Pin
              :size="11"
              aria-hidden="true"
            />
            {{ t('dynamics.card.pinned') }}
          </em>
        </span>
        <span class="detail-author-sub">
          <span class="detail-handle">@{{ dynamic.userAccount }}</span>
          <span
            class="detail-dot"
            aria-hidden="true"
          >·</span>
          <time
            class="detail-time"
            :datetime="dynamic.createdAt"
            :title="timeLabel"
          >{{ timeLabel }}</time>
        </span>
      </span>
    </NuxtLink>

    <div class="detail-author-actions">
      <button
        v-if="!isOwnDynamic"
        type="button"
        class="detail-follow"
        :class="{ 'is-following': following }"
        :disabled="followBusy"
        :aria-pressed="following"
        :aria-label="following
          ? t('dynamics.follow.followingAria', { name: authorName })
          : t('dynamics.follow.followAria', { name: authorName })"
        @click="requestFollow"
      >
        <LoaderCircle
          v-if="followBusy"
          :size="15"
          class="follow-spinner"
          aria-hidden="true"
        />
        <UserCheck
          v-else-if="following"
          :size="15"
          aria-hidden="true"
        />
        <UserPlus
          v-else
          :size="15"
          aria-hidden="true"
        />
        <span class="follow-label">
          {{ following ? t('dynamics.follow.following') : t('dynamics.follow.follow') }}
        </span>
        <span class="follow-count">{{ compactCount(followerCount) }}</span>
      </button>

      <div
        v-else
        ref="menuWrap"
        class="detail-more-wrap"
      >
        <button
          ref="menuTrigger"
          type="button"
          class="detail-more-trigger"
          :class="{ 'is-open': menuOpen }"
          :aria-label="t('dynamics.detail.moreAria')"
          aria-haspopup="menu"
          :aria-expanded="menuOpen"
          @click.stop="toggleMenu"
        >
          <MoreHorizontal
            :size="19"
            aria-hidden="true"
          />
        </button>

        <Transition name="more-menu">
          <div
            v-if="menuOpen"
            ref="menuPanel"
            class="detail-more-menu"
            role="menu"
            :aria-label="t('dynamics.detail.menuAria')"
          >
            <button
              type="button"
              role="menuitem"
              :disabled="pinning"
              @click="requestPin"
            >
              <PinOff
                v-if="dynamic.pinned"
                :size="15"
                aria-hidden="true"
              />
              <Pin
                v-else
                :size="15"
                aria-hidden="true"
              />
              {{ pinning
                ? t('dynamics.detail.pinning')
                : (dynamic.pinned ? t('dynamics.detail.unpin') : t('dynamics.detail.pin')) }}
            </button>
            <button
              type="button"
              role="menuitem"
              class="is-danger"
              :disabled="deleting"
              @click="requestDelete"
            >
              <Trash2
                :size="15"
                aria-hidden="true"
              />
              {{ t('dynamics.detail.delete') }}
            </button>
          </div>
        </Transition>
      </div>
    </div>
  </header>
</template>

<style scoped>
.detail-author {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid var(--nn-line);
  animation: detail-rise 0.4s cubic-bezier(0.22, 1, 0.36, 1) backwards;
}

.detail-author-link {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.75rem;
  color: inherit;
  text-decoration: none;
}

.detail-avatar {
  width: 52px;
  height: 52px;
  flex: 0 0 auto;
  object-fit: cover;
  border-radius: 50%;
}

.detail-author-meta {
  display: grid;
  min-width: 0;
  gap: 0.2rem;
}

.detail-author-name-row {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.4rem;
}

.detail-author-name {
  min-width: 0;
  overflow: hidden;
  color: var(--nn-text);
  font-size: 1.06rem;
  font-weight: 680;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: color 0.2s ease;
}

.detail-pin {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.15rem;
  padding: 0.03rem 0.38rem;
  color: var(--nn-sky);
  font-size: 0.68rem;
  font-style: normal;
  font-weight: 650;
  line-height: 1.5;
  background: rgb(91 206 250 / 12%);
  border-radius: 999px;
}

.detail-author-sub {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.28rem;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
  line-height: 1.45;
}

.detail-handle {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.detail-dot {
  flex: 0 0 auto;
}

.detail-time {
  flex: 0 0 auto;
  white-space: nowrap;
}

.detail-author-actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.55rem;
}

.detail-follow {
  display: inline-flex;
  min-height: 40px;
  align-items: center;
  gap: 0.35rem;
  padding: 0 0.85rem;
  color: var(--nn-sky);
  font: inherit;
  font-size: 0.8rem;
  font-weight: 650;
  cursor: pointer;
  background: rgb(91 206 250 / 10%);
  border: 1px solid var(--nn-line-sky);
  border-radius: 999px;
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    transform 0.16s ease;
}

.detail-follow:active {
  transform: scale(0.98);
}

.detail-follow.is-following {
  color: var(--nn-text-soft);
  background: var(--nn-fill);
  border-color: var(--nn-line);
}

.detail-follow:disabled {
  cursor: wait;
  opacity: 0.62;
}

.follow-count {
  color: var(--nn-text-muted);
  font-size: 0.72rem;
  font-weight: 550;
}

.follow-spinner {
  animation: follow-spin 0.9s linear infinite;
}

.detail-more-wrap {
  position: relative;
}

.detail-more-trigger {
  display: inline-flex;
  width: 40px;
  height: 40px;
  align-items: center;
  justify-content: center;
  padding: 0;
  color: var(--nn-text-muted);
  cursor: pointer;
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
  border-radius: 50%;
  transition:
    color 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease;
}

.detail-more-trigger.is-open {
  color: var(--nn-text);
  background: var(--nn-fill-hover);
  border-color: var(--nn-line-sky);
}

.detail-more-menu {
  display: grid;
  position: absolute;
  top: calc(100% + 0.45rem);
  right: 0;
  z-index: 30;
  width: 156px;
  gap: 0.15rem;
  padding: 0.35rem;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: 12px;
  box-shadow: var(--nn-shadow);
}

.detail-more-menu button {
  display: inline-flex;
  min-height: 40px;
  align-items: center;
  gap: 0.45rem;
  padding: 0 0.7rem;
  color: var(--nn-text-soft);
  font: inherit;
  font-size: 0.8rem;
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 8px;
}

.detail-more-menu button.is-danger {
  color: var(--nn-danger);
}

.detail-more-menu button:disabled {
  cursor: wait;
  opacity: 0.55;
}

@keyframes detail-rise {
  from {
    opacity: 0;
    transform: translate3d(0, 8px, 0);
  }

  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes follow-spin {
  to {
    transform: rotate(360deg);
  }
}

.more-menu-enter-active,
.more-menu-leave-active {
  transition:
    opacity 0.16s ease,
    transform 0.16s ease;
}

.more-menu-enter-from,
.more-menu-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

:global(html.light) .detail-more-menu {
  box-shadow: 0 12px 30px rgb(20 24 36 / 14%);
}

@media (hover: hover) and (pointer: fine) {
  .detail-author-link:hover .detail-author-name {
    color: var(--nn-sky);
  }

  .detail-follow:hover {
    background: rgb(91 206 250 / 18%);
    border-color: rgb(91 206 250 / 56%);
  }

  .detail-follow.is-following:hover {
    background: var(--nn-fill-hover);
    border-color: var(--nn-line-sky);
  }

  .detail-more-trigger:hover {
    color: var(--nn-text);
    background: var(--nn-fill-hover);
    border-color: var(--nn-line-sky);
  }

  .detail-more-menu button:hover {
    color: var(--nn-text);
    background: var(--nn-fill);
  }

  .detail-more-menu button.is-danger:hover {
    color: #fecaca;
    background: rgb(239 68 68 / 10%);
  }
}

@media (max-width: 560px) {
  .detail-author {
    align-items: flex-start;
    gap: 0.6rem;
  }

  .detail-avatar {
    width: 46px;
    height: 46px;
  }

  .detail-author-link {
    gap: 0.6rem;
  }

  .detail-author-name {
    font-size: 1rem;
  }

  .detail-author-sub {
    flex-wrap: wrap;
    font-size: 0.74rem;
  }

  .detail-follow {
    min-height: 44px;
    padding: 0 0.7rem;
  }

  .follow-count {
    display: none;
  }

  .detail-more-trigger {
    width: 44px;
    height: 44px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .detail-author {
    animation: none;
  }

  .detail-follow,
  .detail-more-trigger,
  .more-menu-enter-active,
  .more-menu-leave-active {
    transition: none;
  }

  .follow-spinner {
    animation: none;
  }
}
</style>
