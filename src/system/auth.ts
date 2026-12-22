import { computed, reactive, watch } from 'vue'

const AUTH_STORAGE_KEY = 'xj-system-auth-v1'
const SESSION_STORAGE_KEY = 'xj-system-session-v1'

export interface AdminUser {
  id: string
  username: string
  password: string
  name: string
  roleIds: string[]
  enabled: boolean
  lastLoginAt: string
}

export interface Role {
  id: string
  code: string
  name: string
  permissionCodes: string[]
  builtIn: boolean
  enabled: boolean
}

interface AuthData {
  users: AdminUser[]
  roles: Role[]
}

interface SessionData {
  adminId: string
  expiresAt: number
}

export interface ActionResult {
  ok: boolean
  message: string
}

export const PERMISSION_GROUPS = [
  {
    label: 'App 控制',
    permissions: [
      { code: 'app.view', label: '查看 App 与仪表配置' },
      { code: 'app.manage', label: '保存 App 与仪表配置' },
      { code: 'device_rule.view', label: '查看车型判断规则' },
      { code: 'device_rule.manage', label: '维护车型判断规则' },
      { code: 'vehicle.view', label: '查看车型' },
      { code: 'vehicle.manage', label: '编辑车型与 APP 功能配置' },
      { code: 'vehicle_group.view', label: '查看车型分组' },
      { code: 'vehicle_group.manage', label: '维护车型分组与功能模板' },
      { code: 'vehicle_image.view', label: '查看车型图片配置' },
      { code: 'vehicle_image.manage', label: '维护车型图片配置' }
    ]
  },
  {
    label: '主题运营',
    permissions: [
      { code: 'theme.view', label: '查看主题' },
      { code: 'theme.manage', label: '新建与编辑主题' },
      { code: 'theme.publish', label: '发布主题' }
    ]
  },
  {
    label: '消息弹窗',
    permissions: [
      { code: 'popup.view', label: '查看弹窗与行为' },
      { code: 'popup.manage', label: '保存、上下线与重置弹窗' }
    ]
  },
  {
    label: '私信管理',
    permissions: [
      { code: 'message.view', label: '查看私信与工单' },
      { code: 'message.manage', label: '处理举报与保存私信配置' }
    ]
  },
  {
    label: '系统管理',
    permissions: [
      { code: 'system.dict', label: '维护字典' },
      { code: 'system.admins', label: '维护管理员' },
      { code: 'system.roles', label: '维护角色权限' }
    ]
  },
  {
    label: '前端 App',
    permissions: [{ code: 'mobile.view', label: '使用前端 App 演示' }]
  }
]

const ALL_PERMISSIONS = PERMISSION_GROUPS.flatMap((group) => group.permissions.map((item) => item.code))

function createInitialAuth(): AuthData {
  return {
    roles: [
      { id: 'role-super', code: 'super_admin', name: '超级管理员', permissionCodes: ['*'], builtIn: true, enabled: true },
      {
        id: 'role-ops', code: 'operations', name: '运营人员', builtIn: true, enabled: true,
        permissionCodes: ['theme.view', 'theme.manage', 'theme.publish', 'popup.view', 'popup.manage', 'message.view', 'message.manage', 'mobile.view']
      },
      {
        id: 'role-control', code: 'app_control', name: 'App 控制', builtIn: true, enabled: true,
        permissionCodes: ['app.view', 'app.manage', 'device_rule.view', 'device_rule.manage', 'vehicle.view', 'vehicle.manage', 'vehicle_group.view', 'vehicle_group.manage', 'vehicle_image.view', 'vehicle_image.manage', 'mobile.view']
      },
      {
        id: 'role-viewer', code: 'viewer', name: '只读访客', builtIn: true, enabled: true,
        permissionCodes: ['app.view', 'device_rule.view', 'vehicle.view', 'vehicle_group.view', 'vehicle_image.view', 'theme.view', 'popup.view', 'message.view', 'mobile.view']
      }
    ],
    users: [
      { id: 'admin-1', username: 'admin', password: 'admin123', name: '系统管理员', roleIds: ['role-super'], enabled: true, lastLoginAt: '' },
      { id: 'admin-2', username: 'ops', password: 'ops123', name: '运营专员', roleIds: ['role-ops'], enabled: true, lastLoginAt: '' },
      { id: 'admin-3', username: 'control', password: 'control123', name: 'App 控制员', roleIds: ['role-control'], enabled: true, lastLoginAt: '' },
      { id: 'admin-4', username: 'viewer', password: 'viewer123', name: '只读访客', roleIds: ['role-viewer'], enabled: true, lastLoginAt: '' }
    ]
  }
}

