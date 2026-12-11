import { alertService } from '@/utils/alertService'

export interface SideMenuItem {
  label: string
  icon?: string
  to?: string
  badge?: number
  exact?: boolean
  requiresAuth?: boolean
  children?: SideMenuItem[]
}

export const SIDE_MENU_LOGIN_REQUIRED_MESSAGE = '请先登录后再访问'

export function sideMenuItemRequiresAuth(item: Pick<SideMenuItem, 'requiresAuth'>) {
  return item.requiresAuth !== false
}

/**
 * 侧边菜单路由守卫。需要登录但当前未登录时给出提示，并阻止导航。
 */
export function guardSideMenuAccess(
  item: Pick<SideMenuItem, 'requiresAuth'>,
  isLoggedIn: boolean
) {
  if (!sideMenuItemRequiresAuth(item) || isLoggedIn) return true
  alertService.warning(SIDE_MENU_LOGIN_REQUIRED_MESSAGE)
  return false
}

export function promptSideMenuLoginRequired() {
  alertService.warning(SIDE_MENU_LOGIN_REQUIRED_MESSAGE)
}

/**
 * 侧边菜单配置。
 * 调整菜单顺序、层级和路由时，只需修改该数组。
 */
export const sideMenuItems: SideMenuItem[] = [
  {
    label: '首页',
    icon: 'i-lucide-house',
    to: '/',
    exact: true,
    requiresAuth: false
  },
  {
    label: '动态',
    icon: 'i-lucide-layout-list',
    to: '/dynamics',
    requiresAuth: false
  },
  {
    label: '发现',
    icon: 'i-lucide-search',
    to: '/discover',
    requiresAuth: false
  },
  {
    label: '同好',
    icon: 'i-lucide-users-round',
    to: '/circles',
    requiresAuth: false
  },
  {
    label: '人物志',
    icon: 'i-lucide-notebook-text',
    to: '/people',
    requiresAuth: false
  },
  {
    label: '聚集地-地区分布',
    icon: 'i-lucide-map',
    to: '/map',
    requiresAuth: false
  },
  {
    label: '消息',
    icon: 'i-lucide-bell',
    to: '/notifications',
    exact: true,
    requiresAuth: true
  },
  {
    label: '私聊',
    icon: 'i-lucide-message-circle',
    to: '/notifications/chat',
    requiresAuth: true
  }
]
