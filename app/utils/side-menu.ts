export interface SideMenuItem {
  label: string
  icon?: string
  to?: string
  badge?: number
  exact?: boolean
  children?: SideMenuItem[]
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
    exact: true
  },
  {
    label: '动态',
    icon: 'i-lucide-layout-list',
    to: '/dynamics'
  },
  {
    label: '发现',
    icon: 'i-lucide-search',
    to: '/discover'
  },
  {
    label: '兴趣圈',
    icon: 'i-lucide-users-round',
    to: '/circles'
  },
  {
    label: '聚集地-地区分布',
    icon: 'i-lucide-map',
    to: '/map'
  },
  {
    label: '发动态',
    icon: 'i-lucide-square-pen',
    to: '/activities/new'
  },
  {
    label: '消息',
    icon: 'i-lucide-bell',
    to: '/notifications',
    exact: true
  },
  {
    label: '私聊',
    icon: 'i-lucide-message-circle',
    to: '/notifications/chat'
  }
]