function readStorage<T>(key: string): T | null {
  try {
    const cached = uni.getStorageSync(key)
    if (!cached) return null
    return (typeof cached === 'string' ? JSON.parse(cached) : cached) as T
  } catch {
    return null
  }
}

const cachedAuth = readStorage<AuthData>(AUTH_STORAGE_KEY)
const cachedSession = readStorage<SessionData>(SESSION_STORAGE_KEY)

function loadAuth(): AuthData {
  if (!cachedAuth?.users || !cachedAuth?.roles) return createInitialAuth()
  cachedAuth.roles.forEach((role) => {
    if (!role.builtIn) return
    if (role.code === 'app_control') {
      role.permissionCodes = [...new Set([...role.permissionCodes, 'device_rule.view', 'device_rule.manage', 'vehicle.view', 'vehicle.manage', 'vehicle_group.view', 'vehicle_group.manage', 'vehicle_image.view', 'vehicle_image.manage'])]
    } else if (role.code === 'viewer') {
      role.permissionCodes = [...new Set([...role.permissionCodes, 'device_rule.view', 'vehicle.view', 'vehicle_group.view', 'vehicle_image.view'])]
    }
  })
  return cachedAuth
}

export const authState = reactive<AuthData>(loadAuth())
export const sessionState = reactive<SessionData>(cachedSession || { adminId: '', expiresAt: 0 })

watch(authState, (value) => {
  try { uni.setStorageSync(AUTH_STORAGE_KEY, JSON.stringify(value)) } catch { /* 本地演示存储不可用时忽略 */ }
}, { deep: true })

watch(sessionState, (value) => {
  try { uni.setStorageSync(SESSION_STORAGE_KEY, JSON.stringify(value)) } catch { /* 本地演示存储不可用时忽略 */ }
}, { deep: true })

export const currentAdmin = computed(() => {
  if (!sessionState.adminId || sessionState.expiresAt <= Date.now()) return null
  return authState.users.find((user) => user.id === sessionState.adminId && user.enabled) || null
})

export const currentRoles = computed(() => {
  const user = currentAdmin.value
  if (!user) return []
  return authState.roles.filter((role) => role.enabled && user.roleIds.includes(role.id))
})

export const currentPermissions = computed(() => {
  const permissions = new Set<string>()
  currentRoles.value.forEach((role) => role.permissionCodes.forEach((code) => permissions.add(code)))
  return permissions
})

export function hasPermission(permission: string) {
  return currentPermissions.value.has('*') || currentPermissions.value.has(permission)
}

export function roleNames(user: AdminUser) {
  return authState.roles.filter((role) => user.roleIds.includes(role.id)).map((role) => role.name)
}

export function isSuperAdmin(user: AdminUser) {
  return authState.roles.some((role) => role.enabled && user.roleIds.includes(role.id) && role.permissionCodes.includes('*'))
}

export function login(username: string, password: string): ActionResult {
  const user = authState.users.find((item) => item.username === username.trim())
  if (!user || user.password !== password) return { ok: false, message: '账号或密码错误' }
  if (!user.enabled) return { ok: false, message: '账号已停用，请联系管理员' }
  const activeRoles = authState.roles.filter((role) => role.enabled && user.roleIds.includes(role.id))
  if (!activeRoles.length) return { ok: false, message: '账号没有可用角色，请联系管理员' }
  user.lastLoginAt = new Date().toLocaleString('zh-CN', { hour12: false })
  sessionState.adminId = user.id
  sessionState.expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000
  return { ok: true, message: '登录成功' }
}

export function logout() {
  sessionState.adminId = ''
  sessionState.expiresAt = 0
}

function result(ok: boolean, message: string): ActionResult {
  return { ok, message }
}

