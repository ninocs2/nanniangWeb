export interface SideMenuItem {
  label: string
  icon?: string
  to?: string
  badge?: number
  children?: SideMenuItem[]
}

/**
 * 侧边菜单配置。
 * 调整菜单顺序、层级和路由时，只需修改该数组。
 */
export const sideMenuItems: SideMenuItem[] = [
  {
    label: '社区',
    icon: 'i-lucide-house',
    children: [
      {
        label: '首页',
        icon: 'i-lucide-home',
        to: '/'
      }
    ]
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
    label: '公告',
    icon: 'i-lucide-bell',
    to: '/notifications'
  }
]
