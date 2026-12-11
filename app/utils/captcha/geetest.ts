import { ref } from 'vue'
import { alertService } from '../alertService'
import { globalT } from '../i18n-global'

export interface GeetestResult {
  lot_number: string
  captcha_output: string
  pass_token: string
  gen_time: string
}

interface GeetestCaptcha {
  appendTo: (selector: string) => void
  onReady: (callback: () => void) => void
  onSuccess: (callback: () => void) => void
  onError: (callback: (error: unknown) => void) => void
  onClose: (callback: () => void) => void
  showCaptcha: () => void
  getValidate: () => GeetestResult
  reset: () => void
  destroy: () => void
}

export interface GeetestInitOptions {
  product?: 'float' | 'popup' | 'bind'
  nativeButton?: {
    width?: string
    height?: string
  }
  hideSuccess?: boolean
}

declare global {
  interface Window {
    initGeetest4?: (
      config: {
        captchaId: string
        product?: GeetestInitOptions['product']
        nativeButton?: GeetestInitOptions['nativeButton']
        hideSuccess?: boolean
      },
      callback: (captcha: GeetestCaptcha) => void
    ) => void
  }
}

const GEETEST_SCRIPT_URL = 'https://static.geetest.com/v4/gt4.js'

export const geetestResult = ref<GeetestResult | null>(null)

let geetestInstance: GeetestCaptcha | null = null
let scriptPromise: Promise<void> | null = null
let initializationPromise: Promise<GeetestCaptcha> | null = null
let geetestGeneration = 0

/** 动态加载 Geetest GT4 官方脚本，并共享加载中的 Promise。 */
const loadGeetestScript = (): Promise<void> => {
  if (window.initGeetest4) return Promise.resolve()
  if (scriptPromise) return scriptPromise

  const pendingScript = new Promise<void>((resolve, reject) => {
    document.querySelector(`script[src="${GEETEST_SCRIPT_URL}"]`)?.remove()

    const script = document.createElement('script')
    script.src = GEETEST_SCRIPT_URL
    script.async = true
    script.addEventListener('load', () => {
      if (window.initGeetest4) {
        resolve()
      } else {
        reject(new Error('Geetest initGeetest4 函数未找到'))
      }
    }, { once: true })
    script.addEventListener('error', () => {
      script.remove()
      const error = new Error('Geetest 脚本加载失败')
      console.error('加载 Geetest 脚本失败', error)
      alertService.error(globalT('misc.captcha.loadFailed'))
      reject(error)
    }, { once: true })
    document.head.appendChild(script)
  })

  scriptPromise = pendingScript
  return pendingScript.catch((error: unknown) => {
    if (scriptPromise === pendingScript) scriptPromise = null
    throw error
  })
}

/** 初始化全局 Geetest 实例；并发调用共享同一次初始化。 */
export const initGeetestGlobal = async (
  captchaId: string,
  options: GeetestInitOptions = {}
): Promise<GeetestCaptcha> => {
  if (geetestInstance) return geetestInstance
  if (initializationPromise) return initializationPromise

  const normalizedCaptchaId = captchaId.trim()
  if (!normalizedCaptchaId) throw new Error('Geetest captchaId 不能为空')

  const generation = geetestGeneration
  const pendingInitialization = (async (): Promise<GeetestCaptcha> => {
    await loadGeetestScript()
    if (generation !== geetestGeneration) throw new Error('Geetest 初始化已取消')

    const initGeetest4 = window.initGeetest4
    if (!initGeetest4) throw new Error('Geetest initGeetest4 函数未找到')

    return new Promise<GeetestCaptcha>((resolve, reject) => {
      initGeetest4({
        captchaId: normalizedCaptchaId,
        product: options.product || 'bind',
        nativeButton: options.nativeButton,
        hideSuccess: options.hideSuccess
      }, (captcha) => {
        if (generation !== geetestGeneration) {
          captcha.destroy()
          reject(new Error('Geetest 初始化已取消'))
          return
        }

        let isReady = false
        captcha.onReady(() => {
          if (generation !== geetestGeneration) {
            captcha.destroy()
            reject(new Error('Geetest 初始化已取消'))
            return
          }
          isReady = true
          geetestInstance = captcha
          resolve(captcha)
        })
        captcha.onError((error) => {
          if (isReady || generation !== geetestGeneration) return
          console.error('Geetest 初始化错误:', error)
          captcha.destroy()
          reject(new Error('Geetest 初始化失败'))
        })
      })
    })
  })()

  initializationPromise = pendingInitialization
  try {
    return await pendingInitialization
  } catch (error) {
    if (initializationPromise === pendingInitialization) initializationPromise = null
    throw error
  }
}

export const getGeetestInstance = (): GeetestCaptcha | null => geetestInstance

export const isGeetestReady = (): boolean => geetestInstance !== null

/** 登录或服务端校验失败后重置当前验证，保留现有事件监听。 */
export const resetGeetestGlobal = () => {
  geetestResult.value = null
  try {
    geetestInstance?.reset()
  } catch (error) {
    console.error('重置 Geetest 实例失败:', error)
    destroyGeetestGlobal()
  }
}

/** 销毁当前实例，确保登录弹窗再次打开时不会叠加事件回调。 */
export const destroyGeetestGlobal = () => {
  geetestGeneration += 1
  const captcha = geetestInstance
  geetestInstance = null
  initializationPromise = null
  geetestResult.value = null

  try {
    captcha?.destroy()
  } catch (error) {
    console.error('销毁 Geetest 实例失败:', error)
  }
}

/** 将预初始化的验证码直接挂载到调用方提供的容器。 */
export const useGeetestCaptcha = (options: {
  containerId: string
  onSuccess: (result: GeetestResult) => void
  onReady?: () => void
  onError?: (error: unknown) => void
}): boolean => {
  const captcha = geetestInstance
  if (!captcha) {
    console.error('Geetest 尚未初始化，请先调用 initGeetestGlobal')
    return false
  }

  captcha.onReady(() => options.onReady?.())
  captcha.onSuccess(() => {
    const result = captcha.getValidate()
    geetestResult.value = result
    options.onSuccess(result)
  })
  captcha.onError(error => options.onError?.(error))
  captcha.appendTo(`#${options.containerId}`)
  return true
}
