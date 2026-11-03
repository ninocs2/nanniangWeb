import { ref } from 'vue'
import { alertService } from '../alertService'

// Geetest 验证结果的响应式引用
export const geetestResult = ref<any>(null)

// 全局验证码实例
let geetestInstance: any = null
let isGeetestInitialized = false
let initializationPromise: Promise<any> | null = null

/**
 * 动态加载 Geetest v4 的 JS 文件
 * @returns {Promise<boolean>}
 */
const loadGeetestScript = (): Promise<boolean> => {
  return new Promise((resolve, reject) => {
    // 检查脚本是否已存在
    if (document.querySelector('script[src="/scripts/gt4.js"]')) {
      resolve(true)
      return
    }

    const script = document.createElement('script')
    script.src = '/scripts/gt4.js'
    script.onload = () => resolve(true)
    script.onerror = (err) => {
      console.error('加载 Geetest 脚本失败', err)
      alertService.error('加载 Geetest 人机验证失败，请检查网络连接或稍后重试。')
      reject(err)
    }
    document.head.appendChild(script)
  })
}

/**
 * 全局初始化 Geetest 验证码（在应用启动时调用）
 * @param captchaId - 您的验证码 ID
 * @returns {Promise<any>} 返回验证码实例
 */
export const initGeetestGlobal = async (captchaId: string): Promise<any> => {
  // 如果已经在初始化中，返回现有的 Promise
  if (initializationPromise) {
    return initializationPromise
  }

  // 如果已经初始化完成，直接返回实例
  if (isGeetestInitialized && geetestInstance) {
    return Promise.resolve(geetestInstance)
  }

  initializationPromise = new Promise(async (resolve, reject) => {
    try {
      await loadGeetestScript()

      if (!(window as any).initGeetest4) {
        console.error('Geetest `initGeetest4` 函数未找到')
        reject(new Error('Geetest initGeetest4 函数未找到'))
        return
      }

      ;(window as any).initGeetest4(
        {
          captchaId: captchaId,
        },
        (captcha: any) => {
          geetestInstance = captcha
          isGeetestInitialized = true
          resolve(captcha)
        }
      )
    } catch (error) {
      console.error('全局初始化 Geetest 失败:', error)
      reject(error)
    }
  })

  return initializationPromise
}

/**
 * 获取全局验证码实例
 * @returns {any} 验证码实例
 */
export const getGeetestInstance = (): any => {
  return geetestInstance
}

/**
 * 检查验证码是否已初始化
 * @returns {boolean}
 */
export const isGeetestReady = (): boolean => {
  return isGeetestInitialized && geetestInstance !== null
}

/**
 * 使用预初始化的验证码实例进行验证
 * @param options - 验证选项
 * @param options.containerId - 用于渲染验证码的 DOM 元素 ID
 * @param options.onSuccess - 验证成功的回调
 * @param options.onReady - 验证准备就绪的回调
 */
export const useGeetestCaptcha = (options: {
  containerId: string
  onSuccess: (result: any) => void
  onReady?: () => void
}) => {
  if (!isGeetestReady()) {
    console.error('Geetest 尚未初始化，请先调用 initGeetestGlobal')
    return
  }

  const captcha = geetestInstance

  // 将验证码实例挂载到指定容器
  captcha.appendTo(`#${options.containerId}`)
  
  // 验证准备就绪
  captcha.onReady(() => {
    options.onReady?.()
  })

  // 监听验证成功事件
  captcha.onSuccess(() => {
    const result = captcha.getValidate()
    geetestResult.value = result // 保存验证结果
    options.onSuccess(result)
  })

  // 监听验证失败事件
  captcha.onError((err: any) => {
    console.error('Geetest validation error:', err)
  })
}