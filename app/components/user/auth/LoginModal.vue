<template>
  <div class="modal" :class="{ 'loading-active': isLoading }">
    <div class="modal-content">
      <!-- 使用loading.css定义的加载动画 -->
      <div class="loading-gif-container">
        <div class="loading-gif-wrapper">
          <div class="loading-gif"></div>
          <div class="status-dot"></div>
        </div>
      </div>

      <h2>用户登录</h2>

        <!-- 一步登录：同时输入账号和密码 -->
        <div>
          <div class="form-group">
            <div class="input-wrapper floating-label-wrapper">
              <input
                type="text"
                v-model="form.IdNbr"
                id="username"
                class="styled-input"
                :disabled="isLoading"
                @keyup.enter="!isLoading && form.IdNbr && form.password && handleLoginSubmit()"
                @focus="setFocused('username', true)"
                @blur="setFocused('username', false)"
              >
              <label for="username" :class="{ 'float': form.IdNbr || isFocused.username }">账号</label>
            </div>
          </div>

          <div class="form-group">
            <div class="input-wrapper floating-label-wrapper">
              <input
                :type="showPassword ? 'text' : 'password'"
                v-model="form.password"
                id="password"
                class="styled-input"
                :disabled="isLoading"
                @keyup.enter="!isLoading && form.IdNbr && form.password && handleLoginSubmit()"
                @focus="setFocused('password', true)"
                @blur="setFocused('password', false)"
              >
              <label for="password" :class="{ 'float': form.password || isFocused.password }">密码</label>
              <span
                class="password-toggle"
                @click="showPassword = !showPassword"
                :class="{ 'disabled': isLoading }"
              >
                <EyeOff v-if="showPassword" />
                <Eye v-else />
              </span>
            </div>
          </div>
          
          <div class="form-options">
            <div class="agreement-group">
              <label class="remember-me">
                <input type="checkbox" v-model="agreementChecked" />
                <div class="custom-checkbox">
                  <div class="checkmark">
                    <Check />
                  </div>
                </div>
                <span class="checkbox-text">
                  我已阅读并同意 <a href="/protocal/agreement.html" target="_blank" class="agreement-link">用户协议</a> 和 <a href="/protocal/privacyPolicy.html" target="_blank" class="agreement-link">隐私政策</a>
                </span>
              </label>
            </div>
            <router-link to="/user/ForgotPassword" 
                        class="forgot-password"
                        :class="{ disabled: isLoading }"
                        @click="$emit('close')"
            >忘记密码?</router-link>
          </div>

          <RippleButton
            :theme="isDarkMode ? 'dark' : 'light'"
            outlined
            :color="isDarkMode ? '#ffffff' : 'var(--accent-color)'"
            :borderColor="isDarkMode ? '#ffffff' : '#cccccc'"
            :textColor="isDarkMode ? '#ffffff' : 'var(--accent-color)'"
            :transparent="isDarkMode"
            :disabled="isLoading || !form.IdNbr || !form.password"
            @click="handleLoginSubmit"
            class="auth-ripple-btn"
          >
            {{ isLoading ? '登录中...' : '登录' }}
          </RippleButton>

          <div class="form-options bottom-options">
            <span>没有账号?</span>
            <router-link to="/user/Register" class="register-link">
            <span>注册</span>
          </router-link>
          </div>
        </div>

      <span class="close-btn" @click="$emit('close')" v-if="!isLoading">×</span>
    </div>
    
    <!-- 人机验证组件 -->
    <CaptchaComponent 
      v-if="showCaptcha" 
      @verify="handleCaptchaVerify" 
      @cancel="handleCaptchaCancel" 
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { Check, Eye, EyeOff } from 'lucide-vue-next'
import { alertService } from '@/utils/alertService'
import '@/assets/css/loading.css'
import RippleButton from '@/components/user/auth/RippleButton.vue'
import CaptchaComponent from '@/components/captcha/captcha.vue'

// 定义组件属性
const props = defineProps({
  show: {
    type: Boolean,
    default: false
  }
})

// 定义事件
const emit = defineEmits(['close', 'login-success'])

const form = reactive({
  IdNbr: '',
  password: ''
})

// 检测当前是否为深色模式
const isDarkMode = computed(() => {
  if (typeof document !== 'undefined') {
    return document.body.classList.contains('dark-theme');
  }
  return false;
});

// 加载状态
const isLoading = ref(false)

// 密码显示控制
const showPassword = ref(false)

// 人机验证状态
const showCaptcha = ref(false)
const geetestResult = ref<any>(null)

// 协议勾选状态
const agreementChecked = ref(false)

// 输入框焦点状态
const isFocused = ref({
  username: false,
  password: false
})

// 设置输入框焦点状态
const setFocused = (field: string, value: boolean) => {
  isFocused.value[field as keyof typeof isFocused.value] = value
}

onMounted(() => {
  // 监听全局键盘事件
  window.addEventListener('keydown', handleKeyDown)
})

onUnmounted(() => {
  // 组件卸载时移除事件监听
  window.removeEventListener('keydown', handleKeyDown)
})

// 处理键盘事件
const handleKeyDown = (event: KeyboardEvent) => {
  // 如果按下的是 Enter 键并且模态框显示
  if (event.key === 'Enter' && props.show) {
    if (form.IdNbr && form.password && !isLoading.value) {
      handleLoginSubmit()
    }
  }
}

// 在登录成功时触发事件
const handleLoginSuccess = () => {
  emit('login-success')
}

