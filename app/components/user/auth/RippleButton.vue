<template>
  <button 
    class="ripple-button"
    @mousedown="createRipple"
    :class="[
      `theme-${theme}`, 
      outlined ? 'outlined' : '', 
      transparent ? 'transparent' : ''
    ]"
    :style="[customStyle, customBorderStyle]"
    :disabled="disabled">
    <span class="button-content"><slot></slot></span>
    <span 
      v-for="ripple in ripples" 
      :key="ripple.id" 
      class="ripple"
      :style="{
        top: ripple.top + 'px',
        left: ripple.left + 'px',
        width: ripple.size + 'px',
        height: ripple.size + 'px'
      }">
    </span>
  </button>
</template>

<script>
export default {
  name: 'RippleButton',
  props: {
    color: {
      type: String,
      default: '#1976d2'
    },
    textColor: {
      type: String,
      default: 'white'
    },
    borderColor: {
      type: String,
      default: ''
    },
    outlined: {
      type: Boolean,
      default: false
    },
    transparent: {
      type: Boolean,
      default: false
    },
    theme: {
      type: String,
      default: 'light',
      validator: (value) => ['light', 'dark'].includes(value)
    },
    disabled: {
      type: Boolean,
      default: false
    }
  },
  data() {
    return {
      ripples: [],
      nextKey: 0
    }
  },
  computed: {
    customStyle() {
      if (this.outlined || this.transparent) {
        return {
          backgroundColor: this.transparent ? 'transparent' : 'transparent',
          color: this.color
        }
      }
      return {
        backgroundColor: this.color,
        color: this.textColor
      }
    },
    customBorderStyle() {
      if (this.outlined) {
        return {
          borderColor: this.borderColor || this.color
        }
      }
      return {}
    }
  },
  methods: {
    createRipple(event) {
      if (this.disabled) return;
      
      const element = event.currentTarget;
      const rect = element.getBoundingClientRect();
      
      // 获取点击相对于按钮的位置
      const left = event.clientX - rect.left;
      const top = event.clientY - rect.top;
      
      // 计算涟漪大小 - 取按钮对角线长度的2倍
      const width = rect.width;
      const height = rect.height;
      const size = Math.sqrt(width * width + height * height) * 2;
      
      // 创建新的涟漪
      const ripple = {
        id: this.nextKey++,
        left: left - size / 2,
        top: top - size / 2,
        size: size
      };
      
      // 添加涟漪
      this.ripples.push(ripple);
      
      // 动画结束后移除涟漪
      setTimeout(() => {
        this.ripples = this.ripples.filter(r => r.id !== ripple.id);
      }, 800);
    }
  }
}
</script>

<style scoped>
.ripple-button {
  position: relative;
  border: none;
  border-radius: 4px;
  padding: 10px 20px;
  font-size: 16px;
  cursor: pointer;
  outline: none;
  transition: all 0.3s;
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.2);
  overflow: hidden; /* 确保涟漪效果不会溢出按钮 */
}

/* 浅色模式 */
.ripple-button.theme-light {
  background-color: #ffffff;
  color: #333333;
}

/* 深色模式 */
.ripple-button.theme-dark {
  background-color: #2c3e50;
  color: #ffffff;
}

/* 描边样式 */
.ripple-button.outlined {
  border: 3px solid; /* 3px 描边 */
  background-color: transparent;
  box-shadow: none;
}

.ripple-button.theme-light.outlined {
  border-color: #cccccc;
}

.ripple-button.theme-dark.outlined {
  border-color: #000000;
}

/* 透明样式 */
.ripple-button.transparent {
  background-color: transparent;
  box-shadow: none;
}

.ripple-button:hover {
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.3);
}

.ripple-button.outlined:hover,
.ripple-button.transparent:hover {
  box-shadow: none;
  opacity: 0.8;
}

.ripple-button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  box-shadow: none;
}

.button-content {
  position: relative;
  z-index: 2; /* 确保文字在涟漪效果之上 */
}

.ripple {
  position: absolute;
  border-radius: 50%;
  background-color: rgba(25, 118, 210, 0.75); /* 默认为淡蓝色 */
  transform: scale(0);
  pointer-events: none; /* 确保涟漪不会影响点击事件 */
  z-index: 1; /* 涟漪在按钮背景之上，文字之下 */
  animation: ripple-animation 800ms ease-out forwards;
}

.ripple-button.theme-dark .ripple {
  background-color: rgba(255, 255, 255, 0.75); /* 深色模式保持白色 */
}

@keyframes ripple-animation {
  0% {
    transform: scale(0);
    opacity: 0.5;
  }
  100% {
    transform: scale(1);
    opacity: 0;
  }
}
</style>
