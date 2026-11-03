import { alertService } from '@/utils/alertService';
import { ref } from 'vue';
import VueHcaptcha from '@hcaptcha/vue3-hcaptcha';

// hCaptcha 相关的响应式变量
export const hcaptchaToken = ref('');
// 从环境变量获取 hCaptcha Site Key
export const hcaptchaKey = import.meta.env.VITE_HCAPTCHA_SITE_KEY || '';

// 显示提示信息的函数类型定义
type ShowTipFunction = (message: string) => void;

// hCaptcha 验证成功的处理函数
export const createVerifyHandler = () => {
  return (token: string) => {
    hcaptchaToken.value = token;
  };
};

// hCaptcha 验证失败的处理函数
export const createErrorHandler = (showTip: ShowTipFunction) => {
  return (error: any) => {
    alertService.error('hCaptcha 验证失败:');
    showTip('验证失败,请重试');
  };
};

// 重置验证码
export const resetCaptcha = () => {
  hcaptchaToken.value = '';
};

// 验证 hCaptcha 是否已完成
export const validateCaptcha = (showTip: ShowTipFunction): boolean => {
  if (!hcaptchaToken.value) {
    showTip('请完成人机验证');
    return false;
  }
  return true;
};

// 导出 VueHcaptcha 组件
export const VueHcaptchaComponent = VueHcaptcha;
