<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { LogOut, Settings, ShieldCheck, User } from 'lucide-vue-next'
import type { AuthUser } from '@/api/auth'
import { alertService } from '@/utils/alertService'

interface UserCardInfo {
  nickname?: string
  avatar?: string
  auth?: string
  isCertified?: boolean
}

const props = withDefaults(defineProps<{
  position?: 'top' | 'bottom' | 'left' | 'right'
  offset?: number
  type?: 'normal' | 'user-card'
  isLoggedIn?: boolean
  userInfo?: AuthUser | UserCardInfo | null
  userLoginId?: string
  defaultAvatar?: string
  onLogout?: () => void
  forceShow?: boolean
  closeDelay?: number
}>(), {
  position: 'top',
  offset: 15,
  type: 'normal',
  isLoggedIn: false,
  userInfo: null,
  userLoginId: '',
  defaultAvatar: '/yuban.png',
  onLogout: undefined,
  forceShow: false,
  closeDelay: 120
})

const router = useRouter()
const isVisible = ref(false)
const isHoveringCard = ref(false)
const triggerRef = ref<HTMLElement | null>(null)
let closeTimer: number | undefined

const displayUserInfo = computed(() => {
  const info = props.userInfo
  if (!info) {
    return {
      nickname: '',
      avatar: '',
      auth: '',
      isCertified: false
    }
  }

  if ('userName' in info) {
    return {
      nickname: info.userName,
      avatar: info.avatarUrl || '',
      auth: '',
      isCertified: false
    }
  }

  return {
    nickname: info.nickname || '',
    avatar: info.avatar || '',
    auth: info.auth || '',
    isCertified: Boolean(info.isCertified)
  }
})

const tipClass = computed(() => ({
  'tip-top': props.position === 'top',
  'tip-bottom': props.position === 'bottom',
  'tip-left': props.position === 'left',
  'tip-right': props.position === 'right'
}))

const tipPosition = computed(() => {
  return {
    '--tip-offset': `${props.offset}px`
  }
})

const clearCloseTimer = () => {
  if (closeTimer !== undefined) {
    window.clearTimeout(closeTimer)
    closeTimer = undefined
  }
}

const showTip = () => {
  clearCloseTimer()
  isVisible.value = true
}

const handleTriggerLeave = () => {
  clearCloseTimer()
  closeTimer = window.setTimeout(() => {
    if (!isHoveringCard.value) isVisible.value = false
  }, props.closeDelay)
}

const handleCardEnter = () => {
  isHoveringCard.value = true
  clearCloseTimer()
}

const handleCardLeave = () => {
  isHoveringCard.value = false
  clearCloseTimer()
  closeTimer = window.setTimeout(() => {
    isVisible.value = false
  }, props.closeDelay)
}

const hideTip = () => {
  isHoveringCard.value = false
  isVisible.value = false
  clearCloseTimer()
}

const handleLogin = () => {
  hideTip()
  void router.push('/taffy')
}

const handleSpaceClick = () => {
  hideTip()
  alertService.info('个人空间功能暂未开放')
}

const handleAccountClick = () => {
  hideTip()
  alertService.info('账户设置功能暂未开放')
}

const handleLogoutClick = () => {
  hideTip()
  props.onLogout?.()
}

