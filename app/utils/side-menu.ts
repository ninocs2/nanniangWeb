import { alertService } from '@/utils/alertService'

/**
 * 侧边菜单配置。
 *
 * 菜单文案不写死语言，统一用 i18n 的 `labelKey`，
 * 组件里通过 `t(item.labelKey)` 渲染，新增语言时不需要改这里。
 */
export interface SideMenuItem {
  /** i18n 资源键，例如 navigation.items.people。 */
  labelKey: string
  icon?: string
  to?: string
  badge?: number
  exact?: boolean
  requiresAuth?: boolean
  children?: SideMenuItem[]
}

/** 需要登录才能访问时的提示键，由调用方翻译后传给 guard。 */
export const SIDE_MENU_LOGIN_REQUIRED_KEY = 'navigation.requiresLogin'

export function sideMenuItemRequiresAuth(item: Pick<SideMenuItem, 'requiresAuth'>) {
  return item.requiresAuth !== false
}

/**
 * 侧边菜单路由守卫。需要登录但当前未登录时给出提示，并阻止导航。
 *
 * @param message 已翻译的提示文案（组件里用 t(SIDE_MENU_LOGIN_REQUIRED_KEY) 取得）
 */
export function guardSideMenuAccess(
  item: Pick<SideMenuItem, 'requiresAuth'>,
  isLoggedIn: boolean,
  message: string
) {
  if (!sideMenuItemRequiresAuth(item) || isLoggedIn) return true
  alertService.warning(message)
  return false
}

export function promptSideMenuLoginRequired(message: string) {
  alertService.warning(message)
}

/**
 * 侧边菜单条目。
 * 调整菜单顺序、层级和路由时，只需修改该数组。
 */
export const sideMenuItems: SideMenuItem[] = [
  {
    labelKey: 'navigation.items.home',
    icon: 'i-lucide-house',
    to: '/',
    exact: true,
    requiresAuth: false
  },
  {
    labelKey: 'navigation.items.dynamics',
    icon: 'i-lucide-layout-list',
    to: '/dynamics',
    requiresAuth: false
  },
  {
    labelKey: 'navigation.items.discover',
    icon: 'i-lucide-search',
    to: '/discover',
    requiresAuth: false
  },
  {
    labelKey: 'navigation.items.circles',
    icon: 'i-lucide-users-round',
    to: '/circles',
    requiresAuth: false
  },
  {
    labelKey: 'navigation.items.people',
    icon: 'i-lucide-notebook-text',
    to: '/people',
    requiresAuth: false
  },
  {
    labelKey: 'navigation.items.map',
    icon: 'i-lucide-map',
    requiresAuth: false,
    children: [
      {
        labelKey: 'navigation.items.mapHeatmap',
        icon: 'i-lucide-flame',
        to: '/map/heatmap',
        requiresAuth: false
      },
      {
        labelKey: 'navigation.items.footprints',
        icon: 'i-lucide-footprints',
        to: '/map/footprints',
        requiresAuth: true
      },
      {
        labelKey: 'navigation.items.convention',
        icon: 'i-lucide-ticket',
        to: '/map/convention',
        requiresAuth: true
      }
    ]
  },
  {
    labelKey: 'navigation.items.notifications',
    icon: 'i-lucide-bell',
    to: '/notifications',
    exact: true,
    requiresAuth: true
  },
  {
    labelKey: 'navigation.items.chat',
    icon: 'i-lucide-message-circle',
    to: '/notifications/chat',
    requiresAuth: true
  }
]