export function saveAdmin(input: Partial<AdminUser> & { username: string; name: string }): ActionResult {
  if (!hasPermission('system.admins')) return result(false, '没有管理员维护权限')
  const username = input.username.trim()
  if (!username || !input.name.trim()) return result(false, '请填写账号和姓名')
  if (authState.users.some((item) => item.username === username && item.id !== input.id)) return result(false, '账号已存在')
  const existing = input.id ? authState.users.find((item) => item.id === input.id) : null
  if (!existing && !input.password) return result(false, '新管理员必须设置密码')
  if (existing && isSuperAdmin(existing)) {
    const stillSuper = authState.roles.some((role) => input.roleIds?.includes(role.id) && role.permissionCodes.includes('*'))
    if (!stillSuper && authState.users.filter((item) => item.enabled && isSuperAdmin(item)).length <= 1) {
      return result(false, '必须保留至少一个超级管理员')
    }
  }
  if (existing) {
    Object.assign(existing, {
      username,
      name: input.name.trim(),
      roleIds: [...(input.roleIds || [])],
      enabled: input.enabled ?? existing.enabled,
      password: input.password || existing.password
    })
  } else {
    authState.users.push({
      id: `admin-${Date.now()}`,
      username,
      password: input.password || '',
      name: input.name.trim(),
      roleIds: [...(input.roleIds || [])],
      enabled: input.enabled ?? true,
      lastLoginAt: ''
    })
  }
  return result(true, existing ? '管理员已更新' : '管理员已创建')
}

export function toggleAdmin(id: string): ActionResult {
  if (!hasPermission('system.admins')) return result(false, '没有管理员维护权限')
  const user = authState.users.find((item) => item.id === id)
  if (!user) return result(false, '管理员不存在')
  if (user.id === currentAdmin.value?.id && user.enabled) return result(false, '不能停用当前登录账号')
  if (user.enabled && isSuperAdmin(user) && authState.users.filter((item) => item.enabled && isSuperAdmin(item)).length <= 1) {
    return result(false, '不能停用最后一个超级管理员')
  }
  user.enabled = !user.enabled
  return result(true, user.enabled ? '账号已启用' : '账号已停用')
}

export function deleteAdmin(id: string): ActionResult {
  if (!hasPermission('system.admins')) return result(false, '没有管理员维护权限')
  const user = authState.users.find((item) => item.id === id)
  if (!user) return result(false, '管理员不存在')
  if (user.id === currentAdmin.value?.id) return result(false, '不能删除当前登录账号')
  if (isSuperAdmin(user) && authState.users.filter(isSuperAdmin).length <= 1) return result(false, '不能删除最后一个超级管理员')
  authState.users.splice(authState.users.indexOf(user), 1)
  return result(true, '管理员已删除')
}

export function saveRole(input: Partial<Role> & { name: string; code: string }): ActionResult {
  if (!hasPermission('system.roles')) return result(false, '没有角色维护权限')
  if (!input.name.trim() || !input.code.trim()) return result(false, '请填写角色名称和编码')
  if (authState.roles.some((item) => item.code === input.code.trim() && item.id !== input.id)) return result(false, '角色编码已存在')
  const existing = input.id ? authState.roles.find((item) => item.id === input.id) : null
  if (existing?.builtIn && existing.code === 'super_admin') {
    Object.assign(existing, { name: input.name.trim(), permissionCodes: ['*'], enabled: true })
    return result(true, '超级管理员角色已更新')
  }
  if (existing) {
    Object.assign(existing, {
      name: input.name.trim(),
      code: existing.builtIn ? existing.code : input.code.trim(),
      permissionCodes: [...(input.permissionCodes || [])],
      enabled: input.enabled ?? existing.enabled
    })
  } else {
    authState.roles.push({
      id: `role-${Date.now()}`,
      name: input.name.trim(),
      code: input.code.trim(),
      permissionCodes: [...(input.permissionCodes || [])],
      enabled: input.enabled ?? true,
      builtIn: false
    })
  }
  return result(true, existing ? '角色已更新' : '角色已创建')
}

export function toggleRole(id: string): ActionResult {
  if (!hasPermission('system.roles')) return result(false, '没有角色维护权限')
  const role = authState.roles.find((item) => item.id === id)
  if (!role) return result(false, '角色不存在')
  if (role.code === 'super_admin') return result(false, '超级管理员角色不可停用')
  role.enabled = !role.enabled
  return result(true, role.enabled ? '角色已启用' : '角色已停用')
}

export function deleteRole(id: string): ActionResult {
  if (!hasPermission('system.roles')) return result(false, '没有角色维护权限')
  const role = authState.roles.find((item) => item.id === id)
  if (!role) return result(false, '角色不存在')
  if (role.builtIn) return result(false, '内置角色不可删除')
  if (authState.users.some((user) => user.roleIds.includes(id))) return result(false, '角色仍有成员，请先调整成员角色')
  authState.roles.splice(authState.roles.indexOf(role), 1)
  return result(true, '角色已删除')
}

export function getPermissionLabel(code: string) {
  return ALL_PERMISSIONS.includes(code) ? PERMISSION_GROUPS.flatMap((group) => group.permissions).find((item) => item.code === code)?.label || code : code
}
