<template>
  <Transition name="captcha" appear>
    <div class="captcha-container" @click="handleBackgroundClick">
      <Transition name="modal" appear>
        <div class="captcha-modal" @click.stop>
          <div class="captcha-header">
            <h2 class="captcha-title">检测到爱丽丝请求,需要完成验证</h2>
          </div>
          <div class="captcha-content">
            <div class="image-container">
              <img 
                src="/picture/1735644923.png" 
                alt="人机验证" 
                class="captcha-image"
              />
              <!-- Geetest 人机验证容器 -->
              <div class="form-group">
                <div class="captcha-wrapper">
                  <div id="geetest-captcha-container"></div>
                </div>
              </div>
            </div>
          </div>
          <div class="captcha-actions">
            <button class="captcha-btn cancel" @click="handleCancel">取消</button>
          </div>
        </div>
      </Transition>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { onMounted, Transition } from 'vue'
import { useGeetestCaptcha, isGeetestReady } from '@/utils/captcha/geetest'

// 定义事件
const emit = defineEmits<{
  cancel: []
  verify: [result: any]
}>()

// 处理取消
const handleCancel = () => {
  emit('cancel')
}

// 处理背景点击
const handleBackgroundClick = () => {
  emit('cancel')
}

// 使用预初始化的Geetest验证码实例
onMounted(() => {
  // 检查验证码是否已经初始化
  if (isGeetestReady()) {
    useGeetestCaptcha({
      containerId: 'geetest-captcha-container',
      onSuccess: (result) => {
        emit('verify', result)
      },
      onReady: () => {
      }
    })
  } else {
    console.error('极验验证码尚未初始化，请检查应用启动时的初始化过程')
    // 可以选择显示错误信息或者重试
  }
})
</script>

<style scoped>
.captcha-container {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
}

.captcha-modal {
  background: rgba(255, 255, 255, 1);
  border-radius: 12px;
  padding: 12px 0;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
  max-width: 500px;
  text-align: center;
}

.captcha-header {
  margin-bottom: 20px;
}

.captcha-title {
  font-size: 1.5rem;
  font-weight: 600;
  color: #333;
  margin: 0;
}

.captcha-content {
  margin-bottom: 12px;
  display: flex;
  justify-content: center;
}

.image-container {
  position: relative;
  display: inline-block;
}

.captcha-image {
  width: 440px;
  height: 450px;
  object-fit: contain;
  border-radius: 8px;
}

.form-group {
  position: absolute;
  top: 60px; /* 可调整的Y坐标 */
  left: 10px; /* 可调整的X坐标 */
  z-index: 10;
}

.captcha-wrapper {
  background: rgba(255, 255, 255, 0.9);
  border-radius: 8px;
  padding: 10px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

#geetest-captcha-container {
  min-height: 50px;
  min-width: 200px;
}

.captcha-actions {
  display: flex;
  justify-content: center;
}

.captcha-btn {
  padding: 12px 44px;
  border: none;
  border-radius: 8px;
  font-size: 1rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.3s ease;
  min-width: 80px;
}

.captcha-btn:not(.cancel) {
  background: #3b82f6;
  color: white;
}

.captcha-btn:not(.cancel):hover {
  background: #2563eb;
}

.captcha-btn.cancel {
  background: #f3f4f6;
  color: #6b7280;
}

.captcha-btn.cancel:hover {
  background: #e5e7eb;
}

/* 动画效果 */
.captcha-enter-active {
  transition: all 0.3s ease;
}

.captcha-enter-from {
  opacity: 0;
}

.captcha-enter-to {
  opacity: 1;
}

.modal-enter-active {
  transition: all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.modal-enter-from {
  opacity: 0;
  transform: scale(0);
}

.modal-enter-to {
  opacity: 1;
  transform: scale(1);
}

/* 移动端适配 */
@media (max-width: 768px) {
  
  .captcha-image {
    width: 100%;
    max-width: 440px;
    height: auto;
    aspect-ratio: 440/450;
  }
  
  #geetest-captcha-container {
    min-width: 250px;
  }
  
  .captcha-title {
    font-size: 1.3rem;
  }
  
  .captcha-btn {
    width: auto;
    min-width: 120px;
  }
  
  .modal-enter-from {
    transform: scale(0);
  }
}
</style>