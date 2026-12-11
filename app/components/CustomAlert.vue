<!-- 自定义弹窗 -->
<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <div class="alert-container">
    <TransitionGroup name="fade">
      <div
        v-for="alert in alerts"
        :key="alert.id"
        class="custom-alert"
        :class="alert.type"
      >
        <div class="alert-content">
          <!-- 图标 -->
          <div class="alert-icon">
            <img
              :src="alertIcons[alert.type]"
              :alt="typeLabel(alert.type)"
              width="24"
              height="24"
              class="size-6"
            >
          </div>

          <!-- 消息内容 -->
          <div class="alert-message">
            {{ alert.message }}
          </div>

          <!-- 关闭按钮 -->
          <button
            type="button"
            :aria-label="translate('misc.alert.close')"
            class="close-button"
            @click="handleClose(alert.id)"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              class="text-white"
              aria-hidden="true"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>
        <!-- 进度条 -->
        <div class="progress-container">
          <div
            class="progress-bar"
            :style="{ width: alert.progress + '%' }"
          />
        </div>
      </div>
    </TransitionGroup>
  </div>
</template>

<script setup lang="ts">
import { ref, onUnmounted, watch, type PropType } from 'vue'

interface Alert {
  id: number
  type: string
  message: string
  progress: number
  endTime: number
}

const alertIcons: Record<string, string> = {
  error: '/svg/error.svg',
  warning: '/svg/warn.svg',
  success: '/svg/success.svg',
  info: '/svg/info.svg'
}

// 组件属性
const props = defineProps({
  show: { type: Boolean, default: false },
  type: {
    type: String,
    default: 'info',
    validator: (value: string) => ['error', 'warning', 'success', 'info'].includes(value)
  },
  message: { type: String, default: '' },
  duration: { type: Number, default: 5000 },
  /**
   * 翻译函数：提示条由 alertService 挂在独立的 Vue 应用上，取不到 Nuxt 的 i18n 注入，
   * 所以由调用方把当前语言的 t() 传进来（语言切换时会随渲染重新求值）。
   */
  translate: {
    type: Function as PropType<(key: string) => string>,
    default: (key: string) => key
  }
})

// 图标替代文字跟随提示类型：错误 / 警告 / 成功 / 提示
const typeLabel = (value: string) => props.translate(`misc.alert.type.${value}`)

const emit = defineEmits(['update:show'])

// 提示列表与状态管理
const alerts = ref<Alert[]>([])
let nextId = 1
let timer: number | null = null

// 更新所有提示的进度
const updateProgress = () => {
  const now = Date.now()
  let hasActiveAlerts = false

  alerts.value.forEach((alert) => {
    const remaining = Math.max(0, alert.endTime - now)
    alert.progress = (remaining / props.duration) * 100

    if (remaining <= 0) {
      handleClose(alert.id)
    } else {
      hasActiveAlerts = true
    }
  })

  if (hasActiveAlerts) {
    // 优先使用requestAnimationFrame，失败则使用setInterval
    try {
      timer = requestAnimationFrame(updateProgress)
    } catch {
      if (timer !== null) clearInterval(timer as unknown as number)
      timer = setInterval(updateProgress, 16) as unknown as number
    }
  } else {
    if (typeof timer === 'number') {
      clearInterval(timer)
    } else if (timer !== null) {
      cancelAnimationFrame(timer)
    }
    timer = null
  }
}

// 添加新提示
const addAlert = () => {
  const alert = {
    id: nextId++,
    type: props.type,
    message: props.message,
    progress: 100,
    endTime: Date.now() + props.duration
  }

  alerts.value.push(alert)

  if (timer === null) {
    try {
      timer = requestAnimationFrame(updateProgress)
    } catch {
      timer = setInterval(updateProgress, 16) as unknown as number
    }
  }

  // 重置show属性，以便下次能再次触发
  setTimeout(() => emit('update:show', false), 0)
}

// 关闭提示
const handleClose = (id: number) => {
  alerts.value = alerts.value.filter(a => a.id !== id)
}

// 监听show属性变化和组件生命周期
watch(() => props.show, (newVal) => {
  if (newVal) addAlert()
}, { immediate: true })

// 组件卸载时清理定时器
onUnmounted(() => {
  if (typeof timer === 'number') {
    clearInterval(timer)
  } else if (timer !== null) {
    cancelAnimationFrame(timer)
  }
})
</script>

<style scoped>
.alert-container {
  position: fixed;
  top: 20px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 9999;
  display: flex;
  flex-direction: column;
  align-items: center; /* 居中子元素，防止消失动画时宽度抽搐 */
  gap: 10px;
  pointer-events: none;
  width: 100%;
  max-width: 600px;
}

.custom-alert {
  min-width: 350px;
  max-width: 90%;
  border-radius: 8px;
  overflow: hidden;
  pointer-events: auto;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  position: relative;
}

/* 基础颜色转移到 custom-alert 上 */
.custom-alert.error { background-color: #ca0d00; }
.custom-alert.warning { background-color: #e38800; }
.custom-alert.success { background-color: #00af06; }
.custom-alert.info { background-color: var(--nn-sky-deep); }

.alert-content {
  padding: 16px 20px;
  display: flex;
  align-items: center;
  gap: 12px;
  position: relative;
  z-index: 2; /* 确保内容在深色倒计时上方 */
  background-color: transparent;
}

.alert-message {
  font-size: 15px;
  color: var(--nn-text);
  line-height: 1.5;
  flex: 1;
  word-break: break-word;
}

.alert-icon {
  flex-shrink: 0;
  display: flex;
  align-items: center;
}

.close-button {
  flex-shrink: 0;
  background: none;
  border: none;
  padding: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  transition: all 0.2s ease;
  -webkit-tap-highlight-color: transparent;
}

.close-button:hover { background-color: rgba(255, 255, 255, 0.4); }
.close-button:active { background-color: rgba(255, 255, 255, 0.6); }

/* 进度条：改为全组件背景覆盖作为倒计时 */
.progress-container {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: transparent;
  z-index: 1;
  pointer-events: none;
}

.progress-bar {
  height: 100%;
  background-color: rgba(0, 0, 0, 0.25); /* 深色遮罩作为倒计时背景 */
  transition: width 0.016s linear;
}

/* 动画效果：修复抽搐 */
.fade-enter-active, .fade-leave-active {
  transition: all 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
  transform-style: preserve-3d;
  backface-visibility: hidden;
}
.fade-leave-active {
  position: absolute;
  /* 移除 left/right/margin，依靠父元素的 align-items: center 保持原有位置和宽度 */
}
.fade-enter-from, .fade-leave-to {
  opacity: 0;
  transform: translateY(-20px) perspective(1000px) rotateX(90deg);
}
.fade-enter-to, .fade-leave-from {
  opacity: 1;
  transform: translateY(0) perspective(1000px) rotateX(0deg);
}
.fade-move { transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1); }

/* 移动设备适配 */
@media (max-width: 768px) {
  .custom-alert { min-width: 250px; max-width: 95%; }
  .alert-content { padding: 12px 16px; }
  .alert-message { font-size: 14px; }
}
</style>
