import { createApp, h, ref, type App } from 'vue'
import CustomAlert from '@/components/CustomAlert.vue'

export type AlertType = 'error' | 'warning' | 'success' | 'info'

type Translate = (key: string) => string

// 创建一个全局的提示服务
export class AlertService {
  private static instance: AlertService
  private app: App<Element> | null = null
  private container: HTMLElement | null = null
  private show = ref(false)
  private type = ref<AlertType>('info')
  private message = ref('')
  /**
   * 提示条挂在独立的 Vue 应用上，取不到 Nuxt 的 i18n 注入，
   * 因此 init() 在 Nuxt 插件上下文里取出当前语言的翻译函数，再透传给组件。
   */
  private translate: Translate = key => key

  private constructor() {
    // 私有构造函数，防止外部实例化
  }

  public static getInstance(): AlertService {
    if (!AlertService.instance) {
      AlertService.instance = new AlertService()
    }
    return AlertService.instance
  }

  /** 取当前语言的翻译函数：延迟读取 $i18n，避免插件注册顺序影响。 */
  private createTranslate(): Translate {
    try {
      const nuxtApp = useNuxtApp()
      return key => nuxtApp.$i18n?.t(key) ?? key
    } catch {
      // 没有 Nuxt 上下文时退回键名，提示本身仍能正常显示。
      return key => key
    }
  }

  // 初始化提示服务
  public init() {
    if (!import.meta.client || this.app) return

    this.translate = this.createTranslate()

    // 创建容器
    this.container = document.getElementById('global-alert-container')
    if (!this.container) {
      this.container = document.createElement('div')
      this.container.id = 'global-alert-container'
      document.body.appendChild(this.container)
    }

    // 创建Vue应用
    this.app = createApp({
      render: () => h(CustomAlert, {
        'show': this.show.value,
        'type': this.type.value,
        'message': this.message.value,
        'translate': this.translate,
        'onUpdate:show': (val: boolean) => {
          this.show.value = val
        }
      })
    })

    // 挂载应用
    this.app.mount(this.container)
  }

  // 显示提示
  public showAlert(type: AlertType, message: string) {
    this.type.value = type
    this.message.value = message
    this.show.value = true
  }

  // 显示错误提示
  public error(message: string) {
    this.showAlert('error', message)
  }

  // 显示警告提示
  public warning(message: string) {
    this.showAlert('warning', message)
  }

  // 显示成功提示
  public success(message: string) {
    this.showAlert('success', message)
  }

  // 显示信息提示
  public info(message: string) {
    this.showAlert('info', message)
  }
}

// 导出单例实例
export const alertService = AlertService.getInstance()
