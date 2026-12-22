export type AppEnd = 'admin' | 'app'

export interface NavigationItem {
  key: string
  label: string
  path: string
  permission: string
  showInMenu?: boolean
  parentKey?: string
}

export interface NavigationGroup {
  key: string
  label: string
  items: NavigationItem[]
}

const adminGroups: NavigationGroup[] = [
  {
    key: 'operations',
    label: '运营中心',
    items: [
      { key: 'theme-list', label: '主题库', path: '/pages/theme/list', permission: 'theme.view' },
      { key: 'theme-editor', label: '皮肤编辑器', path: '/pages/theme/editor', permission: 'theme.view', showInMenu: false, parentKey: 'theme-list' },
      { key: 'theme-preview', label: '预览与真机', path: '/pages/theme/preview', permission: 'theme.view', showInMenu: false, parentKey: 'theme-list' },
      { key: 'theme-release', label: '发布中心', path: '/pages/theme/release', permission: 'theme.view' },
      { key: 'popup-list', label: '弹窗管理', path: '/pages/popup/list', permission: 'popup.view' },
      { key: 'popup-editor', label: '弹窗配置', path: '/pages/popup/editor', permission: 'popup.view', showInMenu: false, parentKey: 'popup-list' },
      { key: 'popup-events', label: '行为数据', path: '/pages/popup/events', permission: 'popup.view', showInMenu: false, parentKey: 'popup-list' },
      { key: 'msg-admin-conversations', label: '私信会话查询', path: '/pages/message/admin/conversations', permission: 'message.view' },
      { key: 'msg-admin-detail', label: '后台消息查看', path: '/pages/message/admin/detail', permission: 'message.view', showInMenu: false, parentKey: 'msg-admin-conversations' },
      { key: 'msg-admin-reports', label: '举报工单', path: '/pages/message/admin/reports', permission: 'message.view' },
      { key: 'msg-admin-config', label: '私信配置', path: '/pages/message/admin/config', permission: 'message.view' }
    ]
  },
  {
    key: 'app-control',
    label: 'App 控制',
    items: [
      { key: 'app', label: 'APP 功能配置', path: '/pages/index/index', permission: 'app.view' },
      { key: 'meter', label: '仪表功能配置', path: '/pages/wallpaper/index', permission: 'app.view' },
      { key: 'vehicle-list', label: '车型管理', path: '/pages/vehicle/list', permission: 'vehicle.view' },
      { key: 'vehicle-editor', label: '车型配置', path: '/pages/vehicle/editor', permission: 'vehicle.view', showInMenu: false, parentKey: 'vehicle-list' },
      { key: 'vehicle-group-list', label: '车型分组', path: '/pages/vehicle-group/list', permission: 'vehicle_group.view' },
      { key: 'vehicle-group-editor', label: '车型分组编辑', path: '/pages/vehicle-group/editor', permission: 'vehicle_group.view', showInMenu: false, parentKey: 'vehicle-group-list' },
      { key: 'device-rule-list', label: '车型判断配置', path: '/pages/device-rule/list', permission: 'device_rule.view' },
      { key: 'device-rule-editor', label: '设备规则编辑', path: '/pages/device-rule/editor', permission: 'device_rule.view', showInMenu: false, parentKey: 'device-rule-list' }
    ]
  },
  {
    key: 'system',
    label: '系统管理',
    items: [
      { key: 'system-admins', label: '管理员管理', path: '/pages/system/admins', permission: 'system.admins' },
      { key: 'system-roles', label: '角色权限', path: '/pages/system/roles', permission: 'system.roles' },
      { key: 'system-dictionaries', label: '字典管理', path: '/pages/system/dictionaries', permission: 'system.dict' }
    ]
  }
]

const appGroups: NavigationGroup[] = [
  {
    key: 'message-app',
    label: '前端 App 演示',
    items: [
      { key: 'msg-app-conversations', label: '私信会话', path: '/pages/message/app/conversations', permission: 'mobile.view' },
      { key: 'msg-app-chat', label: '聊天详情', path: '/pages/message/app/chat', permission: 'mobile.view', showInMenu: false, parentKey: 'msg-app-conversations' },
      { key: 'msg-app-profile', label: '用户主页', path: '/pages/message/app/profile', permission: 'mobile.view', showInMenu: false, parentKey: 'msg-app-conversations' },
      { key: 'msg-app-blocks', label: '拉黑管理', path: '/pages/message/app/blocks', permission: 'mobile.view' },
      { key: 'msg-app-report', label: '举报提交', path: '/pages/message/app/report', permission: 'mobile.view', showInMenu: false, parentKey: 'msg-app-conversations' }
    ]
  }
]

export const LOGIN_PATH = '/pages/auth/login'

export function getNavigationGroups(end: AppEnd) {
  const groups = end === 'admin' ? adminGroups : appGroups
  return groups
    .map((group) => ({ ...group, items: group.items.filter((item) => item.showInMenu !== false) }))
    .filter((group) => group.items.length)
}

export function getAllNavigationItems() {
  return [...adminGroups, ...appGroups].flatMap((group) => group.items)
}

export function getNavigationItem(path: string) {
  const cleanPath = path.split('?')[0]
  return getAllNavigationItems().find((item) => item.path === cleanPath)
}

export function getNavigationEnd(path: string): AppEnd | undefined {
  const cleanPath = path.split('?')[0]
  if (adminGroups.some((group) => group.items.some((item) => item.path === cleanPath))) return 'admin'
  if (appGroups.some((group) => group.items.some((item) => item.path === cleanPath))) return 'app'
  return undefined
}

export function getFirstAccessiblePath(end: AppEnd, canAccess: (permission: string) => boolean) {
  for (const group of getNavigationGroups(end)) {
    const item = group.items.find((entry) => canAccess(entry.permission))
    if (item) return item.path
  }
  return ''
}