// 修改提交处理函数
const handleLoginSubmit = async () => {
  if (isLoading.value) return

  // 检查基础表单验证
  if (!form.IdNbr) {
    alertService.warning('请输入账号')
    return
  }
  
  if (!form.password) {
    alertService.warning('请输入密码')
    return
  }

  // 检查协议是否勾选
  if (!agreementChecked.value) {
    alertService.warning('请阅读并同意用户协议和隐私政策')
    return
  }

  // 显示人机验证
  showCaptcha.value = true
}

// 处理人机验证成功
const handleCaptchaVerify = (result: any) => {
  geetestResult.value = result
  showCaptcha.value = false
  alertService.info('登录接口尚未接入')
}

// 处理人机验证取消
const handleCaptchaCancel = () => {
  showCaptcha.value = false
  geetestResult.value = null
}
</script>

<style scoped>
@import '@/assets/css/auth-modal.css';

/* 模态框内的加载动画样式覆盖 */
.modal .loading-gif-container {
  position: absolute; /* 改为absolute而不是fixed */
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 10; /* 确保显示在模态框内容之上 */
}

/* 浮动标签样式 */
.floating-label-wrapper {
  position: relative;
}

.floating-label-wrapper label {
  position: absolute;
  left: 16px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--secondary-text, #999);
  transition: all 0.2s ease-in-out;
  pointer-events: none;
  font-size: 1rem;
  background: transparent;
  padding: 0 4px;
}

.floating-label-wrapper label.float {
  top: 0;
  font-size: 0.8rem;
  transform: translateY(-50%);
  background-color: var(--card-bg, rgba(255, 255, 255, 0.8));
  border-radius: 6px;
  z-index: 1;
  color: var(--accent-color, #1890ff);
}

.floating-label-wrapper .styled-input {
  padding-top: 16px;
  padding-bottom: 8px;
}

/* 登录特有的样式 */
.password-toggle {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  cursor: pointer;
  color: #999;
  transition: color 0.3s;
  display: flex;
  align-items: center;
  padding: 4px;
}

/* 涟漪按钮样式 */
.auth-ripple-btn {
  width: 100%;
  padding: 10px;
  font-size: 1.4rem;
  font-weight: 600;
  border-radius: 8px;
  margin-bottom: 1rem;
}

/* 底部选项样式 */
.bottom-options {
  text-align: center;
  margin-top: 10px;
  font-size: 0.9rem;
  color: var(--secondary-text, #666);
}

.register-link {
  color: var(--accent-color, #4a9eff);
  text-decoration: none;
  margin-left: 5px;
}

.register-link:hover {
  text-decoration: underline;
}

/* 添加响应式样式 */
@media (max-width: 480px) {
  .modal-content {
    padding: 2rem;
    width: 95%;
  }

  h2 {
    font-size: 1.6rem;
    margin-bottom: 1.5rem;
  }

  .styled-input {
    height: 40px;
    font-size: 0.95rem;
  }

  .password-toggle .el-icon {
    font-size: 16px;
  }

  .form-options {
    margin-bottom: 16px;
  }

  .checkbox-text,
  .forgot-password {
    font-size: 13px;
  }

  .floating-label-wrapper label {
    font-size: 0.95rem;
  }

  .floating-label-wrapper label.float {
    font-size: 0.75rem;
  }
}

/* 密码显示切换按钮样式 */
.password-toggle:hover {
  color: #666;
}

.password-toggle.disabled {
  cursor: not-allowed;
  color: #ccc;
}

/* 调整图标大小和样式 */
.password-toggle .el-icon {
  font-size: 18px;
}

/* 禁用状态样式优化 */
.styled-input:disabled {
  background: #f5f5f5;
  cursor: not-allowed;
  color: #999;
  border-color: #e8e8e8;
}

.styled-input:disabled::placeholder {
  color: #ccc;
}

/* 表单组间距优化 */
.form-group {
  margin-bottom: 20px;
}

/* 禁用状态样式 */
.forgot-password.disabled {
  color: #999;
  cursor: not-allowed;
  pointer-events: none;
}

/* 登录特有的样式 */
.form-options {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 1.5rem;
  flex-wrap: wrap; /* 允许在小屏幕上换行 */
}

.agreement-group {
  flex: 1;
  margin-right: 10px;
  margin-bottom: 0.5rem;
}

.forgot-password {
  flex-shrink: 0; /* 防止压缩 */
  color: var(--accent-color);
  text-decoration: none;
  transition: color 0.3s;
  white-space: nowrap; /* 防止文本换行 */
  margin-top: 0.5rem;
}

/* 确保复选框和文本对齐 */
.remember-me {
  display: flex;
  align-items: flex-start;
}

.checkbox-text {
  padding-top: 2px;
}

.forgot-password:hover {
  color: var(--accent-hover);
}

/* 确保模态框内容在切换时保持平滑过渡 */
.modal-content {
  position: relative;
  transition: all 0.3s ease;
}

/* 深色模式适配 */
:root {
  --card-bg: rgba(250, 250, 250, 0.8);
  --border-color: #eaeaea;
}

.dark-theme {
  --card-bg: rgba(40, 40, 50, 0.8);
  --border-color: #444;
}

/* 用户协议文本样式 */
.agreement-text {
  font-size: 0.85rem;
  color: var(--secondary-text, #666);
  line-height: 1.4;
}

.agreement-link {
  color: var(--accent-color);
  text-decoration: none;
}

.agreement-link:hover {
  text-decoration: underline;
}
</style>