watch(() => props.forceShow, (value) => {
  if (value) {
    isVisible.value = true
  } else if (!isHoveringCard.value) {
    isVisible.value = false
  }
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <div class="hover-tip-container">
    <!-- 触发元素插槽 -->
    <div
      ref="triggerRef"
      class="trigger-wrapper"
      tabindex="0"
      @mouseenter="showTip"
      @mouseleave="handleTriggerLeave"
      @focusin="showTip"
      @focusout="handleTriggerLeave"
      @keydown.escape="hideTip"
    >
      <slot />
    </div>

    <!-- 提示框 -->
    <Transition name="slide-fade">
      <div
        v-show="isVisible"
        class="tip-content"
        :style="tipPosition"
        :class="[
          tipClass,
          {
            'user-card': type === 'user-card',
            'guest-card': type === 'user-card' && !isLoggedIn
          }
        ]"
        @mouseenter="handleCardEnter"
        @mouseleave="handleCardLeave"
      >
        <template v-if="type === 'user-card'">
          <div
            v-if="!isLoggedIn"
            class="user-info"
          >
            <div class="user-header">
              <div class="avatar-wrapper">
                <img
                  :src="defaultAvatar"
                  alt="默认头像"
                  class="hover-card-avatar"
                  @click="handleLogin"
                >
              </div>
              <div
                class="user-info-text"
                @click="handleLogin"
              >
                <div class="user-name">
                  未登录
                </div>
                <div class="user-id">
                  点击登录/注册
                </div>
              </div>
            </div>

            <div class="login-benefits">
              <div class="benefits-title">
                登录后你可以：
              </div>
              <div class="benefits-list">
                <div class="benefit-item">
                  <span class="benefit-dot">•</span>
                  发布帖子和评论
                </div>
                <div class="benefit-item">
                  <span class="benefit-dot">•</span>
                  与其他玩家互动
                </div>
                <div class="benefit-item">
                  <span class="benefit-dot">•</span>
                  获取更多游戏资讯
                </div>
              </div>
            </div>

            <div class="user-actions">
              <button
                type="button"
                class="action-button primary-action"
                @click="handleLogin"
              >
                立即登录
              </button>
            </div>
          </div>

          <div
            v-else
            class="user-info"
          >
            <div class="user-header">
              <div class="avatar-wrapper">
                <img
                  :src="displayUserInfo.avatar || defaultAvatar"
                  alt="用户头像"
                  class="hover-card-avatar"
                  @click="handleSpaceClick"
                >
                <ShieldCheck
                  v-if="displayUserInfo.isCertified"
                  :title="displayUserInfo.auth"
                  class="auth-icon"
                  :size="24"
                />
              </div>
              <div
                class="user-info-text"
                @click="handleSpaceClick"
              >
                <div class="user-name">
                  {{ displayUserInfo.nickname }}
                </div>
                <div class="user-id">
                  @{{ userLoginId }}
                </div>
              </div>
            </div>

            <div class="user-actions">
              <button
                type="button"
                class="action-button primary-action"
                @click="handleSpaceClick"
              >
                <User
                  class="button-icon"
                  :size="16"
                />
                个人空间
              </button>
              <button
                type="button"
                class="action-button secondary-action"
                @click="handleAccountClick"
              >
                <Settings
                  class="button-icon"
                  :size="16"
                />
                账户设置
              </button>
              <button
                type="button"
                class="action-button secondary-action logout"
                @click="handleLogoutClick"
              >
                <LogOut
                  class="button-icon"
                  :size="16"
                />
                退出登录
              </button>
            </div>
          </div>
        </template>

        <template v-else>
          <slot name="tip" />
        </template>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.hover-tip-container {
  position: relative;
  display: inline-block;
}

.trigger-wrapper {
  display: inline-block;
}

.tip-content {
  position: absolute;
  z-index: 1000;
  padding: 8px 12px;
  color: #fff;
  font-size: 14px;
  white-space: nowrap;
  pointer-events: auto;
  background: rgb(0 0 0 / 80%);
  border-radius: 6px;
  box-shadow: 0 4px 12px rgb(0 0 0 / 15%);
  opacity: 1;
  transform: translateX(-50%);
  transform-origin: top center;
  transition: all 0.2s ease;
  backdrop-filter: blur(4px);
}

.tip-content.user-card {
  transform-origin: top center;
}

.tip-bottom {
  top: calc(100% + var(--tip-offset, 10px));
  left: 50%;
}

.tip-top {
  bottom: calc(100% + var(--tip-offset, 10px));
  left: 50%;
}

.tip-left {
  top: 50%;
  right: calc(100% + var(--tip-offset, 10px));
  transform: translateY(-50%);
}

.tip-right {
  top: 50%;
  left: calc(100% + var(--tip-offset, 10px));
  transform: translateY(-50%);
}

.tip-content.tip-bottom.user-card {
  left: 50%;
  right: auto;
  transform: translateX(-50%);
}

.user-card {
  width: 320px;
  min-width: 320px;
  max-width: calc(100vw - 2rem);
  padding: 20px;
  color: #f8fafc;
  background: #0f172a;
  border: 1px solid rgb(148 163 184 / 18%);
  border-radius: 12px;
  box-shadow: 0 18px 42px rgb(0 0 0 / 38%);
  backdrop-filter: blur(10px);
}

.user-info {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.user-header {
  display: flex;
  flex-direction: column;
  gap: 16px;
  text-align: center;
}

.avatar-wrapper {
  position: relative;
  width: 90px;
  height: 90px;
  margin: 0 auto;
}

.hover-card-avatar {
  display: block;
  width: 90px;
  height: 90px;
  object-fit: cover;
  cursor: pointer;
  background: #0f172a;
  border: 2px solid rgb(148 163 184 / 42%);
  border-radius: 50%;
  box-shadow: 0 5px 16px rgb(0 0 0 / 26%);
}

.auth-icon {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 24px;
  height: 24px;
  padding: 2px;
  color: #38bdf8;
  background: #0f172a;
  border-radius: 50%;
  box-shadow: 0 2px 4px rgb(0 0 0 / 10%);
  transition: transform 0.2s ease;
}

.auth-icon:hover {
  transform: scale(1.1);
}

.user-name {
  color: #f8fafc;
  font-size: 16px;
  font-weight: 600;
}

.user-id {
  color: #94a3b8;
  font-size: 14px;
}

.user-info-text {
  padding: 4px;
  cursor: pointer;
  border-radius: 6px;
  transition: background-color 0.2s ease;
}

.user-info-text:hover {
  background-color: rgb(255 255 255 / 6%);
}

.user-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 12px;
}

.action-button {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 10px;
  color: #cbd5e1;
  font: inherit;
  font-size: 14px;
  font-weight: 500;
  text-align: center;
  cursor: pointer;
  background: rgb(255 255 255 / 6%);
  border: 1px solid rgb(255 255 255 / 8%);
  border-radius: 6px;
  transition: all 0.2s ease;
}

.action-button:hover {
  background: rgb(255 255 255 / 10%);
  transform: translateY(-1px);
}

.action-button.primary-action {
  color: #fff;
  background: linear-gradient(135deg, #60a5fa, #ec4899);
}

.action-button.logout {
  color: #ff4444;
}

.action-button.logout:hover {
  color: #ff4444;
  background: rgb(255 68 68 / 10%);
}

.button-icon {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  color: inherit;
  opacity: 0.7;
}

.login-benefits {
  padding: 12px 0;
  border-top: 1px solid rgb(255 255 255 / 10%);
  border-bottom: 1px solid rgb(255 255 255 / 10%);
}

.benefits-title {
  margin-bottom: 8px;
  color: #f8fafc;
  font-size: 14px;
  font-weight: 500;
}

.benefits-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.benefit-item {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #94a3b8;
  font-size: 13px;
}

.benefit-dot {
  color: #00aeff;
  font-size: 16px;
  line-height: 1;
}

.slide-fade-enter-active {
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.slide-fade-leave-active {
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}

.slide-fade-enter-from,
.slide-fade-leave-to {
  opacity: 0;
  transform: translateY(-10px) translateX(-50%);
}
</style>
