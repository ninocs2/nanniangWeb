import { createApp, h, ref, type App } from 'vue'
import CustomAlert from '@/components/CustomAlert.vue'

export type AlertType = 'error' | 'warning' | 'success' | 'info'

// 创建一个全局的提示服务
export class AlertService {
  private static instance: AlertService
  private app: App<Element> | null = null
  private container: HTMLElement | null = null
  private show = ref(false)
  private type = ref<AlertType>('info')
  private message = ref('')

  private constructor() {
    // 私有构造函数，防止外部实例化
  }

  public static getInstance(): AlertService {
    if (!AlertService.instance) {
      AlertService.instance = new AlertService()
    }
    return AlertService.instance
  }

  // 初始化提示服务
  public init() {
    if (!import.meta.client || this.app) return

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
